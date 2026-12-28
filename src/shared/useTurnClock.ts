import { useEffect } from 'react'

/**
 * Runs while `active`: calls `onTick` ten times a second, and `onPause` when the
 * phone is locked, the app is switched or the game is left. Callbacks are captured
 * when the clock starts, so they must read the current state from a ref.
 */
export function useTurnClock(
  active: boolean,
  onTick: (time: number) => void,
  onPause: (time: number) => void,
): void {
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => onTick(Date.now()), 100)
    const pauseNow = () => onPause(Date.now())
    const onVisibility = () => {
      if (document.hidden) pauseNow()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', pauseNow)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', pauseNow)
      pauseNow() // Leaving the game, for example with the Back button.
    }
  }, [active])
}
