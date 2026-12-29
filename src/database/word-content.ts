import { In, type EntityManager } from 'typeorm';
import { normalizeValue } from '../core/database/normalize-value';
import { Dictionary } from '../features/dictionary/entities/dictionary.entity';
import { Example } from '../features/dictionary/entities/example.entity';
import { Meaning } from '../features/dictionary/entities/meaning.entity';
import { Pronunciation } from '../features/dictionary/entities/pronunciation.entity';
import { Translation } from '../features/dictionary/entities/translation.entity';
import { Word } from '../features/dictionary/entities/word.entity';
import { WordContentUpdate } from '../features/dictionary/entities/word-content-update.entity';
import { PartOfSpeech } from '../features/language/entities/part-of-speech.entity';
import { PronunciationCategory } from '../features/language/entities/pronunciation-category.entity';
import { additionalVocabulary } from './demo-vocabulary-data';
import { wordContent, type WordContent } from './word-content-data';
import { isSameContent, planWord, toAppliedContent } from './word-content-plan';

export interface WordContentResult {
  /** New words. */
  added: number;
  /** Words where at least one thing changed. */
  updated: number;
  unchanged: number;
  /** What was left alone, and why. */
  skipped: string[];
}

const keyOf = (level: string, word: string) =>
  `${level}:${normalizeValue(word)}`;

