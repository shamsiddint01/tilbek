import { normalizeValue } from '../../../src/core/database/normalize-value'
import { demoWordDetails } from '../../../src/database/demo-word-details-data'
import { isTranslation, reviewChoices } from '../../../src/features/learning/review-choices'
import { nextInterval } from '../../../src/features/learning/review-intervals'
import { getAuthSession } from './auth-session'
import { addDemoReview, addDemoRound, demoActivity } from './demo-activity'
import type { LearnerSettings, RoundActivity } from './progress'
import type {
  WordDetailsResponse,
  WordRelation,
  WordSearchPage,
} from './dictionary'

const vocabularyLevels = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'] as const
const gameScoresStorageKey = 'blackpearl.demo-game-scores'
const dictionaryIdByLevel = {
  a1: 1,
  a2: 2,
  b1: 3,
  b2: 4,
  c1: 5,
  c2: 6,
}

interface DemoDictionary {
  id: number
  title: string
  description: string | null
  sourceLanguageId: number
  targetLanguageId: number
  wordCount: number
  isActive: boolean
}

interface DemoWord {
  id: number
  dictionaryId: number
  partOfSpeechId: number
  value: string
  normalizedValue: string
}

interface DemoMeaning {
  id: number
  wordId: number
  shortValue: string | null
  value: string
  notes: string | null
  cefrLevel: string | null
  position: number
}

interface DemoTranslation {
  id: number
  wordId: number
  meaningId: number
  value: string
  notes: string | null
  position: number
}

interface DemoPronunciation {
  id: number
  wordId: number
  categoryId: number
  value: string
  audio: string | null
}

const userPermissions = [
  'dictionary:get-all',
  'word:get-all',
  'word:get-by-id',
  'meaning:get-all',
  'translation:get-all',
  'example:get-all',
  'pronunciation:get-all',
  'learning-progress:get-all',
  'learning-progress:create',
  'learning-progress:update',
  'word-list-category:get-all',
  'word-list-category:create',
  'word-list-category:update',
  'word-list-category:delete',
  'word-list:get-all',
  'word-list:create',
  'word-list:update',
  'word-list:delete',
  'word-list-item:get-all',
  'word-list-item:create',
  'word-list-item:update',
  'word-list-item:delete',
  'collocation:get-all',
  'meaning-phrase:get-all',
  'meaning-domain:get-all',
  'meaning-property:get-all',
  'meaning-relation:get-all',
]

const administratorPermissions = [
  ...userPermissions,
  'user:create',
  'user:get-all',
  'user:get-by-id',
  'user:update',
  'user:delete',
  'user:assign-role',
  'user:remove-role',
  'user:assign-permission',
  'user:remove-permission',
  'role:create',
  'role:get-all',
  'role:get-by-id',
  'role:update',
  'role:delete',
  'role:assign-permission',
  'role:remove-permission',
  'permission:create',
  'permission:get-all',
  'permission:get-by-id',
  'permission:update',
  'permission:delete',
]

/** Demo passwords changed on the profile page; the rest are `123`. */
const demoPasswords = new Map<string, string>()

const demoUsers = [
  {
    id: 1,
    firstName: 'Demo',
    lastName: 'User',
    username: 'user',
    profileImage: null,
    gender: 'male',
    birthDate: '2000-01-01',
    phoneNumber: '+998900000001',
  },
  {
    id: 2,
    firstName: 'Demo',
    lastName: 'Admin',
    username: 'admin',
    profileImage: null,
    gender: 'male',
    birthDate: '1995-01-01',
    phoneNumber: '+998900000002',
  },
]

