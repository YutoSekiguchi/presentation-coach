import assert from 'node:assert/strict'
import test from 'node:test'
import { createDeck } from '../src/model.js'
import { scriptSummary, scriptMarkdown, rehearsalSummary } from '../src/scriptModel.js'
test('speech density follows actual slide weights, preserving empty slides', () => {
  const deck = createDeck('台本', ['a', 'b', 'c'], 2)
  deck.slides[1].weight = 2
  const notes = ['英 数字', '\n', 'あいうえお']
  const s = scriptSummary(deck, notes)
  assert.equal(s.total, 8)
  assert.equal(s.count, 2)
  assert.equal(s.pace, 4)
  assert.deepEqual(
    s.slides.map((x) => [x.start, x.end]),
    [
      [0, 30],
      [30, 90],
      [90, 120],
    ],
  )
  assert.equal(s.slides[0].pace, 6)
  assert.ok(scriptMarkdown(deck, notes).includes('01:30 – 02:00'))
  assert.equal(deck.slides[2].notes, '')
  assert.equal(scriptSummary({ ...deck, language: 'en' }, ['one two', '   ', 'three']).total, 3)
})
test('only timing and identifiers are returned to the launching research project', () => {
  const run = {
    id: 'a',
    at: '2030-06-20',
    title: 'title',
    deck: 'id',
    total: 8.9,
    limit: 180,
    times: [0, 0.3, 3, 5.6],
    transcript: 'private',
    titles: ['x', 'y', 'z', 'w'],
  }
  assert.deepEqual(rehearsalSummary(run), {
    id: 'a',
    type: 'research-os:rehearsal',
    at: run.at,
    deck: 'id',
    seconds: 9,
    limit: 180,
    slides: 4,
    spoken: 2,
  })
})