function groupBy<T>(rows: readonly T[], key: (row: T) => number) {
  const groups = new Map<number, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

/**
 * Brings the words in the code to the database. Each word gets each version of
 * its text once, so later edits stay, and a deleted word does not come back.
 * Rows are read and written in groups: this runs before every start online.
 *
 * `again` forgets what was given before; use it after the words were reset.
 */
export async function applyWordContent(
  manager: EntityManager,
  entries: readonly WordContent[] = wordContent,
  { again = false } = {},
): Promise<WordContentResult> {
  const result: WordContentResult = { added: 0, updated: 0, unchanged: 0, skipped: [] };
  // Two servers starting at once must not add the same word twice.
  await manager.query(`SELECT pg_advisory_xact_lock(hashtext('word_content_updates'))`);
  const applied = new Map(
    again
      ? []
      : (await manager.find(WordContentUpdate)).map((row) => [row.key, row.content]),
  );
  const pending = entries.filter((entry) => {
    const previous = applied.get(keyOf(entry.level, entry.word));
    return !previous || !isSameContent(previous as WordContent, entry);
  });
  result.unchanged = entries.length - pending.length;
  if (pending.length === 0) return result;

  const machineEntries = new Map(
    additionalVocabulary.map((item) => [keyOf(item.level, item.word), item]),
  );
  const dictionaries = new Map(
    (await manager.find(Dictionary)).map((row) => [row.title, row]),
  );
  const dictionaryOf = (entry: WordContent) =>
    dictionaries.get(`English — Uzbek ${entry.level.toUpperCase()}`);

  const lock = { mode: 'pessimistic_write' } as const;
  const words = await manager.find(Word, {
    where: {
      dictionaryId: In([...new Set(pending.map((entry) => dictionaryOf(entry)?.id ?? 0))]),
      normalizedValue: In(pending.map((entry) => normalizeValue(entry.word))),
    },
    order: { id: 'ASC' },
    lock,
  });
  const wordByKey = new Map<string, Word>();
  for (const word of words) {
    const key = `${word.dictionaryId}:${word.normalizedValue}`;
    if (!wordByKey.has(key)) wordByKey.set(key, word);
  }
  const meanings = await manager.find(Meaning, {
    where: { wordId: In(words.map((word) => word.id)), position: 1 },
    order: { id: 'DESC' }, // The oldest one wins in the map below.
    lock,
  });
  const meaningByWord = new Map(meanings.map((meaning) => [meaning.wordId, meaning]));
  const meaningIds = meanings.map((meaning) => meaning.id);
  const translationsByMeaning = groupBy(
    await manager.find(Translation, {
      where: { meaningId: In(meaningIds) },
      order: { position: 'ASC', id: 'ASC' },
      lock,
    }),
    (row) => row.meaningId,
  );
  const examplesByMeaning = groupBy(
    await manager.find(Example, {
      where: { meaningId: In(meaningIds) },
      order: { id: 'ASC' },
      lock,
    }),
    (row) => row.meaningId,
  );

  const partsOfSpeech = await manager.find(PartOfSpeech);
  const titleById = new Map(partsOfSpeech.map((row) => [row.id, row.title]));
  const partOfSpeechId = async (languageId: number, title: string) => {
    let row = partsOfSpeech.find(
      (item) => item.languageId === languageId && item.title === title,
    );
    if (!row) {
      row = await manager.save(
        manager.create(PartOfSpeech, {
          languageId,
          title,
          shortTitle: title.slice(0, 4),
          description: null,
          position: 1,
        }),
      );
      partsOfSpeech.push(row);
      titleById.set(row.id, row.title);
    }
    return row.id;
  };

  const changedWords: Word[] = [];
  const changedMeanings: Meaning[] = [];
  const changedTranslations: Translation[] = [];
  const newTranslations: Partial<Translation>[] = [];
  const extraTranslations: number[] = [];
  const changedExamples: Example[] = [];
  const newExamples: Partial<Example>[] = [];
  const done: WordContentUpdate[] = [];
  const grown = new Set<Dictionary>();

  for (const entry of pending) {
    const key = keyOf(entry.level, entry.word);
    const dictionary = dictionaryOf(entry);
    if (!dictionary) {
      result.skipped.push(`${entry.word}: its dictionary is missing`);
      continue;
    }
    const content = toAppliedContent(entry);
    const previous = applied.get(key) as WordContent | undefined;
    const word = wordByKey.get(`${dictionary.id}:${normalizeValue(entry.word)}`);

    if (!word) {
      if (entry.pronunciation && !previous) {
        await addWord(
          manager,
          entry,
          dictionary,
          await partOfSpeechId(dictionary.sourceLanguageId, entry.partOfSpeech),
        );
        grown.add(dictionary);
        done.push(manager.create(WordContentUpdate, { key, content }));
        result.added += 1;
      } else result.skipped.push(`${entry.word}: not in the dictionary`);
      continue;
    }
    const meaning = meaningByWord.get(word.id);
    if (!meaning) {
      result.skipped.push(`${entry.word}: has no meaning`);
      continue;
    }

    const translations = translationsByMeaning.get(meaning.id) ?? [];
    const examples = examplesByMeaning.get(meaning.id) ?? [];
    const plan = planWord(
      content,
      {
        value: word.value,
        partOfSpeech: titleById.get(word.partOfSpeechId) ?? 'unknown',
        definition: meaning.value,
        translations: translations.map((row) => row.value),
        examples: examples.map((row) => row.value),
      },
      machineEntries.get(key),
      previous,
    );
    for (const part of plan.kept) {
      result.skipped.push(`${entry.word}: ${part} was edited`);
    }

    if (plan.value !== undefined || plan.partOfSpeech) {
      word.value = plan.value ?? word.value;
      if (plan.partOfSpeech) {
        word.partOfSpeechId = await partOfSpeechId(
          dictionary.sourceLanguageId,
          plan.partOfSpeech,
        );
      }
      changedWords.push(word);
    }
    if (plan.definition) {
      meaning.value = plan.definition;
      changedMeanings.push(meaning);
    }
    if (plan.translations) {
      for (const [index, value] of plan.translations.entries()) {
        const text = {
          value,
          normalizedValue: normalizeValue(value),
          position: index + 1,
        };
        if (translations[index]) {
          changedTranslations.push(Object.assign(translations[index], text));
        } else {
          newTranslations.push({
            ...text,
            dictionaryId: dictionary.id,
            wordId: word.id,
            meaningId: meaning.id,
            notes: null,
          });
        }
      }
      extraTranslations.push(
        ...translations.slice(plan.translations.length).map((row) => row.id),
      );
    }
    if (plan.example) {
      const { value, replaces } = plan.example;
      const row = examples.find((example) => example.value === replaces);
      if (row) changedExamples.push(Object.assign(row, { value }));
      else newExamples.push({ meaningId: meaning.id, value, usage: 'Everyday English' });
    }

    const changed =
      plan.value ?? plan.partOfSpeech ?? plan.definition ?? plan.translations ?? plan.example;
    result[changed ? 'updated' : 'unchanged'] += 1;
    done.push(manager.create(WordContentUpdate, { key, content }));
  }

  const ids = (rows: readonly { id: number }[]) => rows.map((row) => row.id);
  if (changedWords.length > 0) {
    await manager.query(
      `UPDATE words SET value = data.value, part_of_speech_id = data.pos
       FROM unnest($1::int[], $2::text[], $3::int[]) AS data(id, value, pos)
       WHERE words.id = data.id`,
      [
        ids(changedWords),
        changedWords.map((row) => row.value),
        changedWords.map((row) => row.partOfSpeechId),
      ],
    );
  }
  if (changedMeanings.length > 0) {
    await manager.query(
      `UPDATE meanings
       SET value = data.value, normalized_value = data.normalized, short_value = NULL
       FROM unnest($1::int[], $2::text[], $3::text[]) AS data(id, value, normalized)
       WHERE meanings.id = data.id`,
      [
        ids(changedMeanings),
        changedMeanings.map((row) => row.value),
        changedMeanings.map((row) => normalizeValue(row.value)),
      ],
    );
  }
  if (changedTranslations.length > 0) {
    await manager.query(
      `UPDATE translations
       SET value = data.value, normalized_value = data.normalized, position = data.position
       FROM unnest($1::int[], $2::text[], $3::text[], $4::int[])
         AS data(id, value, normalized, position)
       WHERE translations.id = data.id`,
      [
        ids(changedTranslations),
        changedTranslations.map((row) => row.value),
        changedTranslations.map((row) => row.normalizedValue),
        changedTranslations.map((row) => row.position),
      ],
    );
  }
  if (changedExamples.length > 0) {
    await manager.query(
      `UPDATE examples SET value = data.value
       FROM unnest($1::int[], $2::text[]) AS data(id, value)
       WHERE examples.id = data.id`,
      [ids(changedExamples), changedExamples.map((row) => row.value)],
    );
  }
  if (extraTranslations.length > 0) await manager.delete(Translation, extraTranslations);
  if (newTranslations.length > 0) await manager.insert(Translation, newTranslations);
  if (newExamples.length > 0) await manager.insert(Example, newExamples);
  if (done.length > 0) {
    await manager.query(
      `INSERT INTO word_content_updates (key, content)
       SELECT data.key, data.content
       FROM unnest($1::text[], $2::jsonb[]) AS data(key, content)
       ON CONFLICT (key) DO UPDATE SET content = excluded.content, applied_at = now()`,
      [done.map((row) => row.key), done.map((row) => JSON.stringify(row.content))],
    );
  }
  for (const dictionary of grown) {
    await manager.update(Dictionary, dictionary.id, {
      wordCount: await manager.countBy(Word, { dictionaryId: dictionary.id }),
    });
  }

  return result;
}

async function addWord(
  manager: EntityManager,
  entry: WordContent,
  dictionary: Dictionary,
  partOfSpeechId: number,
): Promise<void> {
  const word = await manager.save(
    manager.create(Word, {
      dictionaryId: dictionary.id,
      partOfSpeechId,
      value: entry.word,
      normalizedValue: normalizeValue(entry.word),
    }),
  );
  const meaning = await manager.save(
    manager.create(Meaning, {
      wordId: word.id,
      shortValue: null,
      value: entry.definition,
      normalizedValue: normalizeValue(entry.definition),
      notes: null,
      cefrLevel: entry.level as Meaning['cefrLevel'],
      position: 1,
    }),
  );
  await manager.insert(
    Translation,
    entry.translations.map((value, index) => ({
      dictionaryId: dictionary.id,
      wordId: word.id,
      meaningId: meaning.id,
      value,
      normalizedValue: normalizeValue(value),
      notes: null,
      position: index + 1,
    })),
  );
  await manager.insert(Example, {
    meaningId: meaning.id,
    value: entry.example,
    usage: 'Everyday English',
  });
  const category = await manager.findOneBy(PronunciationCategory, {
    languageId: dictionary.sourceLanguageId,
    title: 'IPA',
  });
  if (category) {
    await manager.insert(Pronunciation, {
      wordId: word.id,
      categoryId: category.id,
      value: entry.pronunciation,
      audio: null,
    });
  }
}
