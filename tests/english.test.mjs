import assert from 'node:assert/strict'
import test from 'node:test'

// Each test file has its own Node process. Choose the locale before loading the catalog.
globalThis.location = { search: '?lang=en' }
const { experiments } = await import('../src/labs/experiments.ts')
const { describeCase } = await import('../src/labs/guide.ts')
const { overview } = await import('../src/overview.ts')
const { hops } = await import('../src/question.ts')
const { cases } = await import('../src/scale.ts')

test('English covers the walkthrough, scenarios, metrics and AWS descriptions', () => {
  assert.equal(overview.title, 'System overview')
  assert.equal(experiments.length, 8)
  assert.equal(hops.length, 12)
  assert.equal(cases.query.label, 'New question')
  const guides = experiments.flatMap(lab => lab.steps.map((step, i) => describeCase(lab, i, step)))
  const text = JSON.stringify([overview, experiments, hops, cases, guides], (key, value) =>
    key === 'evidence' ? undefined : value)
  const leftovers = text.match(/[^"]*[ạ-ỹđăâêôơưàáèéìíòóùúý][^"]*/giu)
  assert.deepEqual(leftovers, null)
})

test('language selection preserves cluster assignments and query paths', () => {
  const storage = overview.steps[0].scene.nodes.filter(node => node.model === 'storage')
  assert.equal(storage.length, 3)
  const cache = experiments.find(s => s.id === 'cache')
  assert.match(cache.steps[4].body, /^After 24 hours/)
  assert.deepEqual(experiments.map(s => s.id), ['offline', 'empty', 'scan', 'recovery', 'backup', 'routing', 'cache', 'load'])
})
