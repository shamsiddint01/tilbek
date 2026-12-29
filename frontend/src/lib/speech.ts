import { useSyncExternalStore } from 'react'

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

function voiceFor(lang: string) {
  const voices = window.speechSynthesis.getVoices()
  // Android writes "en_US".
  const code = (voice: SpeechSynthesisVoice) => voice.lang.replace('_', '-')
  return (
    voices.find((voice) => code(voice) === lang) ??
    voices.find((voice) => code(voice).startsWith(lang.split('-')[0]))
  )
}

/** Reads a word with the voice of the device. */
export function speak(
  word: string,
  { lang = 'en-US', onEnd, rate = 1 }: { lang?: string; onEnd?: () => void; rate?: number } = {},
) {
  if (!canSpeak) return
  const utterance = new SpeechSynthesisUtterance(word)
  utterance.lang = lang
  utterance.rate = rate
  // Without this some devices read English words with the voice of their own language.
  const voice = voiceFor(lang)
  if (voice) utterance.voice = voice
  utterance.onend = () => onEnd?.()
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}

function subscribe(onChange: () => void) {
  if (!canSpeak) return () => undefined
  // Browsers load the voices after the page.
  window.speechSynthesis.addEventListener?.('voiceschanged', onChange)
  return () => window.speechSynthesis.removeEventListener?.('voiceschanged', onChange)
}

/** Whether the device is known to have an English voice. */
export function useEnglishVoice() {
  return useSyncExternalStore(subscribe, () => canSpeak && voiceFor('en-US') !== undefined)
}
