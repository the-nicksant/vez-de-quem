let context: AudioContext | null = null

/** Call from a tap: phones only allow sound that a person started. */
export function unlockSound(): void {
  try {
    context ??= new AudioContext()
    void context.resume().catch(() => {})
  } catch {
    // No audio support: the screen change still marks the end of the turn.
  }
}

export function playTimeUp(): void {
  if (!context) return
  for (const delay of [0, 0.25, 0.5]) {
    const start = context.currentTime + delay
    const tone = context.createOscillator()
    const volume = context.createGain()
    tone.type = 'square'
    tone.frequency.value = 440
    volume.gain.setValueAtTime(0.25, start)
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2)
    tone.connect(volume).connect(context.destination)
    tone.start(start)
    tone.stop(start + 0.2)
  }
}
