import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Brackets,
  DataSource,
  DeepPartial,
  EntityManager,
  EntityTarget,
  FindOptionsWhere,
  In,
  ObjectLiteral,
} from 'typeorm';
import { handleDatabaseError } from '../../core/database/database-error';
import { CefrLevel } from '../../core/database/enums';
import { normalizeValue } from '../../core/database/normalize-value';
import { Domain } from '../language/entities/domain.entity';
import { Property } from '../language/entities/property.entity';
import { UserWordProgress } from '../learning/entities/user-word-progress.entity';
import { WordListItem } from '../learning/entities/word-list-item.entity';
import { Collocation } from './entities/collocation.entity';
import { Example } from './entities/example.entity';
import { Meaning } from './entities/meaning.entity';
import { MeaningDomain } from './entities/meaning-domain.entity';
import { MeaningPhrase } from './entities/meaning-phrase.entity';
import { MeaningProperty } from './entities/meaning-property.entity';
import { MeaningRelation } from './entities/meaning-relation.entity';
import { Pronunciation } from './entities/pronunciation.entity';
import { Translation } from './entities/translation.entity';
import { Word } from './entities/word.entity';
import { WordSearchQueryDto } from './dtos/dictionary.dto';
import { wordPartQueries } from './word-parts';

const defaultPageSize = 20;

const byPosition = (
  a: { position: number; id: number },
  b: { position: number; id: number },
) => a.position - b.position || a.id - b.id;

const byCategory = (a: Pronunciation, b: Pronunciation) =>
  a.category.position - b.category.position || a.id - b.id;

@Injectable()
export class DictionaryService {
  constructor(private readonly dataSource: DataSource) {}

  async list<T extends ObjectLiteral>(entity: EntityTarget<T>) {
    return this.dataSource.getRepository(entity).find();
  }

