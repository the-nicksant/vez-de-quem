import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'

const key = 'quem-ta-por-fora:v1'
const four = ['Ana', 'Bia', 'Caio', 'Duda']
const eight = ['Maria Eduarda', 'João Guilherme', 'Wwwwwwwwwwwwww', 'Bernardo', 'Ana', 'Zé', 'Maximiliano', 'Conceição']

async function tap(page: Page, ...names: string[]) {
  for (const name of names) {
    await page.waitForTimeout(420) // Past the double-tap guard.
    await page.getByRole('button', { name, exact: true }).tap()
  }
}

async function start(page: Page, names: string[]) {
  // Opening the same address twice would add a second, identical step for Back.
  if (!page.url().endsWith('#/quem-ta-por-fora')) await page.goto('/#/quem-ta-por-fora')
  for (let i = 4; i < names.length; i++) await page.getByRole('button', { name: 'Adicionar pessoa' }).tap()
  for (const [i, name] of names.entries()) await page.getByLabel(`Pessoa ${i + 1}`).fill(name)
  await tap(page, 'Começar partida')
}

test('eight people with long names play until someone escapes twice', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => (Math.random = () => 0.57)) // Zé is por fora, even with the lower chance of a second time.
  await start(page, eight)
  await expect(page.getByRole('heading', { name: 'Passe para Maria Eduarda' })).toBeVisible()
  await tap(page, 'Encerrar partida', 'Encerrar partida')
  await page.getByRole('radio', { name: '3' }).check()
  await tap(page, 'Começar partida')
  for (const last of [false, true]) {
    for (const name of eight) {
      await expect(page.getByRole('heading', { name: `Passe para ${name}` })).toBeVisible()
      await tap(page, 'Ver em segredo', 'Esconder')
    }
    await tap(page, 'Hora de apontar')
    await page.getByRole('radio', { name: 'Zé' }).check()
    await tap(page, 'Acusar Zé', 'Ver placar')
    if (!last) await tap(page, 'Próxima rodada')
  }
  await expect(page.getByRole('heading', { name: 'Deu Ana!' })).toBeVisible()
  await expect(page.locator('.ranking dd').first()).toHaveText('4')
  await tap(page, 'Jogar de novo')
  await expect(page.getByRole('heading', { name: 'Passe para Maria Eduarda' })).toBeVisible()
})

test('leaving with Back covers the word', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /Quem tá por fora/ }).tap()
  await start(page, four)
  await tap(page, 'Ver em segredo')
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Vez de quem?' })).toBeVisible()
  await page.goForward()
  await expect(page.getByRole('heading', { name: 'Passe para Ana' })).toBeVisible()
})

test('opens offline after the first visit', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()
  await start(page, four)
  await tap(page, 'Ver em segredo')
  await expect(page.getByRole('button', { name: 'Esconder' })).toBeVisible()
})

/** Restores each step in the real app and returns what does not fit. */
function misfits(page: Page, steps: object[], buttons: string[] = []) {
  return page.evaluate(
    async ({ steps, buttons, key }) => {
      const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const first = JSON.parse(localStorage.getItem(key)!)
      const failed: string[] = []
      for (const step of steps) {
        location.hash = '#/'
        await frames()
        localStorage.setItem(key, JSON.stringify({ ...first, match: { ...first.match, ...step } }))
        location.hash = '#/quem-ta-por-fora'
        await frames()
        for (const name of ['', ...buttons]) {
          if (name) {
            const button = [...document.querySelectorAll('button')].find((b) => b.textContent === name)
            if (!button) {
              failed.push(`${JSON.stringify(step)} ${name}: no button`)
              continue
            }
            button.click()
            await frames()
          }
          const main = document.querySelector('main')!
          const over = main.scrollHeight - main.clientHeight
          const outside = [...main.querySelectorAll('button, h1, h1 span, p, label, dt, dd')].filter((e) => {
            const r = e.getBoundingClientRect()
            return r.right > innerWidth || r.left < 0 || r.bottom > innerHeight + 1 || r.top < 0 ||
              (e.matches('button, .option, .option span, .secret h1') && e.scrollWidth > e.clientWidth + 1)
          })
          if (over > 0 || outside.length > 0) {
            failed.push(`${JSON.stringify(step)} ${name}: over=${over} ${outside.map((e) => e.textContent)}`)
          }
        }
      }
      return failed
    },
    { steps, buttons, key },
  )
}

test('every screen fits a small phone with eight long names', async ({ page }) => {
  await start(page, eight)
  const all = eight.map((_, seat) => seat)
  const scores = [12, 10, 9, 8, 3, 2, 1, 0]
  const steps = all.flatMap((seat) => [
    { phase: 'pass', seat },
    ...['clues', 'accuse', 'caught', 'judge', 'escaped'].map((phase) => ({
      phase, out: seat, starter: seat, wordId: 'telas:minha mae e uma peca',
    })),
    { phase: 'over', scores: scores.map((_, i) => scores[(i + seat) % 8]) },
  ])
  steps.push({ phase: 'score', scores } as never, { phase: 'accuse', tied: all } as never)
  expect(await misfits(page, steps)).toEqual([])
  expect(await misfits(page, [{ phase: 'clues' }], ['Rever palavra'])).toEqual([])
  expect(await misfits(page, [{ phase: 'clues' }], ['Cancelar rodada'])).toEqual([])
  expect(await misfits(page, [{ phase: 'accuse', tied: null }], ['Deu empate'])).toEqual([])
})

const decks = 'src/shared/words/decks/'
/** The IDs in the `ambiguous` list, which the game leaves out. */
const skipped = [...readFileSync('src/games/odd-one-out/words.ts', 'utf8').matchAll(/^ {2}'(.+)',$/gm)].map(([, id]) => id!)
const idsByDeck = readdirSync(decks).map((file) => ({
  file,
  ids: readFileSync(decks + file, 'utf8')
    .split('\n')
    .filter((line) => line.includes('|'))
    .map((line) => line.split('|')[0]!.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())
    .map((word) => `${file.replace('.txt', '')}:${word}`)
    .filter((id) => !skipped.includes(id)),
}))

for (const { file, ids } of idsByDeck) {
  test(`every word in ${file} fits the private screen and the reveal`, async ({ page }) => {
    test.setTimeout(120_000)
    expect(ids.length).toBeGreaterThan(40)
    await start(page, eight)
    // Seat 0 looks: first as someone who knows the word, then as the person out.
    const looks = [...ids.map((wordId) => ({ wordId, out: 1 })), { out: 0 }]
    expect(await misfits(page, looks.map((look) => ({ phase: 'pass', seat: 0, ...look })), ['Ver em segredo'])).toEqual([])
    expect(await misfits(page, ids.map((wordId) => ({ phase: 'judge', wordId })))).toEqual([])
  })
}
