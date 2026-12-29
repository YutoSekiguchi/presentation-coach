import test from 'node:test'
import assert from 'node:assert/strict'
import {
  empty,
  demo,
  validate,
  timings,
  createDeck,
  promptFor,
  bridge,
  questionFor,
  feedback,
} from '../src/model.js'
test('initial deck, empty', () => {
  assert.ok(validate(demo))
  assert.ok(validate(empty))
})
test('weighted time budget exactly preserved', () => {
  assert.deepEqual(timings(demo.decks[0]), [30, 60, 90, 90, 30])
  const d = createDeck('test', Array(13).fill('test'), 2.5)
  assert.equal(
    timings(d).reduce((a, b) => a + b),
    150,
  )
})
test('prompts include selected slide and answer', () => {
  const d = createDeck('test', ['method and results', 'end'])
  d.language = 'en'
  d.paper = 'related research'
  assert.ok(promptFor(d, 0, 'special answer').includes('special answer'))
  assert.ok(bridge(d, 0).includes('end'))
  assert.ok(questionFor(d, 0, 6).question.includes('confounds'))
})
test('timing feedback', () => {
  assert.ok(
    feedback({ times: [20], titles: ['x'], total: 20, limit: 10, targets: [10] })[0].includes('超過'),
  )
})
