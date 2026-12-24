export type GameSound = 'jump' | 'correct' | 'incorrect' | 'transition' | 'victory'

export function playGameSound(context: AudioContext, sound: GameSound) {
  const now = context.currentTime
  const notes: Record<GameSound, { frequencies: number[]; duration: number }> = {
    jump: { frequencies: [260, 410], duration: 0.24 },
    correct: { frequencies: [520, 660, 820], duration: 0.42 },
    incorrect: { frequencies: [250, 190], duration: 0.3 },
    transition: { frequencies: [330, 490, 740], duration: 0.58 },
    victory: { frequencies: [523, 659, 784, 1047], duration: 0.9 },
  }
  const { duration, frequencies } = notes[sound]
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = sound === 'incorrect' ? 'triangle' : 'sine'
  oscillator.frequency.setValueAtTime(frequencies[0], now)
  frequencies.forEach((frequency, index) => {
    oscillator.frequency.setValueAtTime(
      frequency,
      now + (duration * index) / frequencies.length,
    )
  })
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.11, now + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start(now)
  oscillator.stop(now + duration)
  oscillator.onended = () => {
    oscillator.disconnect()
    gain.disconnect()
  }
}