  async get<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    id: number,
    name: string,
  ) {
    const item = await this.dataSource
      .getRepository(entity)
      .createQueryBuilder('item')
      .where('item.id = :id', { id })
      .getOne();
    if (!item) {
      throw new NotFoundException(`${name} with given id does not exist.`);
    }
    return item;
  }

  async create<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    payload: DeepPartial<T>,
  ) {
    const repository = this.dataSource.getRepository(entity);
    try {
      return await repository.save(repository.create(payload));
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async update<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    id: number,
    payload: DeepPartial<T>,
    name: string,
  ) {
    const repository = this.dataSource.getRepository(entity);
    const item = await this.get(entity, id, name);
    Object.assign(item, payload);
    try {
      return await repository.save(item);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async delete<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    id: number,
    name: string,
  ) {
    const repository = this.dataSource.getRepository(entity);
    const item = await this.get(entity, id, name);
    try {
      await repository.remove(item);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  /** Finds words where any part of the word or a translation starts with the search term. */
  async searchWords(query: WordSearchQueryDto, userId: number) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? defaultPageSize;
    const search = normalizeValue(query.search ?? '');
    const repository = this.dataSource.getRepository(Word);
    const filtered = repository.createQueryBuilder('word');

    if (search) {
      const term = `${search.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
      filtered.andWhere(
        new Brackets((where) => {
          where
            .where('word.normalizedValue LIKE :term', { term })
            .orWhere('word.normalizedValue LIKE :inner', { inner: `% ${term}` })
            .orWhere(
              `word.id IN (SELECT t.word_id FROM translations t
                WHERE t.normalized_value LIKE :term OR t.normalized_value LIKE :inner)`,
            );
        }),
      );
    }
    if (query.dictionaryId) {
      filtered.andWhere('word.dictionaryId = :dictionaryId', {
        dictionaryId: query.dictionaryId,
      });
    }
    if (query.partOfSpeechId) {
      filtered.andWhere('word.partOfSpeechId = :partOfSpeechId', {
        partOfSpeechId: query.partOfSpeechId,
      });
    }
    if (query.cefrLevel) {
      filtered.andWhere(
        `EXISTS (SELECT 1 FROM meanings m
          WHERE m.word_id = word.id AND m.cefr_level = :cefrLevel)`,
        { cefrLevel: query.cefrLevel },
      );
    }

    if (query.missing) filtered.andWhere(`NOT EXISTS (${wordPartQueries[query.missing]})`);

    if (query.progress) {
      filtered.andWhere(
        query.progress === 'none'
          ? `NOT EXISTS (SELECT 1 FROM user_word_progress p
              WHERE p.word_id = word.id AND p.user_id = :userId)`
          : `EXISTS (SELECT 1 FROM user_word_progress p
              WHERE p.word_id = word.id AND p.user_id = :userId
                AND p.status IN ('learning', 'mastered'))`,
        { userId },
      );
    }

    if (query.random) {
      filtered.addSelect('RANDOM()', 'match_rank').orderBy('match_rank', 'ASC');
    } else if (search) {
      // The word itself, then words that start with it, then translations.
      filtered
        .addSelect(
          `CASE WHEN word.normalizedValue = :search THEN 0
            WHEN word.normalizedValue LIKE :term THEN 1 ELSE 2 END`,
          'match_rank',
        )
        .setParameter('search', search)
        .orderBy('match_rank', 'ASC');
    }

    const [words, total] = await filtered
      .addOrderBy('word.normalizedValue', 'ASC')
      .addOrderBy('word.id', 'ASC')
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .getManyAndCount();
    if (words.length === 0) {
      return { items: [], total, page, pageSize };
    }

    const loaded = await repository.find({
      where: { id: In(words.map((word) => word.id)) },
      relations: {
        partOfSpeech: true,
        translations: true,
        pronunciations: { category: true },
        meanings: true,
      },
      relationLoadStrategy: 'query',
    });
    const byId = new Map(loaded.map((word) => [word.id, word]));
    const items = words.flatMap(({ id }) => {
      const found = byId.get(id);
      if (!found) return [];
      const { meanings, pronunciations, ...word } = found;
      word.translations.sort(byPosition);
      meanings.sort(byPosition);
      return [
        {
          ...word,
          cefrLevel:
            meanings.find((meaning) => meaning.cefrLevel)?.cefrLevel ?? null,
          definition: meanings[0]?.value ?? null,
          pronunciation: pronunciations.sort(byCategory)[0]?.value ?? null,
        },
      ];
    });
    return { items, total, page, pageSize };
  }

  /** Random example sentences of one level, at most one for each word. */
  async getPracticeSentences(cefrLevel: CefrLevel, count = 5) {
    return this.dataSource.query<
      {
        exampleId: number;
        sentence: string;
        wordId: number;
        word: string;
        translation: string | null;
      }[]
    >(
      `SELECT * FROM (
        SELECT DISTINCT ON (w.id)
          e.id AS "exampleId", e.value AS sentence, w.id AS "wordId", w.value AS word,
          (SELECT t.value FROM translations t WHERE t.word_id = w.id
            ORDER BY t.position, t.id LIMIT 1) AS translation
        FROM examples e
        JOIN meanings m ON m.id = e.meaning_id
        JOIN words w ON w.id = m.word_id
        WHERE m.cefr_level = $1
        ORDER BY w.id, RANDOM()
      ) sentences
      ORDER BY RANDOM() LIMIT $2`,
      [cefrLevel, count],
    );
  }

  /** One word with everything the word page shows, in display order. */
  async getWordDetails(id: number) {
    const word = await this.dataSource.getRepository(Word).findOne({
      where: { id },
      relations: {
        dictionary: { sourceLanguage: true, targetLanguage: true },
        partOfSpeech: true,
        pronunciations: { category: true },
        meanings: {
          examples: true,
          translations: true,
          collocations: true,
          phrases: true,
          domains: { domain: { parent: true } },
          properties: { property: { category: true } },
          outgoingRelations: { targetMeaning: { word: true } },
          incomingRelations: { sourceMeaning: { word: true } },
        },
      },
      relationLoadStrategy: 'query',
    });
    if (!word) {
      throw new NotFoundException('Word with given id does not exist.');
    }

    const related = (meaning: Meaning) => ({
      meaningId: meaning.id,
      meaning: meaning.shortValue ?? meaning.value,
      wordId: meaning.wordId,
      word: meaning.word.value,
    });

    const { meanings, pronunciations, ...rest } = word;
    return {
      ...rest,
      pronunciations: pronunciations.sort(byCategory),
      meanings: meanings
        .sort(byPosition)
        .map(({ incomingRelations, outgoingRelations, ...meaning }) => ({
          ...meaning,
          examples: meaning.examples.sort((a, b) => a.id - b.id),
          translations: meaning.translations.sort(byPosition),
          collocations: meaning.collocations.sort(byPosition),
          phrases: meaning.phrases.sort(byPosition),
          domains: meaning.domains.map((link) => link.domain).sort(byPosition),
          properties: meaning.properties
            .map((link) => link.property)
            .sort(
              (a, b) =>
                a.category.position - b.category.position || byPosition(a, b),
            ),
          // "outgoing": this meaning is the source of the relation.
          relations: [
            ...outgoingRelations.map((relation) => ({
              direction: 'outgoing' as const,
              relationType: relation.relationType,
              ...related(relation.targetMeaning),
            })),
            ...incomingRelations.map((relation) => ({
              direction: 'incoming' as const,
              relationType: relation.relationType,
              ...related(relation.sourceMeaning),
            })),
          ],
        })),
    };
  }

  async createWord(payload: DeepPartial<Word>) {
    const normalizedValue = this.normalizeRequired(payload.value, 128);
    const repository = this.dataSource.getRepository(Word);
    const word = repository.create(payload);
    word.normalizedValue = normalizedValue;
    try {
      return await repository.save(word);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async updateWord(id: number, payload: DeepPartial<Word>) {
    const word = await this.get(Word, id, 'Word');
    if (
      payload.dictionaryId !== undefined &&
      payload.dictionaryId !== word.dictionaryId
    ) {
      const related = await Promise.all([
        this.dataSource.getRepository(Meaning).existsBy({ wordId: id }),
        this.dataSource.getRepository(Pronunciation).existsBy({ wordId: id }),
        this.dataSource.getRepository(Translation).existsBy({ wordId: id }),
        this.isUsedByLearners(this.dataSource.manager, id),
      ]);
      if (related.includes(true)) {
        throw new ConflictException(
          'A word with related records cannot change its dictionary.',
        );
      }
    }
    if (
      payload.partOfSpeechId !== undefined &&
      payload.partOfSpeechId !== word.partOfSpeechId
    ) {
      // Only these two are checked against the part of speech by the database.
      const dependent = await Promise.all([
        this.dataSource
          .getRepository(MeaningProperty)
          .existsBy({ meaning: { wordId: id } }),
        this.dataSource
          .getRepository(MeaningRelation)
          .existsBy([
            { sourceMeaning: { wordId: id } },
            { targetMeaning: { wordId: id } },
          ]),
      ]);
      if (dependent.includes(true)) {
        throw new ConflictException(
          'Remove the grammar properties and related words of this word before changing its part of speech.',
        );
      }
    }

    Object.assign(word, payload);
    if (payload.value !== undefined) {
      word.normalizedValue = this.normalizeRequired(payload.value, 128);
    }
    try {
      return await this.dataSource.getRepository(Word).save(word);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  /** Deletes a word with its content, unless learners already use it. */
  async deleteWord(id: number) {
    await this.get(Word, id, 'Word');
    try {
      await this.dataSource.transaction(async (manager) => {
        if (await this.isUsedByLearners(manager, id)) {
          throw new ConflictException(
            'Learners have this word in their progress or word lists, so it cannot be deleted.',
          );
        }
        const meanings = await manager.find(Meaning, {
          where: { wordId: id },
          select: { id: true },
        });
        await this.deleteMeanings(
          manager,
          meanings.map((meaning) => meaning.id),
        );
        await manager.delete(Pronunciation, { wordId: id });
        await manager.delete(Word, { id });
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async deleteMeaning(id: number) {
    await this.get(Meaning, id, 'Meaning');
    try {
      await this.dataSource.transaction((manager) =>
        this.deleteMeanings(manager, [id]),
      );
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  private async deleteMeanings(manager: EntityManager, ids: number[]) {
    if (ids.length === 0) return;
    const meaningId = In(ids);
    await manager.delete(MeaningRelation, { sourceMeaningId: meaningId });
    await manager.delete(MeaningRelation, { targetMeaningId: meaningId });
    for (const entity of [
      MeaningDomain,
      MeaningProperty,
      Translation,
      Example,
      Collocation,
      MeaningPhrase,
    ]) {
      await manager.delete(entity, { meaningId });
    }
    await manager.delete(Meaning, { id: meaningId });
  }

  private async isUsedByLearners(manager: EntityManager, wordId: number) {
    return (
      (await manager.existsBy(UserWordProgress, { wordId })) ||
      (await manager.existsBy(WordListItem, { wordId }))
    );
  }

  async createMeaning(payload: DeepPartial<Meaning>) {
    const normalizedValue = this.normalizeRequired(payload.value);
    const repository = this.dataSource.getRepository(Meaning);
    const meaning = repository.create(payload);
    meaning.normalizedValue = normalizedValue;
    try {
      return await repository.save(meaning);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async updateMeaning(id: number, payload: DeepPartial<Meaning>) {
    const meaning = await this.get(Meaning, id, 'Meaning');
    if (payload.wordId !== undefined && payload.wordId !== meaning.wordId) {
      const [hasDomains, hasProperties, hasRelations, hasTranslations] =
        await Promise.all([
          this.dataSource
            .getRepository(MeaningDomain)
            .existsBy({ meaningId: id }),
          this.dataSource
            .getRepository(MeaningProperty)
            .existsBy({ meaningId: id }),
          this.dataSource
            .getRepository(MeaningRelation)
            .createQueryBuilder('relation')
            .where(
              'relation.sourceMeaningId = :id OR relation.targetMeaningId = :id',
              { id },
            )
            .getExists(),
          this.dataSource
            .getRepository(Translation)
            .existsBy({ meaningId: id }),
        ]);
      if (hasDomains || hasProperties || hasRelations || hasTranslations) {
        throw new ConflictException(
          'A meaning with related records cannot be moved to another word.',
        );
      }
    }

    Object.assign(meaning, payload);
    if (payload.value !== undefined) {
      meaning.normalizedValue = this.normalizeRequired(payload.value);
    }
    try {
      return await this.dataSource.getRepository(Meaning).save(meaning);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async createTranslation(payload: DeepPartial<Translation>) {
    const normalizedValue = this.normalizeRequired(payload.value, 512);
    const repository = this.dataSource.getRepository(Translation);
    const translation = repository.create(payload);
    translation.normalizedValue = normalizedValue;
    try {
      return await repository.save(translation);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async updateTranslation(id: number, payload: DeepPartial<Translation>) {
    const translation = await this.get(Translation, id, 'Translation');
    Object.assign(translation, payload);
    if (payload.value !== undefined) {
      translation.normalizedValue = this.normalizeRequired(payload.value, 512);
    }
    try {
      return await this.dataSource.getRepository(Translation).save(translation);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async createCollocation(payload: DeepPartial<Collocation>) {
    const normalizedValue = this.normalizeRequired(payload.value, 256);
    const repository = this.dataSource.getRepository(Collocation);
    const collocation = repository.create(payload);
    collocation.normalizedValue = normalizedValue;
    try {
      return await repository.save(collocation);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async updateCollocation(id: number, payload: DeepPartial<Collocation>) {
    const collocation = await this.get(Collocation, id, 'Collocation');
    Object.assign(collocation, payload);
    if (payload.value !== undefined) {
      collocation.normalizedValue = this.normalizeRequired(payload.value, 256);
    }
    try {
      return await this.dataSource.getRepository(Collocation).save(collocation);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async createMeaningPhrase(payload: DeepPartial<MeaningPhrase>) {
    const normalizedValue = this.normalizeRequired(payload.value, 256);
    const repository = this.dataSource.getRepository(MeaningPhrase);
    const phrase = repository.create(payload);
    phrase.normalizedValue = normalizedValue;
    try {
      return await repository.save(phrase);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async updateMeaningPhrase(id: number, payload: DeepPartial<MeaningPhrase>) {
    const phrase = await this.get(MeaningPhrase, id, 'Meaning phrase');
    Object.assign(phrase, payload);
    if (payload.value !== undefined) {
      phrase.normalizedValue = this.normalizeRequired(payload.value, 256);
    }
    try {
      return await this.dataSource.getRepository(MeaningPhrase).save(phrase);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async addMeaningDomain(meaningId: number, domainId: number) {
    const [meaning, domain] = await Promise.all([
      this.dataSource.getRepository(Meaning).findOneBy({ id: meaningId }),
      this.dataSource.getRepository(Domain).findOneBy({ id: domainId }),
    ]);
    if (!meaning) {
      throw new NotFoundException('Meaning with given id does not exist.');
    }
    if (!domain) {
      throw new NotFoundException('Domain with given id does not exist.');
    }
    return this.create(MeaningDomain, { meaningId, domainId });
  }

  async addMeaningProperty(meaningId: number, propertyId: number) {
    const [meaning, property] = await Promise.all([
      this.dataSource.getRepository(Meaning).findOneBy({ id: meaningId }),
      this.dataSource
        .getRepository(Property)
        .findOneBy({ id: propertyId }),
    ]);
    if (!meaning) {
      throw new NotFoundException('Meaning with given id does not exist.');
    }
    if (!property) {
      throw new NotFoundException('Property with given id does not exist.');
    }

    return this.create(MeaningProperty, { meaningId, propertyId });
  }

  async addMeaningRelation(
    sourceMeaningId: number,
    targetMeaningId: number,
    relationType: MeaningRelation['relationType'],
  ) {
    return this.create(MeaningRelation, {
      sourceMeaningId,
      targetMeaningId,
      relationType,
    });
  }

  async removeLink<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    where: FindOptionsWhere<T>,
    message: string,
  ) {
    const repository = this.dataSource.getRepository(entity);
    const item = await repository.findOneBy(where);
    if (!item) {
      throw new NotFoundException(message);
    }
    try {
      await repository.remove(item);
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  private normalizeRequired(value: string | null | undefined, maxLength?: number) {
    if (value === undefined || value === null) {
      throw new BadRequestException('A value is required.');
    }
    const normalized = normalizeValue(value);
    if (!normalized) {
      throw new BadRequestException('A value cannot be empty.');
    }
    if (maxLength && Array.from(normalized).length > maxLength) {
      throw new BadRequestException(
        `The normalized value cannot exceed ${maxLength} characters.`,
      );
    }
    return normalized;
  }
}
