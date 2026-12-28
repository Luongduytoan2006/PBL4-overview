import test from 'node:test'
import assert from 'node:assert/strict'
import { phases } from '../src/trace.ts'
import { describeCase } from '../src/labs/guide.ts'
import { experiments } from '../src/labs/experiments.ts'
import { recoveryCases } from '../src/labs/recovery.ts'
import { scanStep, triggers } from '../src/labs/scan.ts'
import { outageStep, probeSets } from '../src/labs/outage.ts'
import { routeStep, routeSamples, healthCases } from '../src/labs/routing.ts'
import { cacheSamples, cacheStep, runCache } from '../src/labs/cache.ts'
import { loadStep } from '../src/labs/load.ts'

function check(lab, index, step) {
  const guide = describeCase(lab, index, step)
  const path = lab.id + '/' + step.name
  assert.equal(guide.stages.length, Math.max(1, phases(step.scene).length), path)
  assert(guide.problem.trim() && guide.recap.trim(), path)
  for (const [name, detail] of guide.stages) {
    assert(name.trim() && detail.trim(), path)
    assert.doesNotMatch(detail, /undefined|\bNaN\b/, path)
  }
}

test('Each case explains its problem, active phases and outcome', () => {
  for (const lab of experiments) lab.steps.forEach((step, i) => check(lab, i, step))
})

test('Custom controls keep the walkthrough aligned with the actual routes', () => {
  const labs = Object.fromEntries(experiments.map(l => [l.id, l]))
  recoveryCases.forEach((options, i) => options.forEach(o => check(labs.recovery, i, o.step)))
  for (const trigger of Object.keys(triggers))
    labs.scan.steps.forEach((_, i) => check(labs.scan, i, scanStep(i, trigger)))
  for (const health of Object.keys(healthCases))
    check(labs.routing, 0, routeStep({ ...routeSamples[0], health }, 0))
  for (const query of probeSets.keys()) for (let mask = 0; mask < 16; mask++)
    check(labs.offline, 0, outageStep({ query, n1: !!(mask & 1), n2: !!(mask & 2), n3: !!(mask & 4), midflight: !!(mask & 8) }, 0))
  for (const action of ['restart', '10m', '24h', 'A', 'B'])
    cacheSamples.forEach((s, i) => check(labs.cache, i, cacheStep(runCache(s, action), i)))
  for (const machine of [0,2,3]) for (const count of [1,12,24])
    check(labs.load, 0, loadStep(machine, count))
})