const starterVocabulary = [
  {
    word: 'apple',
    partOfSpeech: 'noun',
    translation: 'olma',
    meaning: 'meva',
    level: 'a1',
    example: 'I eat an apple every day.',
    pronunciation: '/ˈæp.əl/',
  },
  {
    word: 'book',
    partOfSpeech: 'noun',
    translation: 'kitob',
    meaning: 'kitob',
    level: 'a1',
    example: 'This book is very interesting.',
    pronunciation: '/bʊk/',
  },
  {
    word: 'bright',
    partOfSpeech: 'adjective',
    translation: 'yorqin',
    meaning: 'yorqin; aqlli',
    level: 'a2',
    example: 'She has a bright smile.',
    pronunciation: '/braɪt/',
  },
  {
    word: 'friend',
    partOfSpeech: 'noun',
    translation: 'do‘st',
    meaning: 'do‘st',
    level: 'a1',
    example: 'My friend lives nearby.',
    pronunciation: '/frend/',
  },
  {
    word: 'learn',
    partOfSpeech: 'verb',
    translation: 'o‘rganmoq',
    meaning: 'o‘rganmoq',
    level: 'a1',
    example: 'We learn English together.',
    pronunciation: '/lɜːn/',
  },
  {
    word: 'morning',
    partOfSpeech: 'noun',
    translation: 'ertalab',
    meaning: 'ertalab',
    level: 'a1',
    example: 'Good morning, everyone!',
    pronunciation: '/ˈmɔː.nɪŋ/',
  },
  {
    word: 'peaceful',
    partOfSpeech: 'adjective',
    translation: 'tinch',
    meaning: 'tinch; osoyishta',
    level: 'a2',
    example: 'The village is peaceful.',
    pronunciation: '/ˈpiːs.fəl/',
  },
  {
    word: 'travel',
    partOfSpeech: 'verb',
    translation: 'sayohat qilmoq',
    meaning: 'sayohat qilmoq',
    level: 'a2',
    example: 'They travel by train.',
    pronunciation: '/ˈtræv.əl/',
  },
] as const

const words: DemoWord[] = starterVocabulary.map((item, index) => ({
  id: index + 1,
  dictionaryId: dictionaryIdByLevel[item.level],
  partOfSpeechId:
    item.partOfSpeech === 'noun'
      ? 1
      : item.partOfSpeech === 'verb'
        ? 2
        : 3,
  value: item.word,
  normalizedValue: item.word,
}))

const dictionaries: DemoDictionary[] = vocabularyLevels.map((level) => ({
  id: dictionaryIdByLevel[level],
  title: `English — Uzbek ${level.toUpperCase()}`,
  description:
    'Temporary CEFR vocabulary; levels are approximate and machine translations are unverified.',
  sourceLanguageId: 1,
  targetLanguageId: 2,
  wordCount: starterVocabulary.filter(
    (item) => dictionaryIdByLevel[item.level] === dictionaryIdByLevel[level],
  ).length,
  isActive: true,
}))

const meanings: DemoMeaning[] = starterVocabulary.map((item, index) => ({
  id: index + 1,
  wordId: index + 1,
  shortValue: item.meaning.split(';')[0],
  value: `${item.word} — ${item.meaning}`,
  notes: null,
  cefrLevel: item.level,
  position: 1,
}))

const translations: DemoTranslation[] = starterVocabulary.map((item, index) => ({
  id: index + 1,
  wordId: index + 1,
  meaningId: index + 1,
  value: item.translation,
  notes: null,
  position: 1,
}))

const examples: {
  id: number
  meaningId: number
  value: string
  usage: string
}[] = starterVocabulary.map((item, index) => ({
  id: index + 1,
  meaningId: index + 1,
  value: item.example,
  usage: 'Everyday English',
}))

const pronunciations: DemoPronunciation[] = starterVocabulary.map((item, index) => ({
  id: index + 1,
  wordId: index + 1,
  categoryId: 1,
  value: item.pronunciation,
  audio: null,
}))

const partOfSpeechTitles = [
  'noun',
  'verb',
  'adjective',
  'unknown',
  'adverb',
  'pronoun',
  'determiner',
  'preposition',
  'conjunction',
  'interjection',
  'number',
]

let demoVocabularyLoaded: Promise<void> | undefined

function ensureDemoVocabularyLoaded(): Promise<void> {
  demoVocabularyLoaded ??= (async () => {
    const [{ additionalVocabulary }, { wordContent }] = await Promise.all([
      import('../../../src/database/demo-vocabulary-data'),
      import('../../../src/database/word-content-data'),
    ])
    const contentByWord = new Map(
      wordContent.map((item) => [`${item.level}:${normalizeValue(item.word)}`, item]),
    )
    let translationId = translations.length
    for (const [index, item] of additionalVocabulary.entries()) {
      const id = starterVocabulary.length + index + 1
      const content = contentByWord.get(`${item.level}:${normalizeValue(item.word)}`)
      words.push({
        id,
        dictionaryId: dictionaryIdByLevel[item.level],
        partOfSpeechId:
          partOfSpeechTitles.indexOf(content?.partOfSpeech ?? 'unknown') + 1,
        value: content?.word ?? item.word,
        normalizedValue: normalizeValue(item.word),
      })
      meanings.push({
        id,
        wordId: id,
        shortValue: null,
        value: content?.definition ?? item.translation,
        notes: null,
        cefrLevel: item.level,
        position: 1,
      })
      for (const [position, value] of (
        content?.translations ?? [item.translation]
      ).entries()) {
        translations.push({
          id: ++translationId,
          wordId: id,
          meaningId: id,
          value,
          notes: null,
          position: position + 1,
        })
      }
      if (content) {
        examples.push({
          id,
          meaningId: id,
          value: content.example,
          usage: 'Everyday English',
        })
      }
      pronunciations.push({
        id,
        wordId: id,
        categoryId: 1,
        value: item.pronunciation,
        audio: null,
      })
    }

    for (const dictionary of dictionaries) {
      dictionary.wordCount = words.filter(
        (word) => word.dictionaryId === dictionary.id,
      ).length
    }
  })()

  return demoVocabularyLoaded
}


