import { test } from 'node:test'
import assert from 'node:assert/strict'
import { outages, outageStep, probeSets, storageIds } from '../src/labs/outage.ts'
import { routeSamples, routeStep } from '../src/labs/routing.ts'

test('All three nodes stay visible, even when a node does not own the selected cluster', () => {
  for (const settings of routeSamples) {
    const { scene } = routeStep(settings, 0)
    assert.deepEqual(scene.nodes.map(n => n.id), ['coord', ...storageIds])
    assert.equal(scene.edges.find(e => e.to === 'n1').kind, 'idle')
  }
})

test('Three sample questions rotate pairs, run different nodes in parallel and serialize a shared node', () => {
  for (const [query, pair] of [['n1', 'n2'], ['n2', 'n3'], ['n3', 'n1']].entries()) {
    const { scene } = outageStep({ ...outages[0], query }, 0)
    const requests = scene.edges.filter(e => e.kind === 'request')
    assert.deepEqual(requests.filter(e => e.at === 0).map(e => e.to).sort(), pair.sort())
    assert.deepEqual(requests.map(e => e.at).sort(), [0, 0, 2])
    assert.equal(scene.edges.filter(e => e.kind === 'response').length, 3)
  }
})

test('Every outage uses only surviving owners. Only one call fails before the gate observes UNAVAILABLE', () => {
  for (const [query, clusters] of probeSets.entries()) {
    for (let mask = 0; mask < 8; mask++) for (const midflight of [false, true]) {
      const down = storageIds.filter((_, i) => mask & (1 << i))
      const state = { ...outages[0], query, midflight, ...Object.fromEntries(down.map(id => [id, true])) }
      const { scene, metrics, body } = outageStep(state, 0)
      const failures = scene.edges.filter(e => e.kind === 'error')
      const expected = clusters.map(id => [storageIds[id % 3], storageIds[(id + 1) % 3]].find(node => !down.includes(node))).filter(Boolean)
      const requests = scene.edges.filter(e => e.kind === 'request')
      assert.deepEqual(requests.map(e => e.to), expected)
      assert.equal(failures.length, Number(midflight && down.includes(storageIds[clusters[0] % 3])))
      assert.equal(Number(metrics[2].value), requests.length + failures.length)
      assert.equal(metrics[1].value, expected.length + ' / 3')
      assert.equal(scene.nodes.filter(n => n.status === 'down').length, down.length)
      if (!expected.length) assert.match(body, /HTTP 503/)
      else if (expected.length < 3) assert.match(body, /HTTP 200.*isDegraded=true.*cảnh báo/)
      else assert.doesNotMatch(body, /503|isDegraded=true|cảnh báo/)
      assert.equal(metrics[1].tone, !expected.length ? 'red' : expected.length < 3 ? 'orange' : 'green')
      for (const id of storageIds) {
        const route = requests.filter(e => e.to === id)
        for (const [i, e] of route.entries()) {
          if (i) assert(e.at >= route[i - 1].at + 2)
          assert(scene.edges.some(reply => reply.from === id && reply.kind === 'response' && reply.at === e.at + 1))
        }
      }
    }
  }
})
