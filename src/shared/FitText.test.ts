import { expect, test } from 'vitest'
import { splitLines } from './FitText'

test.each([
  ['Pix', ['Pix']],
  ['Wi-Fi', ['Wi-Fi']],
  ['Santos Dumont', ['Santos', 'Dumont']],
  ['O Auto da Compadecida', ['O Auto da', 'Compadecida']],
  ['Cachorro-quente', ['Cachorro-', 'quente']],
  ['Esporte Clube Unidos da Rua', ['Esporte', 'Clube Unidos', 'da Rua']],
])('splits "%s" into even lines', (text, lines) => {
  expect(splitLines(text)).toEqual(lines)
})
