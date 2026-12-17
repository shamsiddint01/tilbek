import { getAuthSession } from './auth-session'

const userPermissions = [
  'dictionary:get-all',
  'word:get-all',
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

const dictionaries = [
  {
    id: 1,
    title: 'English — Uzbek',
    description: 'Demo vocabulary for English learners',
    sourceLanguageId: 1,
    targetLanguageId: 2,
    wordCount: 8,
    isActive: true,
  },
]

const words = [
  ['apple', 'noun'],
  ['book', 'noun'],
  ['bright', 'adjective'],
  ['friend', 'noun'],
  ['learn', 'verb'],
  ['morning', 'noun'],
  ['peaceful', 'adjective'],
  ['travel', 'verb'],
].map(([value, partOfSpeech], index) => ({
  id: index + 1,
  dictionaryId: 1,
  partOfSpeechId: partOfSpeech === 'noun' ? 1 : partOfSpeech === 'verb' ? 2 : 3,
  value,
  normalizedValue: value,
}))

const meanings = [
  ['meva', 'a1'],
  ['kitob', 'a1'],
  ['yorqin; aqlli', 'a2'],
  ['do‘st', 'a1'],
  ['o‘rganmoq', 'a1'],
  ['ertalab', 'a1'],
  ['tinch; osoyishta', 'a2'],
  ['sayohat qilmoq', 'a2'],
].map(([value, cefrLevel], index) => ({
  id: index + 1,
  wordId: index + 1,
  shortValue: value.split(';')[0],
  value: `${words[index].value} — ${value}`,
  notes: null,
  cefrLevel,
  position: 1,
}))

const translations = [
  'olma',
  'kitob',
  'yorqin',
  'do‘st',
  'o‘rganmoq',
  'ertalab',
  'tinch',
  'sayohat qilmoq',
].map((value, index) => ({
  id: index + 1,
  wordId: index + 1,
  meaningId: index + 1,
  value,
  notes: null,
  position: 1,
}))

const examples = [
  'I eat an apple every day.',
  'This book is very interesting.',
  'She has a bright smile.',
  'My friend lives nearby.',
  'We learn English together.',
  'Good morning, everyone!',
  'The village is peaceful.',
  'They travel by train.',
].map((value, index) => ({
  id: index + 1,
  meaningId: index + 1,
  value,
  usage: 'Everyday English',
}))

const pronunciations = [
  '/ˈæp.əl/',
  '/bʊk/',
  '/braɪt/',
  '/frend/',
  '/lɜːn/',
  '/ˈmɔː.nɪŋ/',
  '/ˈpiːs.fəl/',
  '/ˈtræv.əl/',
].map((value, index) => ({
  id: index + 1,
  wordId: index + 1,
  categoryId: 1,
  value,
  audio: null,
}))

interface DemoProgress {
  userId: number
  wordId: number
  status: 'new' | 'learning' | 'mastered'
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

let progress: DemoProgress[] = [
  { userId: 1, wordId: 1, status: 'mastered' },
  { userId: 1, wordId: 2, status: 'learning' },
  { userId: 1, wordId: 3, status: 'mastered' },
  { userId: 1, wordId: 4, status: 'new' },
  { userId: 1, wordId: 5, status: 'learning' },
  { userId: 1, wordId: 6, status: 'mastered' },
  { userId: 2, wordId: 1, status: 'mastered' },
  { userId: 2, wordId: 2, status: 'learning' },
]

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

function activeUserId(): number {
  return getAuthSession()?.username === 'admin' ? 2 : 1
}

function isLearningStatus(value: unknown): value is DemoProgress['status'] {
  return value === 'new' || value === 'learning' || value === 'mastered'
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

export function handleDemoRequest(
  pathWithQuery: string,
  method: string,
  body: unknown,
): Response {
  const [path, query = ''] = pathWithQuery.replace(/^\/+/, '').split('?')
  const params = new URLSearchParams(query)
  const payload = record(body)
  const session = getAuthSession()

  if (path === 'v1/users/sign-in' && method === 'POST') {
    const login = typeof payload.login === 'string' ? payload.login.trim() : ''
    const password = payload.password
    const user = demoUsers.find((item) => item.username === login)
    if (!user || password !== '123') {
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

  if (method === 'GET') {
    if (path === 'v1/dictionaries') return response(dictionaries)
    if (path === 'v1/words') return response(words)
    if (path === 'v1/meanings') return response(meanings)
    if (path === 'v1/translations') return response(translations)
    if (path === 'v1/examples') return response(examples)
    if (path === 'v1/pronunciations') return response(pronunciations)
    if (path === 'v1/learning/progress') {
      return response(progress.filter((item) => item.userId === activeUserId()))
    }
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
      return response(listItems.filter((item) => item.wordListId === listId))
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

  if (path === 'v1/learning/progress' && method === 'POST') {
    const wordId = Number(payload.wordId)
    const status = payload.status
    if (!words.some((word) => word.id === wordId)) {
      return response({ message: 'Word not found.' }, 404)
    }
    if (!isLearningStatus(status)) {
      return response({ message: 'Invalid learning status.' }, 400)
    }
    const item = { userId: activeUserId(), wordId, status }
    progress = [
      ...progress.filter(
        (entry) => entry.userId !== item.userId || entry.wordId !== wordId,
      ),
      item,
    ]
    return response(item, 201)
  }

  const progressMatch = path.match(/^v1\/learning\/progress\/(\d+)$/)
  if (progressMatch && (method === 'PATCH' || method === 'DELETE')) {
    const wordId = Number(progressMatch[1])
    const userId = activeUserId()
    if (method === 'DELETE') {
      progress = progress.filter(
        (item) => item.userId !== userId || item.wordId !== wordId,
      )
      return response(null)
    }
    const status = payload.status
    const item = progress.find(
      (entry) => entry.userId === userId && entry.wordId === wordId,
    )
    if (!item) return response({ message: 'Progress not found.' }, 404)
    if (!isLearningStatus(status)) {
      return response({ message: 'Invalid learning status.' }, 400)
    }
    item.status = status
    return response(item)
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
