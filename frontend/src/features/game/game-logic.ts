import type { NinjaVocabularyPair } from './game-data'

export const GAME_DURATION_SECONDS = 30
export const POINTS_PER_CORRECT_ANSWER = 100

export type Planet = 'earth' | 'mars' | 'saturn' | 'galaxy'
export type GameStatus = 'ready' | 'playing' | 'game-over'
/** After a wrong answer the right one stays on screen for a moment: 'missed'. */
export type GamePhase = 'idle' | 'jumping' | 'missed'
/** One answer of the learner, for the analysis after the game. */
export interface NinjaAnswer {
  word: NinjaVocabularyPair
  given: string
  isRight: boolean
}
export type GameFeedback = 'correct' | 'incorrect' | null

export interface NinjaGameState {
  status: GameStatus
  phase: GamePhase
  deck: readonly ChoicePair[]
  currentIndex: number
  completedWords: readonly NinjaVocabularyPair[]
  answers: readonly NinjaAnswer[]
  score: number
  mistakes: number
  feedback: GameFeedback
  planetTransition: boolean
  timeExpired: boolean
}

export type NinjaGameAction =
  | { type: 'start'; deck: readonly ChoicePair[] }
  | { type: 'answer'; answer: string }
  | { type: 'time-expired' }
  | {
      type: 'next-word'
      nextDeck?: readonly ChoicePair[]
    }
  | { type: 'reset' }

export const initialNinjaGameState: NinjaGameState = {
  status: 'ready',
  phase: 'idle',
  deck: [],
  currentIndex: 0,
  completedWords: [],
  answers: [],
  score: 0,
  mistakes: 0,
  feedback: null,
  planetTransition: false,
  timeExpired: false,
}

export function shuffleVocabulary<T>(words: readonly T[]): T[] {
  const shuffled = [...words]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index],
    ]
  }
  return shuffled
}

export function normalizeAnswer(answer: string): string {
  return answer
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('en-US')
}

export function isCorrectAnswer(
  word: NinjaVocabularyPair,
  answer: string,
): boolean {
  const normalized = normalizeAnswer(answer)
  if (!normalized) return false
  return [word.english, ...(word.acceptedAnswers ?? [])].some(
    (candidate) => normalizeAnswer(candidate) === normalized,
  )
}

export function getCurrentWord(
  state: NinjaGameState,
): ChoicePair | undefined {
  return state.deck[state.currentIndex]
}

export function getPlanetForProgress(progress: number): Planet {
  const planetIndex = Math.min(Math.floor(progress / 5), 3)
  return (['earth', 'mars', 'saturn', 'galaxy'] as const)[planetIndex]
}

export function ninjaGameReducer(
  state: NinjaGameState,
  action: NinjaGameAction,
): NinjaGameState {
  switch (action.type) {
    case 'start':
      return action.deck.length > 0
        ? {
            ...initialNinjaGameState,
            status: 'playing',
            deck: action.deck,
          }
        : { ...initialNinjaGameState, status: 'game-over' }
    case 'answer': {
      const currentWord = getCurrentWord(state)
      if (
        state.status !== 'playing' ||
        state.phase !== 'idle' ||
        !currentWord
      ) {
        return state
      }

      const isRight = isCorrectAnswer(currentWord, action.answer)
      const answers = [...state.answers, { word: currentWord, given: action.answer, isRight }]
      if (!isRight) {
        return {
          ...state,
          answers,
          mistakes: state.mistakes + 1,
          phase: 'missed',
          planetTransition: false,
          feedback: 'incorrect',
        }
      }

      const completedWords = [...state.completedWords, currentWord]
      return {
        ...state,
        answers,
        completedWords,
        score: state.score + POINTS_PER_CORRECT_ANSWER,
        phase: 'jumping',
        feedback: 'correct',
              planetTransition: false,
      }
    }
    case 'time-expired':
      if (state.status !== 'playing' || state.timeExpired) return state
      return state.phase === 'jumping'
        ? { ...state, timeExpired: true }
        : {
            ...state,
            status: 'game-over',
            feedback: null,
            planetTransition: false,
            timeExpired: true,
          }
    case 'next-word': {
      if (state.phase === 'idle') return state
      if (state.timeExpired) {
        return {
          ...state,
          status: 'game-over',
          phase: 'idle',
          feedback: null,
          planetTransition: false,
        }
      }

      const nextIndex = state.currentIndex + 1
      const planetTransition =
        state.phase === 'jumping' && state.completedWords.length % 5 === 0
      if (nextIndex < state.deck.length) {
        return {
          ...state,
          currentIndex: nextIndex,
          phase: 'idle',
          feedback: null,
                  planetTransition,
        }
      }

      if (action.nextDeck?.length) {
        return {
          ...state,
          deck: action.nextDeck,
          currentIndex: 0,
          phase: 'idle',
          feedback: null,
                  planetTransition,
        }
      }

      return {
        ...state,
        status: 'game-over',
        phase: 'idle',
        planetTransition: false,
      }
    }
    case 'reset':
      return initialNinjaGameState
  }
}

/** A word with every translation it has, so that no wrong answer is also right. */
export interface ChoiceWord extends NinjaVocabularyPair {
  translations: readonly string[]
}

export interface ChoicePair extends NinjaVocabularyPair {
  /** The right English word among up to three wrong ones. */
  choices: readonly string[]
}

const meanings = (word: ChoiceWord) =>
  word.translations.flatMap((value) =>
    value.split(/[,;/]/).map(normalizeAnswer).filter(Boolean),
  )

/** Shuffles the words and gives each one its answers. */
export function dealWords(
  words: readonly ChoiceWord[],
  pool: readonly ChoiceWord[],
): ChoicePair[] {
  return shuffleVocabulary(words).map((word) => {
    const own = new Set(meanings(word))
    const seen = new Set([normalizeAnswer(word.english)])
    const wrong = shuffleVocabulary(pool).filter((other) => {
      const english = normalizeAnswer(other.english)
      if (seen.has(english) || meanings(other).some((value) => own.has(value))) {
        return false
      }
      seen.add(english)
      return true
    })
    // Verbs among verbs, so that the form does not give the answer away.
    const isVerb = ({ uzbek }: ChoiceWord) => normalizeAnswer(uzbek).endsWith('moq')
    const alike = wrong.filter((other) => isVerb(other) === isVerb(word))
    const rest = wrong.filter((other) => isVerb(other) !== isVerb(word))
    return {
      ...word,
      choices: shuffleVocabulary([word, ...[...alike, ...rest].slice(0, 3)]).map(
        ({ english }) => english,
      ),
    }
  })
}
