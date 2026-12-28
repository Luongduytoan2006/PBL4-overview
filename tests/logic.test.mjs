import test from 'node:test'
import assert from 'node:assert/strict'
import { overview } from '../src/overview.ts'
import { experiments } from '../src/labs/experiments.ts'
import { loadStep } from '../src/labs/load.ts'
import { compareRoutes, preferReplica, outageStep, routeSamples, routeStep } from '../src/labs/routing.ts'
import { cacheSamples, cacheStep, runCache } from '../src/labs/cache.ts'
import { phases, tracePhase } from '../src/trace.ts'
import { href, mapHref, parseRoute } from '../src/navigation.ts'
import { hops, appRead, storageRead } from '../src/question.ts'

const catalog = { 'toan-canh': [overview], 'tinh-huong': experiments }
const all = Object.values(catalog).flat()

function checkScene({ nodes, edges, zones }) {
  const ids = new Set(nodes.map(n => n.id))
  assert.equal(ids.size, nodes.length)
  for (const node of nodes) {
    assert(node.x > 0 && node.x < 100 && node.y > 0 && node.y < 100)
    assert(node.label && node.detail)
  }
  for (const zone of zones ?? []) {
    assert(zone.label)
    assert(zone.ids.length > 0 && zone.ids.every(id => ids.has(id)))
    if (zone.labelAt) assert(zone.ids.includes(zone.labelAt))
  }
  for (const e of edges) {
    assert(ids.has(e.from) && ids.has(e.to) && e.from !== e.to, JSON.stringify(e))
    assert(Number.isInteger(e.at) && e.at >= 0)
  }
}

test('Mỗi bước có nguồn, lời giải thích và đích điều hướng hợp lệ', () => {
  assert.equal(experiments.length, 8)
  for (const scenario of all) {
    assert(scenario.steps.length > 1 && scenario.title && scenario.summary)
    if (scenario.lab) assert(experiments.some(e => e.id === scenario.lab))
    for (const step of scenario.steps) {
      assert(step.title && step.body && step.note && step.metrics.length)
      checkScene(step.scene)
      if (step.evidence === 'Trong code') assert(step.source)
      if (step.source) {
        assert(!step.source.includes('..') && !step.source.startsWith('/'))
        assert.match(step.source, /^(frontend|backend|coordinator|embedding-service|storage-node|scripts|docs)\/[\w./-]+$/)
      }
    }
  }
})

test('Từng chặng giữ nhánh song song, bỏ đường nghỉ và không đổi sơ đồ gốc', () => {
  for (const step of all.flatMap(l => l.steps)) {
    const before = JSON.stringify(step.scene)
    const byPhase = phases(step.scene)
    let count = 0
    for (const phase of byPhase) {
      const { scene, from, to, parallel } = tracePhase(step.scene, phase)
      assert(from && to && parallel > 0)
      assert.equal(scene.edges.filter(e => e.kind !== 'idle').length, parallel)
      assert(scene.edges.every(e => e.at === 0))
      assert.equal(scene.nodes, step.scene.nodes)
      count += parallel
    }
    assert.equal(count, step.scene.edges.filter(e => e.kind !== 'idle').length)
    assert.equal(JSON.stringify(step.scene), before)
  }
})

test('Mở lại đúng khu vực và bước thử từ URL, dùng toàn cảnh khi liên kết không hợp lệ', () => {
  for (const [section, list] of Object.entries(catalog)) {
    assert.equal(list.length, new Set(list.map(l => l.id)).size)
    for (const scenario of list) {
      for (const [step] of scenario.steps.entries()) {
        const route = { section, id: scenario.id, step }
        assert.deepEqual(parseRoute(href(section, route.id, step), catalog), route)
      }
    }
  }
  for (const hash of ['', '#/unknown/-1', '#/constructor', '#/%3Cscript%3E', mapHref(hops.length + 1), mapHref(-1)]) {
    assert.deepEqual(parseRoute(hash, catalog), { section: 'toan-canh', id: 'overview', step: 0 })
  }
  assert.deepEqual(parseRoute('#/tinh-huong/offline/NaN?chang=3', catalog), { section: 'tinh-huong', id: 'offline', step: 0 })
  assert.equal(parseRoute('#/tinh-huong/offline/999', catalog).step, 3)
})

