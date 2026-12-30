import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { LearningStatus } from '../../core/database/enums';
import { Word } from '../dictionary/entities/word.entity';
import { UserWordProgress } from './entities/user-word-progress.entity';
import { FinishedRound } from './entities/finished-round.entity';
import { WordReview } from './entities/word-review.entity';
import { activityStart, isoDate, summarizeActivity } from './activity';
import type { ReviewedWord } from './activity';
import { badgeGoals, listBadges } from './badges';
import type { RoundActivity, RoundDay } from './badges';
import { isTranslation, reviewChoices } from './review-choices';
import { nextReview } from './review-schedule';

// A word without a date was never reviewed. Learners could once mark such a
// word "mastered" by hand; those words stay as they are.
const DUE = `(progress.next_review_at <= now()
  OR (progress.next_review_at IS NULL AND progress.status <> 'mastered'))`;

// Without a translation there is nothing to find.
const CAN_ASK = `EXISTS (SELECT 1 FROM meanings meaning
  JOIN translations translation ON translation.meaning_id = meaning.id
  WHERE meaning.word_id = progress.word_id)`;

const byPosition = (
  a: { position: number; id: number },
  b: { position: number; id: number },
) => a.position - b.position || a.id - b.id;

function assertTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat('en', { timeZone });
  } catch {
    throw new BadRequestException('Unknown time zone.');
  }
}

@Injectable()
export class ReviewService {
  constructor(private readonly dataSource: DataSource) {}

  /** The words to review now, and when the next one comes if there are none. */
  async listDue(userId: number, limit: number) {
    const [summary] = await this.dataSource.query<
      { due: number; next: Date | null }[]
    >(
      `SELECT count(*) FILTER (WHERE ${DUE})::int AS due,
        min(progress.next_review_at) FILTER (WHERE progress.next_review_at > now()) AS next
      FROM user_word_progress progress WHERE progress.user_id = $1 AND ${CAN_ASK}`,
      [userId],
    );
    const due = await this.dataSource.query<
      { word_id: number; review_step: number }[]
    >(
      `SELECT progress.word_id, progress.review_step FROM user_word_progress progress
      WHERE progress.user_id = $1 AND ${DUE} AND ${CAN_ASK}
      ORDER BY progress.next_review_at ASC NULLS LAST, progress.word_id
      LIMIT $2`,
      [userId, limit],
    );
    const words = due.length
      ? await this.dataSource.getRepository(Word).find({
          where: { id: In(due.map((row) => row.word_id)) },
          relations: {
            dictionary: { sourceLanguage: true, targetLanguage: true },
            partOfSpeech: true,
            pronunciations: true,
            meanings: { translations: true, examples: true },
          },
          relationLoadStrategy: 'query',
        })
      : [];
    const byId = new Map(words.map((word) => [word.id, word]));
    // Translations of other words, to choose the wrong answers from.
    const others = words.length
      ? await this.dataSource.query<
          { word_id: number; dictionary_id: number; translations: string[] }[]
        >(
          `SELECT word.id AS word_id, word.dictionary_id,
            array_agg(translation.value ORDER BY meaning.position, meaning.id,
              translation.position, translation.id) AS translations
          FROM (SELECT id, dictionary_id FROM words
            WHERE dictionary_id = ANY($1) ORDER BY random() LIMIT 300) word
          JOIN meanings meaning ON meaning.word_id = word.id
          JOIN translations translation ON translation.meaning_id = meaning.id
          GROUP BY word.id, word.dictionary_id`,
          [[...new Set(words.map((word) => word.dictionary.id))]],
        )
      : [];

    return {
      dueCount: summary.due,
      nextReviewAt: summary.next,
      items: due.flatMap(({ review_step, word_id }) => {
        const word = byId.get(word_id);
        if (!word) return [];
        const meanings = word.meanings.sort(byPosition).map((meaning) => ({
          id: meaning.id,
          definition: meaning.value,
          translations: meaning.translations
            .sort(byPosition)
            .map((item) => item.value),
          example:
            meaning.examples.sort((a, b) => a.id - b.id)[0]?.value ?? null,
        }));
        const spoken = word.pronunciations.sort((a, b) => a.id - b.id);
        return [
          {
            wordId: word.id,
            daysIfCorrect: nextReview(review_step, true).days,
            word: word.value,
            sourceLanguage: word.dictionary.sourceLanguage.shortCode,
            targetLanguage: word.dictionary.targetLanguage.shortCode,
            partOfSpeech: word.partOfSpeech.title,
            pronunciation: spoken[0]?.value ?? null,
            audio: spoken.find((item) => item.audio)?.audio ?? null,
            choices: reviewChoices(
              meanings.flatMap((meaning) => meaning.translations),
              others
                .filter(
                  (other) =>
                    other.word_id !== word.id &&
                    other.dictionary_id === word.dictionary.id,
                )
                .map((other) => other.translations),
            ),
            meanings,
          },
        ];
      }),
    };
  }

