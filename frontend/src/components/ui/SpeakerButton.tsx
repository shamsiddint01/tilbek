import { Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '../../lib/cn'

interface SpeakerButtonProps {
  word: string
  /** Recorded pronunciation; without one the browser reads the word. */
  audio?: string | null
  lang?: string
  label: string
  unavailableLabel: string
}

export function SpeakerButton({
  audio,
  label,
  lang = 'en-US',
  unavailableLabel,
  word,
}: SpeakerButtonProps) {
  const canSpeak =
    typeof window !== 'undefined' && 'speechSynthesis' in window
  const supported = canSpeak || Boolean(audio)
  const [isPlaying, setIsPlaying] = useState(false)

  // Some browsers never say that they finished.
  useEffect(() => {
    if (!isPlaying) return
    const timer = window.setTimeout(() => setIsPlaying(false), 3000)
    return () => window.clearTimeout(timer)
  }, [isPlaying])

  function speakWord() {
    if (!canSpeak) return

    const utterance = new SpeechSynthesisUtterance(word)
    utterance.lang = lang
    utterance.onend = () => setIsPlaying(false)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  }

  function play() {
    setIsPlaying(true)
    if (!audio) {
      speakWord()
      return
    }
    const recording = new Audio(audio)
    recording.onended = () => setIsPlaying(false)
    recording.play().catch(speakWord)
  }

  return (
    <button
      aria-label={supported ? label : unavailableLabel}
      className={cn('speaker-button', isPlaying && 'is-playing')}
      disabled={!supported}
      onClick={play}
      title={supported ? label : unavailableLabel}
      type="button"
    >
      <Volume2 aria-hidden="true" size={16} />
    </button>
  )
}