test('Theo một câu hỏi qua đủ 12 chặng và phóng to đúng luồng đọc', () => {
  const map = overview.steps[0].scene
  const expected = ['fe>be','be>appdb','appdb>be','be>coord','coord>embed','embed>coord','coord>n1,coord>n2',
    'n1>coord,n2>coord','coord>laws','laws>coord','coord>be','be>fe']
  assert.equal(hops.length, expected.length)
  assert.equal(phases(map).length, hops.length)
  for (const [i, hop] of hops.entries()) {
    assert(hop.title && hop.note && hop.body)
    assert.match(hop.source, /^(frontend|backend|coordinator|embedding-service|storage-node|scripts|docs)\/[\w./-]+$/)
    if (hop.lab) assert(experiments.some(e => e.id === hop.lab))
    const links = tracePhase(map, i).scene.edges.filter(e => e.kind !== 'idle')
    assert.equal(links.map(e => e.from + '>' + e.to).join(','), expected[i])
    for (const area of [0, hop.area]) {
      assert.deepEqual(parseRoute(mapHref(i+1, area), catalog), {
        section: 'toan-canh', id: 'overview', step: area, hop: i+1,
      })
    }
  }
  assert.deepEqual(appRead.scene.edges.map(e => e.from + '>' + e.to), [...expected.slice(0, 4), ...expected.slice(-2)])
  for (const entry of [appRead, storageRead]) {
    checkScene(entry.scene)
    assert.match(entry.source, /^(frontend|backend|coordinator|embedding-service|storage-node|scripts|docs)\/[\w./-]+$/)
    assert(!entry.scene.edges.some(e => e.kind === 'write'))
    assert(!entry.scene.nodes.some(n => ['wal','data','llm'].includes(n.id)))
  }
})

test('Primary và Adaptive với đủ mẫu hoặc thiếu mẫu, mỗi trường hợp 98 tổ hợp tải', () => {
  for (const health of ['ready', 'cold']) for (const adaptive of [true, false])
    for (let primary=0; primary<=6; primary++) for (let replica=0; replica<=6; replica++) {
    const target = adaptive && (health === 'ready' || primary >= 2) && replica < primary ? 'n3' : 'n2'
    const { scene, metrics } = routeStep({ ...routeSamples[0], primary, replica, adaptive, health }, 0)
    assert.equal(metrics[1].value, adaptive ? health === 'ready' ? '75% / 25%' : '2 RPC' : 'Không áp dụng')
    assert.deepEqual(scene.edges.filter(e => e.kind === 'request').map(e => e.to), [target])
  }
  assert.equal(preferReplica(2,1,5), false)
  assert.equal(preferReplica(3,2,5), true)
})

test('Mẫu độ trễ thay đổi quyết định và có thể không bù được chênh lệch tải', () => {
  const example = routeSamples[0]
  assert.deepEqual([example.primary, example.replica, example.adaptive], [6, 3, true])
  const run = compareRoutes(example)
  assert.deepEqual([run.primary, run.time(run.primary), run.adaptive, run.time(run.adaptive)], ['n2', 36, 'n3', 24])
  const slowReplica = compareRoutes({ ...example, baseB: 50, perRpc: 2 })
  assert.deepEqual([slowReplica.a, slowReplica.b, slowReplica.adaptive], [24, 56, 'n3'])
  assert.equal(compareRoutes({ ...example, primary: 4, replica: 3, baseB: 90 }).adaptive, 'n2')
  assert.equal(compareRoutes({ ...example, primary: 4, replica: 3, baseB: 90, health: 'cold' }).adaptive, 'n3')
  assert.equal(compareRoutes({ ...example, primary: 3, replica: 3, baseA: 36 }).adaptive, 'n3')
  assert.equal(compareRoutes({ ...example, primary: 3, replica: 3 }).adaptive, 'n2')
  for (const [health, target] of [['stale', 'n2'], ['primaryDown', 'n3'], ['replicaDown', 'n2'], ['bothDown', null]]) {
    const settings = { ...example, health }
    const result = compareRoutes(settings)
    assert.deepEqual([result.primary, result.adaptive], [target, target])
    for (const adaptive of [true, false]) {
      const { scene } = routeStep({ ...settings, adaptive }, 0)
      assert.deepEqual(scene.edges.filter(e => e.kind === 'request').map(e => e.to), target ? [target] : [])
    }
  }
})

