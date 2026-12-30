import { useCallback, useEffect, useRef, useState } from 'react'

/** The part of the browser's speech recognition that is used here. TypeScript does not know it. */
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type Constructor = new () => Recognition

const browser = window as unknown as {
  SpeechRecognition?: Constructor
  webkitSpeechRecognition?: Constructor
}
const Recognizer = browser.SpeechRecognition ?? browser.webkitSpeechRecognition

export const canListen = Recognizer !== undefined && window.isSecureContext

export type ListenProblem = 'blocked' | 'noMic' | 'network' | 'silent' | 'unavailable'

const problems: Record<string, ListenProblem> = {
  'not-allowed': 'blocked',
  'audio-capture': 'noMic',
  network: 'network',
  'no-speech': 'silent',
}

const guessCount = 5
/** After this silence the reading is over. */
const pause = 2500
const longest = 40_000
/** Some browsers never say that they ended. */
const patience = 3000
/** Chrome on Android repeats the words when it listens without a break. */
const isAndroid = /android/i.test(navigator.userAgent)

/** Pieces of speech as one text. Some browsers repeat the earlier pieces in the next one. */
export function joinPieces(pieces: readonly string[]): string {
  return pieces
    .map((piece) => piece.trim())
    .filter(Boolean)
    .reduce((text, piece) => (piece.toLowerCase().startsWith(text.toLowerCase()) ? piece : `${text} ${piece}`), '')
    .trim()
}

/** Turns the learner's voice into text. `onHeard` gets the browser's guesses, best first. */
export function useRecognition(onHeard: (guesses: string[]) => void) {
  const [isListening, setIsListening] = useState(false)
  /** The words so far. */
  const [draft, setDraft] = useState('')
  const [problem, setProblem] = useState<ListenProblem | null>(null)
  const finish = useRef<{ stop: () => void; leave: () => void } | null>(null)
  const handler = useRef(onHeard)
  useEffect(() => {
    handler.current = onHeard
  })
  useEffect(() => () => finish.current?.leave(), [])

  const start = useCallback(() => {
    if (!Recognizer || finish.current) return
    // The microphone must not hear the site's own voice.
    window.speechSynthesis?.cancel()
    const recognition = new Recognizer()
    recognition.lang = 'en-US'
    recognition.continuous = !isAndroid
    recognition.interimResults = true
    recognition.maxAlternatives = guessCount

    let guesses: string[] = []
    let error: ListenProblem | null = null
    let isDone = false
    const timers = { silence: 0, end: 0 }
    const limit = window.setTimeout(() => stop(), longest)

    const release = () => {
      isDone = true
      window.clearTimeout(timers.silence)
      window.clearTimeout(timers.end)
      window.clearTimeout(limit)
      finish.current = null
    }
    const end = () => {
      if (isDone) return
      release()
      setIsListening(false)
      if (guesses.length > 0) handler.current(guesses)
      else setProblem(error ?? 'silent')
    }
    const stop = () => {
      if (isDone) return
      recognition.stop()
      window.clearTimeout(timers.end)
      timers.end = window.setTimeout(() => {
        recognition.abort()
        end()
      }, patience)
    }

    recognition.onresult = ({ results }) => {
      if (isDone) return
      const pieces = Array.from(results)
      const texts = Array.from({ length: guessCount }, (_, guess) =>
        joinPieces(pieces.map((piece) => (piece[guess] ?? piece[0])?.transcript ?? '')),
      )
      guesses = [...new Set(texts)].filter(Boolean)
      setDraft(guesses[0] ?? '')
      window.clearTimeout(timers.silence)
      if (guesses.length > 0) timers.silence = window.setTimeout(stop, pause)
    }
    recognition.onerror = ({ error: code }) => {
      error = problems[code] ?? 'unavailable'
    }
    recognition.onend = end

    finish.current = {
      stop,
      leave: () => {
        release()
        recognition.abort()
      },
    }
    setProblem(null)
    setDraft('')
    setIsListening(true)
    try {
      recognition.start()
    } catch {
      error = 'unavailable'
      end()
    }
  }, [])

  const stop = useCallback(() => finish.current?.stop(), [])
  return { draft, isListening, problem, start, stop }
}
