/** Reads saved JSON. Returns null when it is missing, corrupt or fails validation. */
export function load<T>(key: string, isValid: (value: unknown) => value is T): T | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return isValid(value) ? value : null
  } catch {
    return null
  }
}

/** Saves JSON. The app keeps working in memory when storage is unavailable. */
export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private mode or full storage: only surviving a refresh is lost.
  }
}
