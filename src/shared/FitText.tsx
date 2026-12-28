import { Fragment, useLayoutEffect, useRef } from 'react'

const lineHeight = 0.88
/** Keeps a very short line, such as the 6 in "Round 6", from crushing the others. */
const maxRatio = 1.8

/** Splits a title into the most even two lines, or three when it is long. */
export function splitLines(text: string): string[] {
  const pattern = text.length > 10 ? /[^ -]+[ -]*/g : /[^ ]+ */g
  const parts = text.match(pattern) ?? [text]
  const count = Math.min(parts.length, text.length > 22 ? 3 : 2)
  let best = [text]
  let bestScore = Infinity

  function visit(from: number, lines: string[]) {
    if (lines.length === count - 1) {
      const all = [...lines, parts.slice(from).join('').trim()]
      const score = all.reduce((sum, line) => sum + line.length ** 2, 0)
      if (score < bestScore) {
        best = all
        bestScore = score
      }
      return
    }
    for (let end = from + 1; end < parts.length; end++) {
      visit(end, [...lines, parts.slice(from, end).join('').trim()])
    }
  }
  visit(0, [])
  return best
}

/**
 * Poster type: every line grows to the full width. With `fill`, the lines also
 * shrink together to fit the height that the layout gives them.
 */
export function FitText({ lines, fill = false }: { lines: string[]; fill?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  const key = lines.join('\n')

  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const spans = [...box.children] as HTMLElement[]

    const fit = () => {
      const width = box.clientWidth
      if (width === 0) return
      let sizes = spans.map((span) => {
        span.style.fontSize = '100px'
        return (100 * width * 0.985) / span.offsetWidth
      })
      const largest = Math.min(...sizes) * maxRatio
      sizes = sizes.map((size) => Math.min(size, largest))
      if (fill) {
        // Padding for accents is in em, so height scales with the font size.
        const height = spans.reduce((sum, span, i) => sum + (span.offsetHeight * sizes[i]!) / 100, 0)
        const scale = Math.min(1, box.clientHeight / height)
        sizes = sizes.map((size) => size * scale)
      }
      spans.forEach((span, i) => (span.style.fontSize = `${sizes[i]}px`))
    }

    fit()
    let active = true
    void document.fonts?.ready.then(() => active && fit())
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    observer?.observe(box)
    return () => {
      active = false
      observer?.disconnect()
    }
  }, [key, fill])

  return (
    <span ref={ref} className={fill ? 'fit fill' : 'fit'}>
      {lines.map((line, i) => (
        <Fragment key={i}>
          <span
            style={{
              lineHeight,
              paddingTop: /[áàâãéêíóôõú]/i.test(line) ? '0.13em' : undefined,
              paddingBottom: /[ç,]/i.test(line) ? '0.1em' : undefined,
            }}
          >
            {line}
          </span>
          {/* Keeps the words separate for screen readers. */}
          {line.endsWith('-') ? '' : ' '}
        </Fragment>
      ))}
    </span>
  )
}