/** The API names the word in each row. */
function withWord<T extends { wordId: number }>(rows: T[]) {
  return rows.map((row) => ({
    ...row,
    word: words.find((word) => word.id === row.wordId)?.value ?? '',
  }))
}

function searchDemoWords(params: URLSearchParams): WordSearchPage {
  const term = normalizeValue(params.get('search') ?? '')
  const dictionaryId = params.get('dictionaryId')
  const page = Number(params.get('page') ?? 1)
  const pageSize = Number(params.get('pageSize') ?? 20)
  const cefrLevel = params.get('cefrLevel')
  const progressFilter = params.get('progress')
  const levelOf = (word: DemoWord) =>
    meanings.find((item) => item.wordId === word.id)?.cefrLevel ?? null
  const startsInside = (value: string) =>
    value.startsWith(term) || value.includes(` ${term}`)
  const hasProgress = (word: DemoWord) => {
    const status = progress.find(
      (item) => item.wordId === word.id && item.userId === activeUserId(),
    )?.status
    return progressFilter === 'none' ? !status : status === 'learning' || status === 'mastered'
  }
  const order = params.has('random') ? new Map(words.map((word) => [word.id, Math.random()])) : null
  const rank = (value: string) =>
    value === term ? 0 : value.startsWith(term) ? 1 : 2
  const matches = words
    .filter(
      (word) =>
        (startsInside(word.normalizedValue) ||
          translations.some(
            (item) =>
              item.wordId === word.id &&
              startsInside(normalizeValue(item.value)),
          )) &&
        (!dictionaryId || String(word.dictionaryId) === dictionaryId) &&
        (!cefrLevel || levelOf(word) === cefrLevel) &&
        (!progressFilter || hasProgress(word)),
    )
    .sort(
      (left, right) =>
        (order ? order.get(left.id)! - order.get(right.id)! : 0) ||
        rank(left.normalizedValue) - rank(right.normalizedValue) ||
        left.normalizedValue.localeCompare(right.normalizedValue),
    )
  return {
    items: matches.slice((page - 1) * pageSize, page * pageSize).map((word) => ({
      id: word.id,
      dictionaryId: word.dictionaryId,
      value: word.value,
      definition: meanings.find((item) => item.wordId === word.id)?.value ?? null,
      cefrLevel: levelOf(word),
      translations: translations.filter((item) => item.wordId === word.id),
      pronunciation:
        pronunciations.find((item) => item.wordId === word.id)?.value ?? null,
    })),
    total: matches.length,
    page,
    pageSize,
  }
}

function demoRelations(word: DemoWord): WordRelation[] {
  const link = (
    direction: WordRelation['direction'],
    relationType: string,
    value: string,
  ): WordRelation[] => {
    const other = words.find(
      (item) =>
        item.value === value && item.dictionaryId === word.dictionaryId,
    )
    return other
      ? [
          {
            direction,
            relationType,
            meaningId: other.id,
            wordId: other.id,
            word: value,
          },
        ]
      : []
  }
  const saved = demoWordDetails[word.value]?.relation
  return [
    ...(saved ? link('outgoing', saved[0], saved[1]) : []),
    ...Object.entries(demoWordDetails).flatMap(([value, { relation }]) =>
      relation?.[1] === word.value
        ? link('incoming', relation[0], value)
        : [],
    ),
  ]
}

