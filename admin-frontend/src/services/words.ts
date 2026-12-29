import { requestJson, requestVoid } from './http'

export const CEFR_LEVELS = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'] as const

/** Parts of a word that can still be missing. */
export const WORD_GAPS = ['translation', 'definition', 'example', 'pronunciation'] as const
export type WordGap = (typeof WORD_GAPS)[number]

export interface Dictionary {
  id: number
  title: string
  sourceLanguageId: number
}
export interface PartOfSpeech {
  id: number
  languageId: number
  title: string
}
export interface PronunciationCategory {
  id: number
  languageId: number
  title: string
}
export interface Domain {
  id: number
  languageId: number
  parentId: number | null
  title: string
}
export interface PropertyCategory {
  id: number
  languageId: number
  title: string
  isMutuallyExclusive: boolean
}
export interface Property {
  id: number
  categoryId: number
  value: string
}
export interface PosPropertyCategory {
  partOfSpeechId: number
  propertyCategoryId: number
}
export interface RelationRule {
  id: number
  languageId: number
  sourcePartOfSpeechId: number
  targetPartOfSpeechId: number
  relationType: string
}

export interface WordRow {
  id: number
  dictionaryId: number
  value: string
  partOfSpeech: PartOfSpeech
  translations: { id: number; value: string }[]
  cefrLevel: string | null
  pronunciation: string | null
}
export interface WordListParams {
  missing?: WordGap
  search?: string
  dictionaryId?: number
  partOfSpeechId?: number
  cefrLevel?: string
  page?: number
}
export interface WordPage {
  items: WordRow[]
  total: number
  page: number
  pageSize: number
}

export interface NotedItem {
  id: number
  value: string
  notes: string | null
  position: number
}
export interface WordRelation {
  /** "incoming" relations are saved on the other word. */
  direction: 'outgoing' | 'incoming'
  relationType: string
  meaningId: number
  meaning: string
  wordId: number
  word: string
}
export interface WordMeaning {
  id: number
  shortValue: string | null
  value: string
  notes: string | null
  cefrLevel: string | null
  position: number
  translations: NotedItem[]
  examples: { id: number; value: string; usage: string }[]
  collocations: NotedItem[]
  phrases: NotedItem[]
  domains: Domain[]
  properties: (Property & { category: PropertyCategory })[]
  relations: WordRelation[]
}
export interface WordDetails {
  id: number
  value: string
  dictionaryId: number
  dictionary: Dictionary & {
    sourceLanguage: { shortCode: string }
    targetLanguage: { shortCode: string; isRtl: boolean }
  }
  partOfSpeechId: number
  partOfSpeech: PartOfSpeech
  pronunciations: {
    id: number
    categoryId: number
    value: string
    audio: string | null
    category: PronunciationCategory
  }[]
  meanings: WordMeaning[]
}

/** Collections that share the same create, update and delete paths. */
export type WordResource =
  | 'words'
  | 'meanings'
  | 'pronunciations'
  | 'translations'
  | 'examples'
  | 'collocations'
  | 'meaning-phrases'

const list =
  <T>(path: string) =>
  (signal?: AbortSignal) =>
    requestJson<T[]>(`/v1/${path}`, { signal })

export const wordsApi = {
  search: (params: WordListParams & { pageSize?: number }, signal?: AbortSignal) => {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') query.set(key, String(value))
    }
    return requestJson<WordPage>(`/v1/words/search?${query}`, { signal })
  },
  details: (id: number, signal?: AbortSignal) => requestJson<WordDetails>(`/v1/words/${id}/details`, { signal }),

  create: (resource: WordResource | 'domains' | 'relation-rules', body: object) =>
    requestJson<{ id: number }>(`/v1/${resource}`, { method: 'POST', body }),
  update: (resource: WordResource, id: number, body: object) =>
    requestJson<unknown>(`/v1/${resource}/${id}`, { method: 'PATCH', body }),
  remove: (resource: WordResource, id: number) => requestVoid(`/v1/${resource}/${id}`, { method: 'DELETE' }),

  link: (meaningId: number, kind: 'domains' | 'properties' | 'relations', body: object) =>
    requestJson<unknown>(`/v1/meanings/${meaningId}/${kind}`, { method: 'POST', body }),
  unlink: (meaningId: number, path: string) => requestVoid(`/v1/meanings/${meaningId}/${path}`, { method: 'DELETE' }),

  dictionaries: list<Dictionary>('dictionaries'),
  partsOfSpeech: list<PartOfSpeech>('parts-of-speech'),
  pronunciationCategories: list<PronunciationCategory>('pronunciation-categories'),
  domains: list<Domain>('domains'),
  propertyCategories: list<PropertyCategory>('property-categories'),
  properties: list<Property>('properties'),
  posPropertyCategories: list<PosPropertyCategory>('pos-property-categories'),
  relationRules: list<RelationRule>('relation-rules'),
}
