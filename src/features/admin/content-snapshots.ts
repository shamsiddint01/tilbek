import type {
  DataSource,
  EntityTarget,
  FindOptionsRelations,
  ObjectLiteral,
} from 'typeorm';
import { Collocation } from '../dictionary/entities/collocation.entity';
import { Dictionary } from '../dictionary/entities/dictionary.entity';
import { Example } from '../dictionary/entities/example.entity';
import { Meaning } from '../dictionary/entities/meaning.entity';
import { MeaningDomain } from '../dictionary/entities/meaning-domain.entity';
import { MeaningPhrase } from '../dictionary/entities/meaning-phrase.entity';
import { MeaningProperty } from '../dictionary/entities/meaning-property.entity';
import { MeaningRelation } from '../dictionary/entities/meaning-relation.entity';
import { Pronunciation } from '../dictionary/entities/pronunciation.entity';
import { Translation } from '../dictionary/entities/translation.entity';
import { Word } from '../dictionary/entities/word.entity';
import { Domain } from '../language/entities/domain.entity';
import { Language } from '../language/entities/language.entity';
import { PartOfSpeech } from '../language/entities/part-of-speech.entity';
import { PosPropertyCategory } from '../language/entities/pos-property-category.entity';
import { PronunciationCategory } from '../language/entities/pronunciation-category.entity';
import { Property } from '../language/entities/property.entity';
import { PropertyCategory } from '../language/entities/property-category.entity';
import { RelationRule } from '../language/entities/relation-rule.entity';

/** What the audit log says about one record, in words instead of ids. */
export interface ContentSnapshot {
  targetType: string;
  targetId: string | number;
  label: string;
  fields: Record<string, unknown>;
  /** Only worth a line when an update changes them. */
  details?: Record<string, unknown>;
}

interface ContentSource<T extends ObjectLiteral> {
  entity: EntityTarget<T>;
  relations: FindOptionsRelations<T>;
  /** The columns that identify a record, for links without an id. */
  key?: Record<string, string>;
  describe: (row: T) => ContentSnapshot;
}

/** Keeps the row type inside each entry while the map stays uniform. */
const source = <T extends ObjectLiteral>(value: ContentSource<T>) =>
  value as unknown as ContentSource<ObjectLiteral>;

/** Everything that belongs to a word is filed under that word. */
const ofWord = (
  word: Word,
  fields: Record<string, unknown>,
  details?: Record<string, unknown>,
): ContentSnapshot => ({
  targetType: 'word',
  targetId: word.id,
  label: word.value,
  fields,
  details,
});

const short = (meaning: Meaning) => meaning.shortValue ?? meaning.value;
const inMeaning = { meaning: { word: true } };

const titled = <T extends { id: number }>(
  targetType: string,
  label: (row: T) => string,
  fields: (row: T) => Record<string, unknown>,
) => (row: T): ContentSnapshot => ({
  targetType,
  targetId: row.id,
  label: label(row),
  fields: fields(row),
});

