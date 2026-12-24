import { Volume2 } from 'lucide-react'

interface SpeakerButtonProps {
  word: string
  label: string
  unavailableLabel: string
}

export function SpeakerButton({
  label,
  unavailableLabel,
  word,
}: SpeakerButtonProps) {
  const supported =
    typeof window !== 'undefined' && 'speechSynthesis' in window

  function speakWord() {
    if (!supported) return

    const utterance = new SpeechSynthesisUtterance(word)
    utterance.lang = 'en-US'
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  }

  return (
    <button
      aria-label={supported ? label : unavailableLabel}
      className="speaker-button"
      disabled={!supported}
      onClick={speakWord}
      title={supported ? label : unavailableLabel}
      type="button"
    >
      <Volume2 aria-hidden="true" size={16} />
    </button>
  )
}
