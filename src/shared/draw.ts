export type Random = () => number

/**
 * Draws a card that has not been used. When the pool runs out its cards return,
 * except those in `avoid`, unless nothing else is left.
 */
export function drawCard(
  pool: string[],
  used: string[],
  avoid: string[],
  random: Random,
): { cardId: string; used: string[] } {
  if (pool.length === 0) throw new Error('Nenhuma carta para sortear')
  let available = pool.filter((id) => !used.includes(id))
  if (available.length === 0) {
    used = used.filter((id) => !pool.includes(id) || avoid.includes(id))
    available = pool.filter((id) => !used.includes(id))
  }
  if (available.length === 0) {
    used = used.filter((id) => !pool.includes(id))
    available = pool
  }
  const cardId = available[Math.floor(random() * available.length)]!
  return { cardId, used: [...used, cardId] }
}
