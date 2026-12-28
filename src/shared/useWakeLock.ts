import { useEffect } from 'react'

/** Keeps the screen on while active, on phones that support it. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let cancelled = false
    let lock: WakeLockSentinel | null = null
    navigator.wakeLock
      .request('screen')
      .then((granted) => {
        if (cancelled) void granted.release()
        else lock = granted
      })
      .catch(() => {})
    return () => {
      cancelled = true
      void lock?.release()
    }
  }, [active])
}
