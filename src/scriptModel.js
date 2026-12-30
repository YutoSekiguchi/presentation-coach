import { timings } from './model.js'
import { clock } from './data.js'

export function scriptSummary(deck, notes) {
  const targets = timings(deck)
  const english = deck.language === 'en'
  let cursor = 0
  const slides = deck.slides.map((s, i) => {
    const text = (notes[i] || '').trim()
    const n = english
      ? text
        ? text.split(/\s+/u).length
        : 0
      : Array.from(text.replace(/\s+/gu, '')).length
    const start = cursor
    const seconds = targets[i]
    cursor += seconds
    return {
      i,
      title: s.title,
      n,
      seconds,
      start,
      end: cursor,
      pace: seconds > 0 ? Math.ceil((n * 60) / seconds) : 0,
    }
  })
  const total = slides.reduce((a, b) => a + b.n, 0)
  return {
    slides,
    unit: english ? '語' : '字',
    count: slides.filter((s) => s.n > 0).length,
    total,
    pace: Math.ceil(total / deck.minutes),
  }
}
export function scriptMarkdown(deck, notes) {
  const { slides } = scriptSummary(deck, notes)
  return [
    '# ' + deck.title,
    deck.minutes + '分　' + deck.slides.length + '枚',
    ...slides.map(
      (x) =>
        '## ' +
        (x.i + 1) +
        '　' +
        x.title +
        '\n\n' +
        clock(x.start) +
        ' – ' +
        clock(x.end) +
        '\n\n' +
        (notes[x.i] || ''),
    ),
  ].join('\n\n')
}
export function rehearsalSummary(entry) {
  return {
    type: 'research-os:rehearsal',
    deck: entry.deck,
    id: entry.id,
    at: entry.at,
    seconds: Math.round(entry.total),
    limit: Math.round(entry.limit),
    spoken: entry.times.filter((t) => t >= 1).length,
    slides: entry.times.length,
  }
}
