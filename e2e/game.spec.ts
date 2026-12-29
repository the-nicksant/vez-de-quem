import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'

async function startTurn(page: Page) {
  await page.goto('/')
  await page.getByRole('link', { name: /Palavra Vetada/ }).tap()
  await page.getByRole('button', { name: 'Começar partida' }).tap()
  await page.getByRole('button', { name: 'Mostrar carta' }).tap()
}

test('plays a turn on a small phone without scrolling', async ({ page }) => {
  await startTurn(page)
  const fits = await page.evaluate(() => {
    const root = document.documentElement
    return root.scrollHeight <= root.clientHeight && root.scrollWidth <= root.clientWidth
  })
  expect(fits).toBe(true)

  await page.waitForTimeout(450) // Past the double-tap guard.
  await page.getByRole('button', { name: 'Acertou' }).tap()
  await page.getByRole('button', { name: 'Pausar' }).tap()
  await page.getByRole('button', { name: 'Terminar turno' }).tap()
  await expect(page.getByText('Time A: +1. Time B: +0.')).toBeVisible()
  await page.getByRole('button', { name: 'Confirmar pontos' }).tap()
  await expect(page.getByRole('heading', { name: 'Passe o celular para Time B' })).toBeVisible()
})

test('leaving with Back pauses the turn', async ({ page }) => {
  await startTurn(page)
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
  await expect(page.getByRole('link', { name: /Palavra Vetada/ })).toBeVisible()
})

test('plays a match until a team wins, then offers a rematch', async ({ page }) => {
  await page.goto('/#/palavra-vetada')
  await page.getByRole('radio', { name: '10' }).check()
  await page.getByRole('button', { name: 'Começar partida' }).tap()
  for (const correct of [10, 1]) {
    await page.getByRole('button', { name: 'Mostrar carta' }).tap()
    for (let i = 0; i < correct; i++) {
      await page.waitForTimeout(450)
      await page.getByRole('button', { name: 'Acertou' }).tap()
    }
    await page.getByRole('button', { name: 'Pausar' }).tap()
    await page.getByRole('button', { name: 'Terminar turno' }).tap()
    await page.getByRole('button', { name: 'Confirmar pontos' }).tap()
  }
  await expect(page.getByRole('heading', { name: 'Deu Time A!' })).toBeVisible()
  await page.getByRole('button', { name: 'Jogar de novo' }).tap()
  await expect(page.getByRole('heading', { name: 'Passe o celular para Time A' })).toBeVisible()
})

test('team names fit the score strip on a small phone', async ({ page }) => {
  await page.goto('/#/palavra-vetada')
  const open = async (a: string, b: string) => {
    await page.getByLabel('Primeiro time').fill(a)
    await page.getByLabel('Segundo time').fill(b)
    await page.getByRole('button', { name: 'Começar partida' }).tap()
  }
  await open('Capivaras', 'Os Tucanos do Bairro')
  const name = await page.locator('.score dt').first().boundingBox()
  expect(name!.height).toBeLessThan(25) // One line: the word is not broken.

  await page.getByRole('button', { name: 'Encerrar partida' }).tap()
  await page.getByRole('button', { name: 'Encerrar partida' }).tap()
  await open('WWWWWWWWWWWWWWWWWWWW', 'MMMMMMMMMMMMMMMMMMMM')
  const overflow = await page.evaluate(() => {
    const strip = document.querySelector('.score')!
    return strip.scrollWidth - strip.clientWidth
  })
  expect(overflow).toBe(0)
})

const decks = 'src/shared/words/decks/'
for (const file of readdirSync(decks)) {
  test(`every card in ${file} fits a small phone`, async ({ page }) => {
    test.setTimeout(120_000)
    const category = file.replace('.txt', '')
    const ids = readFileSync(decks + file, 'utf8')
      .split('\n')
      .filter((line) => line.includes('|'))
      .map((line) => line.split('|')[0]!.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
      .map((word) => `${category}:${word.toLowerCase()}`)
    await startTurn(page)
    await page.getByRole('button', { name: 'Pausar' }).tap()

    // Opens each card through the real app by restoring a paused match.
    const problems = await page.evaluate(async (all) => {
      const key = 'palavra-vetada:v1'
      const frames = () =>
        new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const saved = JSON.parse(localStorage.getItem(key)!)
      const failed: string[] = []
      for (const cardId of all) {
        location.hash = '#/'
        await frames()
        localStorage.setItem(key, JSON.stringify({ ...saved, match: { ...saved.match, cardId } }))
        location.hash = '#/palavra-vetada'
        await frames()
        const resume = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Continuar')
        if (!resume) {
          failed.push(`${cardId}: did not open`)
          continue
        }
        resume.click()
        await frames()
        document.getAnimations().forEach((animation) => animation.finish())
        const root = document.documentElement
        const box = document.querySelector('.word')!.getBoundingClientRect()
        const lines = [...document.querySelectorAll<HTMLElement>('.word .fit > span')]
        const clues = [...document.querySelectorAll('.forbidden li')]
        const inside = lines.every((line) => {
          const r = line.getBoundingClientRect()
          return r.top >= box.top - 1 && r.bottom <= box.bottom + 1 && r.right <= box.right + 1
        })
        const smallest = Math.min(...lines.map((line) => parseFloat(getComputedStyle(line).fontSize)))
        const clueSize = parseFloat(getComputedStyle(clues[0]!).fontSize)
        const cluesFit = clues.every((clue) => clue.scrollWidth <= clue.clientWidth)
        if (!inside || !cluesFit || smallest < clueSize * 1.3 || root.scrollHeight > root.clientHeight) {
          failed.push(`${cardId}: inside=${inside} clues=${cluesFit} size=${smallest} clue=${clueSize}`)
        }
      }
      return failed
    }, ids)
    expect(problems).toEqual([])
  })
}
