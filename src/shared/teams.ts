export type Pair<T> = [T, T]
export type Team = 0 | 1

export function other(team: Team): Team {
  return team === 0 ? 1 : 0
}

/** The leader at or above the target, checked only after equal turns. Null on a tie. */
export function equalTurnsWinner(scores: Pair<number>, turns: number, target: number): Team | null {
  const [a, b] = scores
  if (turns === 0 || turns % 2 !== 0 || a === b || Math.max(a, b) < target) return null
  return a > b ? 0 : 1
}