test('Failover khi biết lỗi trước hoặc sau RPC, tình huống mất cả hai bản', () => {
  for (const n2 of [true,false]) for (const n3 of [true,false]) for (const midflight of [true,false]) {
    const { scene, metrics } = outageStep({ n2, n3, midflight }, 0)
    const requests = scene.edges.filter(e => ['error','request'].includes(e.kind))
    assert.equal(requests.length, (n2 && n3 ? 1 : 3) + Number(n2 && midflight))
    assert.equal(requests.length, Number(metrics[2].value))
    assert.equal(requests.some(e => e.kind === 'error'), n2 && midflight)
    assert.equal(requests.some(e => e.to === 'n3'), n2 && !n3)
    assert.equal(metrics[1].value, n2 && n3 ? '1 / 3' : '3 / 3')
    checkScene(scene)
  }
})

test('Dùng chung GPU giữ nguyên công suất, thêm GPU riêng mới tăng số vector trong giây đầu', () => {
  for (let i = 0; i < 4; i++) for (let n=1; n<=24; n++) {
    const { scene, metrics } = loadStep(i,n)
    checkScene(scene)
    const capacity = i === 3 ? 12 : 6
    const done = Math.min(n, capacity)
    assert.equal(metrics[0].value, `${done}/${n} câu`)
    assert.equal(metrics[1].value, `${n - done} câu`)
    assert.equal(metrics[2].value, `${capacity} vector/s`)
    const counts = scene.nodes.filter(node => node.model === 'server').map(node => Number.parseInt(node.badge))
    assert.deepEqual(counts, i >= 2 ? [Math.ceil(done / 2), Math.floor(done / 2)] : [done])
    const b = scene.edges.find(e => e.to === 'b')
    assert.equal(b?.kind === 'request', i >= 2 && n >= 2)
    assert.equal(scene.nodes.find(u => u.id === 'people').count, n)
  }
})

const first = cacheSamples[0]
const run = (...actions) => actions.reduce(runCache, first)
test('Cache chi tiết theo đúng thứ tự ghi, restart và TTL cố định', () => {
  assert.deepEqual(cacheSamples.map(s => s.result), ['MISS','RAM','RESTART','DISK','CLOCK','MISS'])
  assert.deepEqual(cacheSamples.map(s => s.calls), [1,1,1,1,1,2])
  assert.deepEqual(cacheStep(first, 0).scene.edges.filter(e => e.kind === 'write').map(e => [e.to, e.at]), [['l1',7],['l2',8]])
  assert.equal(run('A', '10m', 'A').result, 'DISK')
  assert.equal(run('restart','A','24h','A').result, 'MISS')
  const near = run(...Array(143).fill('10m'), 'A')
  assert.equal(near.l1[0].expires, 1440)
  assert.equal(runCache(near,'10m').l2.length, 0)
})

test('LRU đổi vị trí khi đọc RAM. LFU chỉ tăng tần suất khi đọc đĩa và xét cả mục vừa ghi', () => {
  assert.deepEqual(run('B','A','C').l1.map(v => v.key), ['A','C'])
  assert.equal(run('A','A','A').l2[0].frequency, 1)
  assert.deepEqual(run('restart','A','B','C','D').l2.map(v => v.key), ['A','C','D'])
  const full = run('B','C','restart','A','B','C','D')
  assert.deepEqual(full.l2.map(v => v.key), ['A','B','C'])
  assert.equal(full.l1.at(-1).key, 'D')
})

test('Không rò dữ liệu giữa mẫu chuẩn và các chuỗi thao tác cache', () => {
  const baseline = JSON.stringify(cacheSamples)
  function walk(s, depth) {
    for (const key of ['l1','l2']) {
      const tier = s[key]
      assert(tier.length <= (key === 'l1' ? 2 : 3))
      assert.equal(new Set(tier.map(v => v.key)).size, tier.length)
      assert(tier.every(v => v.expires > s.now))
    }
    if (depth) for (const action of ['A','B','C','D','10m','24h','restart']) {
      const after = runCache(s, action)
      assert.equal(after.calls, s.calls + Number(after.result === 'MISS'))
      walk(after, depth-1)
    }
  }
  walk(first, 5)
  assert.equal(JSON.stringify(cacheSamples), baseline)
})
