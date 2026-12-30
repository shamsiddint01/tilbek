import { requestJson } from './http'

export interface DictionaryResponse {
  id: number
  title: string
  description: string | null
  sourceLanguageId: number
  targetLanguageId: number
  wordCount: number
  isActive: boolean
}

export interface WordResponse {
  id: number
  dictionaryId: number
  partOfSpeechId: number
  value: string
  normalizedValue: string
}

export interface MeaningResponse {
  id: number
  wordId: number
  shortValue: string | null
  value: string
  notes: string | null
  cefrLevel: string | null
  position: number
}

export interface TranslationResponse {
  id: number
  wordId: number
  meaningId: number
  value: string
  notes: string | null
  position: number
}

export interface ExampleResponse {
  id: number
  meaningId: number
  value: string
  usage: string
}

export interface PronunciationResponse {
  id: number
  wordId: number
  categoryId: number
  value: string
  audio: string | null
}

export interface WordSearchItem {
  id: number
  dictionaryId: number
  value: string
  definition: string | null
  cefrLevel: string | null
  pronunciation: string | null
  /** The most common one first. */
  translations: { id: number; value: string }[]
}

export interface WordSearchPage {
  items: WordSearchItem[]
  total: number
  page: number
  pageSize: number
}

interface LanguageSummary {
  shortCode: string
  isRtl: boolean
}

interface NotedValue {
  id: number
  value: string
  notes: string | null
}

export interface WordRelation {
  /** "outgoing": saved on this word. "incoming": saved on the other word. */
  direction: 'outgoing' | 'incoming'
  relationType: string
  meaningId: number
  wordId: number
  word: string
}

export interface WordDetailsMeaning {
  id: number
  shortValue: string | null
  value: string
  notes: string | null
  cefrLevel: string | null
  position: number
  translations: NotedValue[]
  examples: { id: number; value: string; usage: string }[]
  collocations: NotedValue[]
  phrases: NotedValue[]
  domains: { id: number; title: string; parent: { title: string } | null }[]
  properties: { id: number; value: string; category: { title: string } }[]
  relations: WordRelation[]
}

export interface WordDetailsResponse {
  id: number
  value: string
  normalizedValue: string
  dictionary: {
    id: number
    title: string
    sourceLanguage: LanguageSummary
    targetLanguage: LanguageSummary
  }
  partOfSpeech: { id: number; title: string; shortTitle: string | null }
  pronunciations: {
    id: number
    value: string
    audio: string | null
    category: { title: string }
  }[]
  meanings: WordDetailsMeaning[]
}

export interface WordSearchOptions {
  q?: string
  dictionaryId?: string
  cefrLevel?: string
  /** `none`: not started yet. `practised`: being learnt or mastered. */
  progress?: 'none' | 'practised'
  random?: boolean
  page?: number
  /** 100 at most. */
  pageSize?: number
}

export function searchWords(
  options: WordSearchOptions,
  signal?: AbortSignal,
): Promise<WordSearchPage> {
  const params = new URLSearchParams({
    page: String(options.page ?? 1),
    pageSize: String(options.pageSize ?? 30),
  })
  if (options.q) params.set('search', options.q)
  if (options.dictionaryId) params.set('dictionaryId', options.dictionaryId)
  if (options.cefrLevel) params.set('cefrLevel', options.cefrLevel)
  if (options.progress) params.set('progress', options.progress)
  if (options.random) params.set('random', 'true')
  return requestJson(`/v1/words/search?${params}`, { signal })
}

export interface PracticeSentence {
  exampleId: number
  sentence: string
  wordId: number
  word: string
  translation: string | null
}

/** Random example sentences of one level, at most one for each word. */
export function listPracticeSentences(
  cefrLevel: string,
  count: number,
  signal?: AbortSignal,
): Promise<PracticeSentence[]> {
  const params = new URLSearchParams({ cefrLevel, count: String(count) })
  return requestJson(`/v1/examples/practice?${params}`, { signal })
}

export function getWordDetails(
  id: number,
  signal?: AbortSignal,
): Promise<WordDetailsResponse> {
  return requestJson(`/v1/words/${id}/details`, { signal })
}

export function listDictionaries(
  signal?: AbortSignal,
): Promise<DictionaryResponse[]> {
  return requestJson('/v1/dictionaries', { signal })
}

export function getDictionaryById(
  id: number,
  signal?: AbortSignal,
): Promise<DictionaryResponse> {
  return requestJson(`/v1/dictionaries/${id}`, { signal })
}

export function listWords(signal?: AbortSignal): Promise<WordResponse[]> {
  return requestJson('/v1/words', { signal })
}

export function getWordById(
  id: number,
  signal?: AbortSignal,
): Promise<WordResponse> {
  return requestJson(`/v1/words/${id}`, { signal })
}

export function listExamples(signal?: AbortSignal): Promise<ExampleResponse[]> {
  return requestJson('/v1/examples', { signal })
}
