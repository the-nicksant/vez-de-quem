import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { load, save } from './storage'

const isNumber = (v: unknown): v is number => typeof v === 'number'

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

test('round-trips a value', () => {
  save('k', 3)
  expect(load('k', isNumber)).toBe(3)
})

test('returns null for missing, corrupt and invalid data', () => {
  expect(load('k', isNumber)).toBeNull()
  localStorage.setItem('k', '{oops')
  expect(load('k', isNumber)).toBeNull()
  localStorage.setItem('k', '"text"')
  expect(load('k', isNumber)).toBeNull()
})

test('does not throw when storage is unavailable', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota')
  })
  expect(() => save('k', 1)).not.toThrow()
})
