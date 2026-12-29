import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'

const key = 'quem-da-menos:v1'

async function tap(page: Page, ...names: string[]) {
  for (const name of names) {
    await page.waitForTimeout(420) // Past the double-tap guard.
    await page.getByRole('button', { name }).tap()
  }
}

async function openCard(page: Page) {
  await page.goto('/#/quem-da-menos')
  await tap(page, 'Começar partida', 'Abrir carta')
}

test('plays a match to the target after equal rounds', async ({ page }) => {
  await page.goto('/#/quem-da-menos')
  await page.getByRole('radio', { name: '10' }).check()
  await tap(page, 'Começar partida')
  // Time A opens odd rounds and wins 8 each time; Time B misses, giving away 1.
  for (const [opener, result] of [['A', 'Time A'], ['B', 'Ninguém'], ['A', 'Time A'], ['B', 'Ninguém']]) {
    await expect(page.getByRole('heading', { name: `Abre o leilão: Time ${opener}` })).toBeVisible()
    await tap(page, 'Abrir carta', '1 pista', 'Começar', 'Já temos a resposta', 'Mostrar resposta')
    await page.getByRole('radio', { name: result }).first().check()
    await tap(page, 'Confirmar pontos')
  }
  await expect(page.getByRole('heading', { name: 'Deu Time A!' })).toBeVisible()
  await expect(page.locator('.final dd').first()).toHaveText('18')
  await tap(page, 'Jogar de novo')
  await expect(page.getByRole('heading', { name: 'Abre o leilão: Time A' })).toBeVisible()
})

test('leaving with Back pauses the proof', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /Quem dá menos/ }).tap()
  await tap(page, 'Começar partida', 'Abrir carta', '3 pistas', 'Prova!', 'Começar')
  await page.goBack()
  await page.waitForTimeout(1500)
  await page.goForward()
  await expect(page.getByText('Faltam 60 segundos.', { exact: false })).toBeVisible()
})

test('opens offline after the first visit', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()
  await openCard(page)
  await expect(page.getByRole('button', { name: '8 pistas' })).toBeVisible()
})

const decks = 'src/games/clue-auction/decks/'
for (const file of readdirSync(decks)) {
  test(`every card in ${file} fits a small phone`, async ({ page }) => {
    test.setTimeout(120_000)
    const ids = readFileSync(decks + file, 'utf8')
      .split(/\n\s*\n/)
      .map((block) => block.split('\n').filter((line) => line && !line.startsWith('#'))[0])
      .filter((answer) => answer !== undefined)
      .map((answer) => answer.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim())
      .map((answer) => `${file.replace('.txt', '')}:${answer}`)
    expect(ids.length).toBeGreaterThan(0)
    await openCard(page)

    // Opens each step through the real app by restoring a saved match.
    const problems = await page.evaluate(
      async ({ all, key }) => {
        const frames = () =>
          new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        const saved = JSON.parse(localStorage.getItem(key)!)
        const failed: string[] = []
        const steps = [{ phase: 'bidding', bids: [], shown: 1 }, { phase: 'reveal', bids: [3], shown: 3 }]
        for (const bid of [3, 5, 8]) {
          steps.push({ phase: 'paused', bids: [bid], shown: bid - 1 } as never)
          steps.push({ phase: 'paused', bids: [bid], shown: bid } as never)
          steps.push({ phase: 'steal', bids: [bid], shown: bid } as never)
        }
        for (const cardId of all) {
          for (const step of steps) {
            const label = `${cardId} ${step.phase} ${step.shown}/${step.bids}`
            location.hash = '#/'
            await frames()
            const auction = { ...saved.auction, cardId, remainingMs: 60_000, ...step }
            localStorage.setItem(key, JSON.stringify({ ...saved, auction }))
            location.hash = '#/quem-da-menos'
            await frames()
            if (step.phase === 'paused') {
              const buttons = [...document.querySelectorAll('button')]
              buttons.find((b) => b.textContent === 'Continuar')?.click()
              await frames()
              if (document.querySelectorAll('.clues li').length !== step.shown) {
                failed.push(`${label}: did not open`)
                continue
              }
            }
            document.getAnimations().forEach((animation) => animation.finish())
            const main = document.querySelector('main')!
            const over = main.scrollHeight - main.clientHeight
            const outside = [...main.querySelectorAll('button, .clues span, .fit > span')].filter((e) => {
              const r = e.getBoundingClientRect()
              return r.right > innerWidth || r.left < 0 || r.bottom > innerHeight + 1 || r.top < 0
            })
            if (over > 0 || outside.length > 0) failed.push(`${label}: over=${over} outside=${outside.length}`)
          }
        }
        return failed
      },
      { all: ids, key },
    )
    expect(problems).toEqual([])
  })
}
