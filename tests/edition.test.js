import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeEdition } from '../src/edition.js'
const x = (id) => ({ id, title: id, repo: 'user/' + id, doi: 'doi/' + id, summary: 'initial' })
const start = { sourceCaption: 'before', decks: [{ ...x('a'), title: 'edited' }] }
const seed = {
  sourceCaption: 'after',
  priorCaption: 'before',
  localEdition: 'two',
  previousIds: ['a', 'b'],
  decks: [x('a'), x('b'), x('c')],
}
test('merge a local edition once without reviving deletions or overwriting edits', () => {
  const v = mergeEdition(start, seed)
  assert.deepEqual(
    v.decks.map((r) => r.title),
    ['edited', 'c'],
  )
  assert.equal(v.sourceCaption, 'after')
  const updated = { ...v, decks: [] }
  assert.equal(mergeEdition(updated, seed), updated)
  assert.equal(start.decks.length, 1)
})
test('do not change a different collection or a blank profile', () => {
  const blank = { ...start, sourceCaption: '' }
  assert.equal(mergeEdition(blank, seed), blank)
  assert.equal(mergeEdition(start, null), start)
  assert.equal(mergeEdition(start, { ...seed, priorCaption: 'another' }), start)
})