function getDemoWordDetails(word: DemoWord): WordDetailsResponse {
  const details = demoWordDetails[word.value]
  const noted = (values: readonly string[]) =>
    values.map((value, index) => ({ id: index + 1, value, notes: null }))
  return {
    id: word.id,
    value: word.value,
    normalizedValue: word.normalizedValue,
    dictionary: {
      id: word.dictionaryId,
      title:
        dictionaries.find((item) => item.id === word.dictionaryId)?.title ?? '',
      sourceLanguage: { shortCode: 'en', isRtl: false },
      targetLanguage: { shortCode: 'uz', isRtl: false },
    },
    partOfSpeech: {
      id: word.partOfSpeechId,
      title: partOfSpeechTitles[word.partOfSpeechId - 1],
      shortTitle: null,
    },
    pronunciations: pronunciations
      .filter((item) => item.wordId === word.id)
      .map(({ audio, id, value }) => ({ id, value, audio, category: { title: 'IPA' } })),
    meanings: meanings
      .filter((item) => item.wordId === word.id)
      .map((meaning) => ({
        id: meaning.id,
        shortValue: meaning.shortValue,
        value: meaning.value,
        notes: meaning.notes,
        cefrLevel: meaning.cefrLevel,
        position: meaning.position,
        translations: translations.filter(
          (item) => item.meaningId === meaning.id,
        ),
        examples: examples.filter((item) => item.meaningId === meaning.id),
        collocations: noted(details?.collocations ?? []),
        phrases: details?.phrase
          ? [{ id: 1, value: details.phrase[0], notes: details.phrase[1] }]
          : [],
        domains: details
          ? [
              {
                id: 1,
                title: details.domain[0],
                parent: details.domain[1]
                  ? { title: details.domain[1] }
                  : null,
              },
            ]
          : [],
        properties: details
          ? [{ id: 1, category: { title: details.property[0] }, value: details.property[1] }]
          : [],
        relations: demoRelations(word),
      })),
  }
}

interface DemoProgress {
  userId: number
  wordId: number
  status: 'new' | 'learning' | 'mastered'
  reviewStep: number
  nextReviewAt: string | null
}

function isDue(item: DemoProgress): boolean {
  return item.nextReviewAt
    ? new Date(item.nextReviewAt) <= new Date()
    : item.status !== 'mastered'
}

const demoTranslations = (word: (typeof words)[number]) =>
  getDemoWordDetails(word).meanings.flatMap((meaning) =>
    meaning.translations.map((entry) => entry.value))

function listDemoReviews() {
  const mine = progress.filter((item) => item.userId === activeUserId())
  const due = mine
    .filter(isDue)
    .sort((a, b) =>
      (a.nextReviewAt ?? '9').localeCompare(b.nextReviewAt ?? '9') || a.wordId - b.wordId)
  const planned = mine
    .filter((item) => item.nextReviewAt && !isDue(item))
    .map((item) => item.nextReviewAt ?? '')
    .sort()
  return {
    dueCount: due.length,
    nextReviewAt: planned[0] ?? null,
    items: due.slice(0, 20).flatMap((item) => {
      const word = words.find((entry) => entry.id === item.wordId)
      if (!word) return []
      const details = getDemoWordDetails(word)
      return [{
        wordId: word.id,
        daysIfCorrect: nextInterval(item.reviewStep, true).days,
        word: word.value,
        sourceLanguage: 'en',
        targetLanguage: 'uz',
        partOfSpeech: details.partOfSpeech.title,
        pronunciation: details.pronunciations[0]?.value ?? null,
        audio: null,
        choices: reviewChoices(
          demoTranslations(word),
          words.filter((other) => other.id !== word.id).map(demoTranslations),
        ),
        meanings: details.meanings.map((meaning) => ({
          id: meaning.id,
          definition: meaning.value,
          translations: meaning.translations.map((entry) => entry.value),
          example: meaning.examples[0]?.value ?? null,
        })),
      }]
    }),
  }
}

function answerDemoReview(item: DemoProgress, isCorrect: boolean) {
  if (!isDue(item)) return
  addDemoReview(item.userId, {
    wordId: item.wordId,
    reviewStep: item.reviewStep,
    isCorrect,
  })
  const { days, reviewStep } = nextInterval(item.reviewStep, isCorrect)
  item.reviewStep = reviewStep
  item.status = isCorrect ? 'mastered' : 'learning'
  const next = new Date()
  next.setHours(0, 0, 0, 0)
  next.setDate(next.getDate() + days)
  item.nextReviewAt = next.toISOString()
}

interface DemoCategory {
  id: number
  userId: number
  dictionaryId: number
  parentId: number | null
  title: string
  description: string | null
  listCount: number
  wordCount: number
  position: number
}