const sources = {
  word: source<Word>({
    entity: Word,
    relations: {
      dictionary: true,
      partOfSpeech: true,
      meanings: true,
      translations: true,
    },
    describe: (row) =>
      ofWord(row, {
        word: row.value,
        partOfSpeech: row.partOfSpeech.title,
        dictionary: row.dictionary.title,
        // Empty for a new word; the only trace of the content of a deleted one.
        translations: row.translations.map((item) => item.value),
        meanings: row.meanings.map((item) => item.value),
      }),
  }),
  meaning: source<Meaning>({
    entity: Meaning,
    relations: { word: true, translations: true },
    describe: (row) =>
      ofWord(
        row.word,
        {
          definition: row.value,
          shortMeaning: row.shortValue,
          level: row.cefrLevel,
          notes: row.notes,
          translations: row.translations.map((item) => item.value),
        },
        { position: row.position, word: row.word.value },
      ),
  }),
  translation: source<Translation>({
    entity: Translation,
    relations: { word: true, meaning: true },
    describe: (row) =>
      ofWord(
        row.word,
        { translation: row.value, notes: row.notes, meaning: short(row.meaning) },
        { position: row.position },
      ),
  }),
  pronunciation: source<Pronunciation>({
    entity: Pronunciation,
    relations: { word: true, category: true },
    describe: (row) =>
      ofWord(row.word, {
        pronunciation: row.value,
        category: row.category.title,
        audio: row.audio,
      }),
  }),
  example: source<Example>({
    entity: Example,
    relations: inMeaning,
    describe: (row) =>
      ofWord(row.meaning.word, {
        example: row.value,
        usage: row.usage,
        meaning: short(row.meaning),
      }),
  }),
  collocation: source<Collocation>({
    entity: Collocation,
    relations: inMeaning,
    describe: (row) =>
      ofWord(
        row.meaning.word,
        { collocation: row.value, notes: row.notes, meaning: short(row.meaning) },
        { position: row.position },
      ),
  }),
  'meaning-phrase': source<MeaningPhrase>({
    entity: MeaningPhrase,
    relations: inMeaning,
    describe: (row) =>
      ofWord(
        row.meaning.word,
        { phrase: row.value, notes: row.notes, meaning: short(row.meaning) },
        { position: row.position },
      ),
  }),
  'meaning-domain': source<MeaningDomain>({
    entity: MeaningDomain,
    relations: { ...inMeaning, domain: true },
    key: { meaningId: 'meaningId', domainId: 'domainId' },
    describe: (row) =>
      ofWord(row.meaning.word, {
        domain: row.domain.title,
        meaning: short(row.meaning),
      }),
  }),
  'meaning-property': source<MeaningProperty>({
    entity: MeaningProperty,
    relations: { ...inMeaning, property: { category: true } },
    key: { meaningId: 'meaningId', propertyId: 'propertyId' },
    describe: (row) =>
      ofWord(row.meaning.word, {
        property: row.property.value,
        category: row.property.category.title,
        meaning: short(row.meaning),
      }),
  }),
  'meaning-relation': source<MeaningRelation>({
    entity: MeaningRelation,
    relations: { sourceMeaning: { word: true }, targetMeaning: { word: true } },
    key: {
      sourceMeaningId: 'meaningId',
      targetMeaningId: 'targetMeaningId',
      relationType: 'relationType',
    },
    describe: (row) =>
      ofWord(row.sourceMeaning.word, {
        relatedWord: row.targetMeaning.word.value,
        relationType: row.relationType,
        meaning: short(row.sourceMeaning),
      }),
  }),
  dictionary: source<Dictionary>({
    entity: Dictionary,
    relations: { sourceLanguage: true, targetLanguage: true },
    describe: titled('dictionary', (row) => row.title, (row) => ({
      title: row.title,
      description: row.description,
      sourceLanguage: row.sourceLanguage.title,
      targetLanguage: row.targetLanguage.title,
      isActive: row.isActive,
    })),
  }),
  language: source<Language>({
    entity: Language,
    relations: {},
    describe: titled('language', (row) => row.title, (row) => ({
      title: row.title,
      nativeTitle: row.nativeTitle,
      shortCode: row.shortCode,
      isRtl: row.isRtl,
    })),
  }),
  'part-of-speech': source<PartOfSpeech>({
    entity: PartOfSpeech,
    relations: { language: true },
    describe: titled('part-of-speech', (row) => row.title, (row) => ({
      title: row.title,
      shortTitle: row.shortTitle,
      description: row.description,
      language: row.language.title,
      position: row.position,
    })),
  }),
  'relation-rule': source<RelationRule>({
    entity: RelationRule,
    relations: {
      language: true,
      sourcePartOfSpeech: true,
      targetPartOfSpeech: true,
    },
    describe: titled(
      'relation-rule',
      (row) =>
        `${row.relationType}: ${row.sourcePartOfSpeech.title}, ${row.targetPartOfSpeech.title}`,
      (row) => ({
        relationType: row.relationType,
        sourcePartOfSpeech: row.sourcePartOfSpeech.title,
        targetPartOfSpeech: row.targetPartOfSpeech.title,
        language: row.language.title,
      }),
    ),
  }),
  'pronunciation-category': source<PronunciationCategory>({
    entity: PronunciationCategory,
    relations: { language: true },
    describe: titled('pronunciation-category', (row) => row.title, (row) => ({
      title: row.title,
      description: row.description,
      language: row.language.title,
      position: row.position,
    })),
  }),
  'property-category': source<PropertyCategory>({
    entity: PropertyCategory,
    relations: { language: true },
    describe: titled('property-category', (row) => row.title, (row) => ({
      title: row.title,
      description: row.description,
      isMutuallyExclusive: row.isMutuallyExclusive,
      language: row.language.title,
      position: row.position,
    })),
  }),
  property: source<Property>({
    entity: Property,
    relations: { category: true },
    describe: titled('property', (row) => row.value, (row) => ({
      property: row.value,
      description: row.description,
      category: row.category.title,
      position: row.position,
    })),
  }),
  domain: source<Domain>({
    entity: Domain,
    relations: { language: true, parent: true },
    describe: titled('domain', (row) => row.title, (row) => ({
      title: row.title,
      description: row.description,
      parent: row.parent?.title ?? null,
      language: row.language.title,
      position: row.position,
    })),
  }),
  'pos-property-category': source<PosPropertyCategory>({
    entity: PosPropertyCategory,
    relations: { partOfSpeech: true, propertyCategory: true },
    key: {
      partOfSpeechId: 'partOfSpeechId',
      propertyCategoryId: 'propertyCategoryId',
    },
    describe: (row) => ({
      targetType: 'part-of-speech',
      targetId: row.partOfSpeechId,
      label: row.partOfSpeech.title,
      fields: { category: row.propertyCategory.title },
    }),
  }),
};

export type ContentResource = keyof typeof sources;

export const isContentResource = (value: string): value is ContentResource =>
  Object.hasOwn(sources, value);

/** Finds the key columns in a saved record or in the route's parameters. */
export function contentKey(
  resource: ContentResource,
  from: 'record' | 'params',
  values: Record<string, unknown>,
): Record<string, unknown> | null {
  const names = sources[resource].key ?? { id: 'id' };
  const key: Record<string, unknown> = {};
  for (const [column, param] of Object.entries(names)) {
    const value = values[from === 'record' ? column : param];
    // Parameters are not validated yet when this runs.
    if (column === 'relationType') key[column] = value;
    else if (/^\d{1,9}$/.test(String(value))) key[column] = Number(value);
    else return null;
  }
  return key;
}

export async function loadSnapshot(
  dataSource: DataSource,
  resource: ContentResource,
  key: Record<string, unknown>,
): Promise<ContentSnapshot | null> {
  const { describe, entity, relations } = sources[resource];
  const row = await dataSource
    .getRepository(entity)
    .findOne({ where: key, relations, relationLoadStrategy: 'query' });
  return row ? describe(row) : null;
}