  /** Five weeks of reviews, the streaks and the words forgotten most. */
  async activity(userId: number, timeZone = 'UTC') {
    assertTimeZone(timeZone);
    const [{ today }] = await this.dataSource.query<{ today: number }[]>(
      `SELECT (now() AT TIME ZONE $1)::date - DATE '1970-01-01' AS today`,
      [timeZone],
    );
    const from = activityStart(today);
    const [reviews, stopped, forgotten, rounds] = await Promise.all([
      this.dataSource.query<ReviewedWord[]>(
        `SELECT (reviewed_at AT TIME ZONE $2)::date - DATE '1970-01-01' AS day,
          word_id AS "wordId", review_step AS "reviewStep", is_correct AS "isCorrect"
        FROM word_reviews WHERE user_id = $1 ORDER BY reviewed_at, id`,
        [userId, timeZone],
      ),
      this.dataSource.query<{ word_id: number }[]>(
        `SELECT DISTINCT review.word_id FROM word_reviews review
        LEFT JOIN user_word_progress progress
          ON progress.user_id = review.user_id AND progress.word_id = review.word_id
        WHERE review.user_id = $1 AND (progress.word_id IS NULL
          OR (progress.next_review_at IS NULL AND progress.status = 'mastered'))`,
        [userId],
      ),
      this.dataSource.query<
        {
          wordId: number;
          word: string;
          translation: string | null;
          wrong: number;
          reviews: number;
        }[]
      >(
        `SELECT word.id AS "wordId", word.value AS word,
          count(*) FILTER (WHERE NOT review.is_correct)::int AS wrong,
          count(*)::int AS reviews,
          (SELECT translation.value FROM meanings meaning
            JOIN translations translation ON translation.meaning_id = meaning.id
            WHERE meaning.word_id = word.id
            ORDER BY meaning.position, meaning.id, translation.position, translation.id
            LIMIT 1) AS translation
        FROM word_reviews review JOIN words word ON word.id = review.word_id
        WHERE review.user_id = $1
          AND (review.reviewed_at AT TIME ZONE $2)::date >= DATE '1970-01-01' + $3::int
        GROUP BY word.id
        HAVING count(*) FILTER (WHERE NOT review.is_correct) > 0
        ORDER BY wrong DESC, reviews, word.value LIMIT 5`,
        [userId, timeZone, from],
      ),
      this.dataSource.query<RoundDay[]>(
        `SELECT (finished_at AT TIME ZONE $2)::date - DATE '1970-01-01' AS day, activity
        FROM finished_rounds WHERE user_id = $1 ORDER BY finished_at, id`,
        [userId, timeZone],
      ),
    ]);
    const { streakRecords, ...summary } = summarizeActivity(
      reviews,
      new Set(stopped.map((row) => row.word_id)),
      from,
      today,
    );
    return {
      ...summary,
      days: summary.days.map(({ day, ...rest }) => ({ date: isoDate(day), ...rest })),
      badges: listBadges(reviews, streakRecords, rounds).map((badge) => ({
        ...badge,
        earnedOn: badge.earnedOn === null ? null : isoDate(badge.earnedOn),
      })),
      forgotten,
    };
  }

  /**
   * Counts a finished round, and says which badge it earned. A second round within
   * ten seconds is the same one sent twice, because nobody plays that fast.
   */
  async finishRound(userId: number, activity: RoundActivity) {
    return this.dataSource.transaction(async (manager) => {
      // One request of a learner at a time, so that two can't both find no earlier round.
      await manager.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);
      const rounds = manager.getRepository(FinishedRound);
      const [{ isRepeat }] = await manager.query<{ isRepeat: boolean }[]>(
        `SELECT EXISTS (SELECT 1 FROM finished_rounds WHERE user_id = $1
          AND finished_at > now() - interval '10 seconds') AS "isRepeat"`,
        [userId],
      );
      if (!isRepeat) await rounds.insert({ userId, activity });
      const value = await rounds.countBy({ userId, activity });
      const earned = badgeGoals[activity].find((goal) => goal === value) ?? null;
      return { value, earned };
    });
  }

  /**
   * Checks the chosen translation and moves the word to its next date. Only
   * the first attempt counts: after it the word is no longer due.
   */
  async answer(
    userId: number,
    wordId: number,
    answer: string,
    timeZone = 'UTC',
  ) {
    assertTimeZone(timeZone);
    return this.dataSource.transaction(async (manager) => {
      const progress = await manager
        .getRepository(UserWordProgress)
        .createQueryBuilder('progress')
        .setLock('pessimistic_write')
        .where('progress.userId = :userId AND progress.wordId = :wordId', {
          userId,
          wordId,
        })
        .getOne();
      if (!progress) {
        throw new NotFoundException('Progress record does not exist.');
      }
      const translations = await manager.query<{ value: string }[]>(
        `SELECT translation.value FROM translations translation
        JOIN meanings meaning ON meaning.id = translation.meaning_id
        WHERE meaning.word_id = $1`,
        [wordId],
      );
      const isCorrect = isTranslation(
        answer,
        translations.map((item) => item.value),
      );
      const step = progress.reviewStep;
      const next = nextReview(step, isCorrect);
      // Dates start at midnight for the learner, so a word answered late in
      // the evening is ready the next morning.
      const [when] = await manager.query<
        { is_due: boolean; now: Date; next: Date }[]
      >(
        `SELECT ${DUE} AS is_due, now() AS now,
          (date_trunc('day', now() AT TIME ZONE $3) + make_interval(days => $4))
            AT TIME ZONE $3 AS next
        FROM user_word_progress progress
        WHERE progress.user_id = $1 AND progress.word_id = $2`,
        [userId, wordId, timeZone, next.days],
      );
      if (!when.is_due) {
        // Already answered: a later try must not look like a success.
        const counted = progress.status === LearningStatus.mastered;
        return { ...progress, isCorrect: isCorrect && counted };
      }

      Object.assign(progress, {
        status: next.status,
        reviewStep: next.reviewStep,
        lastReviewedAt: when.now,
        nextReviewAt: when.next,
      });
      await manager.insert(WordReview, {
        userId,
        wordId,
        isCorrect,
        reviewStep: step,
      });
      return { ...(await manager.save(progress)), isCorrect };
    });
  }
}