interface DemoList {
  id: number
  categoryId: number
  title: string
  description: string | null
  wordCount: number
  position: number
  category?: DemoCategory
}

interface DemoListItem {
  wordListId: number
  wordId: number
  position: number
}

interface DemoGameScore {
  id: number
  userId: number
  username: string
  completedJumps: number
  score: number
  createdAt: string
}

const demoStatuses: Pick<DemoProgress, 'userId' | 'wordId' | 'status'>[] = [
  { userId: 1, wordId: 1, status: 'mastered' },
  { userId: 1, wordId: 2, status: 'learning' },
  { userId: 1, wordId: 3, status: 'mastered' },
  { userId: 1, wordId: 4, status: 'new' },
  { userId: 1, wordId: 5, status: 'learning' },
  { userId: 1, wordId: 6, status: 'mastered' },
  { userId: 2, wordId: 1, status: 'mastered' },
  { userId: 2, wordId: 2, status: 'learning' },
]

let progress: DemoProgress[] = demoStatuses.map((item) => ({
  ...item,
  reviewStep: 0,
  nextReviewAt: null,
}))

const learnerSettings = new Map<number, LearnerSettings>()

let gameScores: DemoGameScore[] | null = null
let nextGameScoreId = 1

let categories: DemoCategory[] = demoUsers.map((_, index) => ({
  id: index + 1,
  userId: index + 1,
  dictionaryId: 1,
  parentId: null,
  title: 'Everyday English',
  description: 'Useful words for daily conversations',
  listCount: 2,
  wordCount: 6,
  position: 1,
}))

let lists: DemoList[] = demoUsers.flatMap((_, index) => {
  const categoryId = index + 1
  const firstListId = (index + 1) * 10
  return [
    {
      id: firstListId,
      categoryId,
      title: 'Daily essentials',
      description: 'Words to use every day',
      wordCount: 3,
      position: 1,
    },
    {
      id: firstListId + 1,
      categoryId,
      title: 'At the café',
      description: 'A starter list for everyday conversations',
      wordCount: 3,
      position: 2,
    },
  ]
})

let listItems: DemoListItem[] = lists.flatMap((list) => {
  const offset = list.id < 20 ? 0 : 3
  return [1, 2, 3].map((wordId, index) => ({
    wordListId: list.id,
    wordId: wordId + offset,
    position: index + 1,
  }))
})

function response(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {}
}

function isDemoGameScore(value: unknown): value is DemoGameScore {
  const score = record(value)
  return (
    Number.isInteger(score.id) &&
    Number.isInteger(score.userId) &&
    Number.isInteger(score.completedJumps) &&
    Number.isInteger(score.score) &&
    typeof score.username === 'string' &&
    typeof score.createdAt === 'string' &&
    !Number.isNaN(Date.parse(score.createdAt))
  )
}

function loadDemoGameScores(): DemoGameScore[] {
  if (gameScores !== null) return gameScores
  if (typeof window === 'undefined') {
    throw new Error('Demo game scores require browser storage.')
  }

  const stored = window.localStorage.getItem(gameScoresStorageKey)
  if (!stored) {
    gameScores = []
    return gameScores
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(stored) as unknown
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('Stored demo game leaderboard data is invalid.', {
        cause: error,
      })
    }
    throw error
  }

  if (
    !Array.isArray(parsed) ||
    !parsed.every(isDemoGameScore)
  ) {
    throw new Error('Stored demo game leaderboard data is invalid.')
  }

  gameScores = parsed
  nextGameScoreId =
    Math.max(0, ...gameScores.map((entry) => entry.id)) + 1
  return gameScores
}

function sortDemoGameScores(
  scores: readonly DemoGameScore[],
): DemoGameScore[] {
  return [...scores].sort(
    (left, right) =>
      right.completedJumps - left.completedJumps ||
      right.score - left.score ||
      left.createdAt.localeCompare(right.createdAt),
  )
}

function activeUserId(): number {
  return getAuthSession()?.username === 'admin' ? 2 : 1
}

function categoryForUser(userId: number): DemoCategory[] {
  return categories.filter((category) => category.userId === userId)
}

function listsForUser(userId: number): DemoList[] {
  const categoryIds = new Set(categoryForUser(userId).map((category) => category.id))
  return lists
    .filter((list) => categoryIds.has(list.categoryId))
    .map((list) => ({
      ...list,
      category: categories.find((category) => category.id === list.categoryId),
    }))
}

