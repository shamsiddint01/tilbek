import { requestJson, requestVoid } from './http'

export interface RoomPlayer {
  id: number
  username: string
  isHere: boolean
  hasAnswered: boolean
  points: number
  right: number
  /** Points for the question whose answer is being shown. */
  lastPoints: number | null
}

export interface RoomState {
  code: string
  level: string | null
  phase: 'lobby' | 'question' | 'reveal' | 'finished'
  round: number
  hostId: number
  myId: number
  msLeft: number | null
  phaseMs: number | null
  questionIndex: number
  questionCount: number
  question: {
    word: string
    choices: string[]
    myChoice: number | null
    /** Known only while the answer is shown. */
    answer: number | null
  } | null
  /** The best score first. */
  players: RoomPlayer[]
  words: { wordId: number; word: string; translation: string; isRight: boolean }[] | null
}

const roomPath = (code: string) => `/v1/game/rooms/${encodeURIComponent(code)}`

export function createRoom(level?: string) {
  return requestJson<RoomState>('/v1/game/rooms', { method: 'POST', body: level ? { level } : {} })
}

export function getRoom(code: string, signal?: AbortSignal) {
  return requestJson<RoomState>(roomPath(code), { signal })
}

/** Also brings back a player who reloaded the page. */
export function joinRoom(code: string, signal?: AbortSignal) {
  return requestJson<RoomState>(`${roomPath(code)}/join`, { method: 'POST', signal })
}

export function startRoom(code: string) {
  return requestJson<RoomState>(`${roomPath(code)}/start`, { method: 'POST' })
}

export function answerRoom(code: string, questionIndex: number, choice: number) {
  return requestJson<RoomState>(`${roomPath(code)}/answer`, {
    method: 'POST',
    body: { questionIndex, choice },
  })
}

export function leaveRoom(code: string) {
  return requestVoid(`${roomPath(code)}/players/me`, { method: 'DELETE' })
}
