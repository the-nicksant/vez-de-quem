import { beforeEach, expect, test } from 'vitest'
import { loadUsed, saveUsed } from './used'

beforeEach(() => localStorage.clear())

test('starts from the words each game had saved on its own', () => {
  localStorage.setItem('palavra-vetada:v1', JSON.stringify({ used: ['comida:pizza', 'comida:sushi'] }))
  localStorage.setItem('quem-ta-por-fora:v1', JSON.stringify({ used: ['comida:sushi', 'lugares:praia'] }))
  expect(loadUsed()).toEqual(['comida:pizza', 'comida:sushi', 'lugares:praia'])
})

test('the shared list replaces the old ones, even when empty', () => {
  localStorage.setItem('palavra-vetada:v1', JSON.stringify({ used: ['comida:pizza'] }))
  saveUsed([])
  expect(loadUsed()).toEqual([])
})

test('ignores corrupt data', () => {
  localStorage.setItem('palavras-usadas:v1', '{"a":1}')
  localStorage.setItem('palavra-vetada:v1', 'null')
  expect(loadUsed()).toEqual([])
})