function listIdForPath(path: string): number | undefined {
  const match = path.match(/^v1\/word-lists\/(\d+)(?:\/items(?:\/\d+)?)?$/)
  return match ? Number(match[1]) : undefined
}

function userIdForPath(path: string): number | undefined {
  const match = path.match(/^v1\/users\/(?:get-roles|get-permissions|delete)\/(\d+)$/)
  return match ? Number(match[1]) : undefined
}

export async function handleDemoRequest(
  pathWithQuery: string,
  method: string,
  body: unknown,
): Promise<Response> {
  const [path, query = ''] = pathWithQuery.replace(/^\/+/, '').split('?')
  const params = new URLSearchParams(query)
  const payload = record(body)
  const session = getAuthSession()

  if (path === 'v1/users/sign-in' && method === 'POST') {
    const login = typeof payload.login === 'string' ? payload.login.trim() : ''
    const password = payload.password
    const user = demoUsers.find((item) => item.username === login)
    if (!user || password !== (demoPasswords.get(login) ?? '123')) {
      return response({ message: 'Wrong login or password.' }, 401)
    }
    return response({
      accessToken: `demo-token-${user.username}`,
      permissions:
        user.username === 'admin'
          ? administratorPermissions
          : userPermissions,
      username: user.username,
      isDemo: true,
    })
  }

  if (!session?.isDemo) {
    return response({ message: 'Sign in to use the demo.' }, 401)
  }

  if (path === 'v1/profile' || path === 'v1/profile/password') {
    const user = demoUsers.find((item) => item.username === session.username)
    if (!user) return response({ message: 'User not found.' }, 404)
    if (path === 'v1/profile/password') {
      if (payload.currentPassword !== (demoPasswords.get(user.username) ?? '123')) {
        return response({ message: 'The current password is wrong.' }, 403)
      }
      demoPasswords.set(user.username, String(payload.newPassword))
      return response({ accessToken: session.accessToken })
    }
    if (method === 'PATCH') {
      for (const key of ['firstName', 'lastName', 'gender', 'birthDate', 'phoneNumber'] as const) {
        if (typeof payload[key] === 'string') user[key] = payload[key]
      }
    }
    return response({ ...user, createdAt: '2026-12-01T09:00:00.000Z', minPasswordLength: 8 })
  }

  await ensureDemoVocabularyLoaded()

  if (method === 'GET') {
    if (path === 'v1/game/leaderboard') {
      return response(
        sortDemoGameScores(loadDemoGameScores())
          .slice(0, 10)
          .map((entry) => ({
            id: entry.id,
            username: entry.username,
            completedJumps: entry.completedJumps,
            score: entry.score,
            createdAt: entry.createdAt,
          })),
      )
    }
    if (path === 'v1/dictionaries') return response(dictionaries)
    if (path === 'v1/words') return response(words)
    if (path === 'v1/words/search') return response(searchDemoWords(params))
    const detailsMatch = path.match(/^v1\/words\/(\d+)\/details$/)
    if (detailsMatch) {
      const word = words.find((item) => item.id === Number(detailsMatch[1]))
      return word
        ? response(getDemoWordDetails(word))
        : response({ message: 'Word not found.' }, 404)
    }
    if (path === 'v1/meanings') return response(meanings)
    if (path === 'v1/translations') return response(translations)
    if (path === 'v1/examples') return response(examples)
    if (path === 'v1/examples/practice') {
      const ofLevel = meanings
        .filter((item) => item.cefrLevel === params.get('cefrLevel'))
        .map((meaning) => ({ meaning, order: Math.random() }))
        .sort((left, right) => left.order - right.order)
      return response(
        ofLevel.slice(0, Number(params.get('count') ?? 5)).flatMap(({ meaning }) => {
          const example = examples.find((item) => item.meaningId === meaning.id)
          const word = words.find((item) => item.id === meaning.wordId)
          if (!example || !word) return []
          return [{
            exampleId: example.id,
            sentence: example.value,
            wordId: word.id,
            word: word.value,
            translation: translations.find((item) => item.wordId === word.id)?.value ?? null,
          }]
        }),
      )
    }
    if (path === 'v1/pronunciations') return response(pronunciations)
    if (path === 'v1/learning/progress') {
      return response(
        withWord(progress.filter((item) => item.userId === activeUserId())),
      )
    }
    if (path === 'v1/learning/settings') {
      return response(learnerSettings.get(activeUserId()) ?? { dailyGoal: null, level: null })
    }
    if (path === 'v1/learning/activity') {
      const userId = activeUserId()
      const tracked = progress.filter((item) => item.userId === userId)
      return response(
        demoActivity(userId, new Set(tracked.map((item) => item.wordId)), (id) => {
          const word = words.find((entry) => entry.id === id)
          const details = word && getDemoWordDetails(word)
          return {
            word: word?.value ?? `#${id}`,
            translation: details?.meanings[0]?.translations[0]?.value ?? null,
          }
        }),
      )
    }
    if (path === 'v1/learning/reviews') return response(listDemoReviews())
    if (path === 'v1/word-list-categories') {
      return response(categoryForUser(activeUserId()))
    }
    if (path === 'v1/word-lists') {
      const userLists = listsForUser(activeUserId())
      const categoryId = Number(params.get('categoryId'))
      return response(
        params.has('categoryId')
          ? userLists.filter((item) => item.categoryId === categoryId)
          : userLists,
      )
    }
    const listId = listIdForPath(path)
    if (listId !== undefined && path.endsWith('/items')) {
      return response(withWord(listItems.filter((item) => item.wordListId === listId)))
    }
    if (path === 'v1/users/get-all') {
      return session.permissions.includes('user:get-all')
        ? response(demoUsers)
        : response({ message: 'Forbidden.' }, 403)
    }
    const userId = userIdForPath(path)
    if (userId !== undefined && path.startsWith('v1/users/get-roles/')) {
      const user = demoUsers.find((item) => item.id === userId)
      if (!user) return response({ message: 'User not found.' }, 404)
      const role = user.username === 'admin'
        ? { id: 1, title: 'Administrator', description: 'Demo administrator' }
        : { id: 2, title: 'Learner', description: 'Demo learner' }
      return response([{ userId, roleId: role.id, role }])
    }
    if (userId !== undefined && path.startsWith('v1/users/get-permissions/')) {
      return response([])
    }
  }

  if (path === 'v1/game/leaderboard' && method === 'POST') {
    const completedJumps = Number(payload.completedJumps)
    if (
      !Number.isInteger(completedJumps) ||
      completedJumps < 1 ||
      completedJumps > 120
    ) {
      return response({ message: 'Invalid completed jump count.' }, 400)
    }
    const userId = activeUserId()
    const user = demoUsers.find((item) => item.id === userId)
    if (!user) return response({ message: 'User not found.' }, 404)
    const entry: DemoGameScore = {
      id: nextGameScoreId++,
      userId,
      username: user.username,
      completedJumps,
      score: completedJumps * 100,
      createdAt: new Date().toISOString(),
    }
    const updatedScores = sortDemoGameScores([
      ...loadDemoGameScores(),
      entry,
    ]).slice(0, 100)
    window.localStorage.setItem(
      gameScoresStorageKey,
      JSON.stringify(updatedScores),
    )
    gameScores = updatedScores
    return response(
      {
        id: entry.id,
        username: entry.username,
        completedJumps: entry.completedJumps,
        score: entry.score,
        createdAt: entry.createdAt,
      },
      201,
    )
  }

  if (path === 'v1/learning/rounds' && method === 'POST') {
    return response(addDemoRound(activeUserId(), payload.activity as RoundActivity), 201)
  }

  if (path === 'v1/learning/settings' && method === 'PATCH') {
    const settings = {
      dailyGoal: null,
      level: null,
      ...learnerSettings.get(activeUserId()),
      ...(payload as Partial<LearnerSettings>),
    }
    learnerSettings.set(activeUserId(), settings)
    return response(settings)
  }

  if (path === 'v1/learning/progress' && method === 'POST') {
    const wordId = Number(payload.wordId)
    if (!words.some((word) => word.id === wordId)) {
      return response({ message: 'Word not found.' }, 404)
    }
    const saved = progress.find(
      (entry) => entry.userId === activeUserId() && entry.wordId === wordId,
    )
    if (saved) return response(saved, 201)
    const item: DemoProgress = {
      userId: activeUserId(),
      wordId,
      status: 'new',
      reviewStep: 0,
      nextReviewAt: null,
    }
    progress = [...progress, item]
    return response(item, 201)
  }

  if (path === 'v1/learning/reviews' && method === 'POST') {
    const item = progress.find(
      (entry) =>
        entry.userId === activeUserId() && entry.wordId === payload.wordId,
    )
    const word = words.find((entry) => entry.id === payload.wordId)
    if (!item || !word) return response({ message: 'Progress not found.' }, 404)
    const isCorrect = isTranslation(String(payload.answer), demoTranslations(word))
    answerDemoReview(item, isCorrect)
    return response({ ...item, isCorrect }, 201)
  }

  const progressMatch = path.match(/^v1\/learning\/progress\/(\d+)$/)
  if (progressMatch && method === 'DELETE') {
    const wordId = Number(progressMatch[1])
    const userId = activeUserId()
    progress = progress.filter(
      (item) => item.userId !== userId || item.wordId !== wordId,
    )
    return response(null)
  }

  if (path === 'v1/word-list-categories' && method === 'POST') {
    const userId = activeUserId()
    const category: DemoCategory = {
      id: Math.max(0, ...categories.map((item) => item.id)) + 1,
      userId,
      dictionaryId: Number(payload.dictionaryId),
      parentId: typeof payload.parentId === 'number' ? payload.parentId : null,
      title: String(payload.title ?? ''),
      description: typeof payload.description === 'string' ? payload.description : null,
      listCount: 0,
      wordCount: 0,
      position: Number(payload.position ?? 1),
    }
    categories = [...categories, category]
    return response(category, 201)
  }

  if (path === 'v1/word-lists' && method === 'POST') {
    const list: DemoList = {
      id: Math.max(0, ...lists.map((item) => item.id)) + 1,
      categoryId: Number(payload.categoryId),
      title: String(payload.title ?? ''),
      description: typeof payload.description === 'string' ? payload.description : null,
      wordCount: 0,
      position: Number(payload.position ?? 1),
    }
    lists = [...lists, list]
    categories = categories.map((item) =>
      item.id === list.categoryId ? { ...item, listCount: item.listCount + 1 } : item,
    )
    return response({
      ...list,
      category: categories.find((item) => item.id === list.categoryId),
    }, 201)
  }

  const listId = listIdForPath(path)
  if (listId !== undefined && path.endsWith('/items')) {
    if (method === 'POST') {
      const wordId = Number(payload.wordId)
      if (!words.some((word) => word.id === wordId)) {
        return response({ message: 'Word not found.' }, 404)
      }
      const existing = listItems.find(
        (item) => item.wordListId === listId && item.wordId === wordId,
      )
      if (existing) return response({ message: 'Word is already in this list.' }, 409)
      const item = {
        wordListId: listId,
        wordId,
        position: Number(payload.position ?? 1),
      }
      listItems = [...listItems, item]
      lists = lists.map((list) =>
        list.id === listId ? { ...list, wordCount: list.wordCount + 1 } : list,
      )
      return response(item, 201)
    }
    if (method === 'DELETE') {
      const wordId = Number(path.match(/\/items\/(\d+)$/)?.[1])
      listItems = listItems.filter(
        (item) => item.wordListId !== listId || item.wordId !== wordId,
      )
      lists = lists.map((list) =>
        list.id === listId
          ? { ...list, wordCount: Math.max(0, list.wordCount - 1) }
          : list,
      )
      return response(null)
    }
  }

  if (path.startsWith('v1/users/') && method === 'DELETE') {
    const userId = userIdForPath(path)
    if (userId === undefined) return response({ message: 'User not found.' }, 404)
    const user = demoUsers.find((item) => item.id === userId)
    if (!user) return response({ message: 'User not found.' }, 404)
    if (user.username === 'admin') {
      return response({ message: 'The demo admin cannot be deleted.' }, 400)
    }
    demoUsers.splice(demoUsers.indexOf(user), 1)
    return response(null)
  }

  if (path === 'v1/users/create' && method === 'POST') {
    const username = String(payload.username ?? '').trim()
    if (demoUsers.some((user) => user.username === username)) {
      return response({ message: 'User with given username already exists.' }, 409)
    }
    const user = {
      id: Math.max(0, ...demoUsers.map((item) => item.id)) + 1,
      firstName: String(payload.firstName ?? ''),
      lastName: String(payload.lastName ?? ''),
      username,
      profileImage: null,
      gender: payload.gender === 'female' ? 'female' : 'male',
      birthDate: String(payload.birthDate ?? ''),
      phoneNumber: String(payload.phoneNumber ?? ''),
    }
    demoUsers.push(user)
    return response(user, 201)
  }

  return response({ message: `Demo API route is not implemented: ${method} ${path}` }, 404)
}
