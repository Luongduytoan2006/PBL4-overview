import test from 'node:test'
import assert from 'node:assert/strict'
import { cases, playPhase, scalePhases, scaleScene } from '../src/scale.ts'
import { deploymentDepth, machinesByHost } from '../src/scaleDepth.ts'
import { floorPlan, home } from '../src/diagram/geometry.ts'

function route(scenario) {
  return scaleScene(scenario, '2d', false).edges.filter(e => e.kind === 'request')
    .sort((a, b) => a.at - b.at).map(e => [e.from, e.to])
}

test('Cloudflare chỉ phân phối Frontend. Một câu hỏi dùng một Embedding và đọc ba nút', () => {
  assert.deepEqual(route('frontend'), [['cdn', 'client']])
  assert.deepEqual(route('query'), [
    ['client', 'api-lb'], ['api-lb', 'be1'], ['be1', 'appdb'], ['be1', 'internal-lb'], ['internal-lb', 'coord1'],
    ['coord1', 'grpc-lb'], ['grpc-lb', 'embed1'], ['coord1', 'n1'], ['coord1', 'n3'], ['coord1', 'n5'], ['coord1', 'laws'],
  ])
  assert.deepEqual(route('cache'), route('query').map(pair => pair.map(id => id === 'be1' || id === 'coord1' ? id.replace('1', '2') : id === 'n1' ? 'n2' : id)))
  assert.equal(scaleScene('cache', '2d', false).nodes.find(n => n.id === 'embed1').badge, 'Trúng L1')
})

test('Đọc đồng thời ba cụm từ ba máy lưu trữ, nhận đủ phản hồi trước khi tra luật', () => {
  for (const scenario of ['query', 'cache', 'replica', 'host', 'embedding']) {
    const scene = scaleScene(scenario, '2d', false)
    const steps = scalePhases(scenario).map(p => playPhase(scene, p, 1000).edges.filter(e => e.motion !== false))
    const backend = steps[1][0].to
    assert.deepEqual(steps.slice(2, 5).map(s => s.map(e => [e.from, e.to])), [
      [[backend, 'appdb']], [['appdb', backend]], [[backend, 'internal-lb']],
    ])
    const reads = steps[10]
    assert.equal(new Set(reads.map(e => e.to)).size, 3)
    assert.deepEqual(reads.map(e => scene.nodes.find(n => n.id === e.to).badge), ['C0', 'C2', 'C10'])
    assert.equal(steps[12][0].to, 'laws')
    for (const [a,b] of [[0,17],[1,16],[2,3],[4,15],[5,14],[6,9],[7,8],[10,11],[12,13]]) {
      assert.deepEqual(steps[b].map(e => [e.from, e.to, e.kind]), steps[a].map(e => [e.to, e.from, 'response']))
    }
  }
})

test('Hai chiều luôn có đường riêng, chỉ gói của lượt hiện tại di chuyển', () => {
  for (const scenario of ['query', 'host', 'replica', 'cache', 'embedding']) {
    const scene = scaleScene(scenario, '3d', false)
    for (const model of [scene, deploymentDepth(scene, false)]) {
      for (const phase of scalePhases(scenario)) {
        const {edges} = playPhase(model, phase, 1000)
        assert.equal(edges.length, 22)
        const moving = edges.filter(e => e.motion)
        assert.equal(moving.length, phase.at === 7 ? 3 : 1)
        assert.ok(moving.every(e => e.kind === phase.kind))
        for (const request of edges.filter(e => e.kind === 'request')) {
          const reply = edges.find(e => e.from === request.to && e.to === request.from)
          assert.equal(reply.kind, 'response')
          assert.ok(!request.motion || !reply.motion)
          const back = [...reply.path].reverse()
          assert.ok(request.path.every(({x, y}, i) => Math.hypot(x - back[i].x, y - back[i].y) > 1))
        }
      }
    }
  }
  for (const [scenario, kind, count] of [['backup', 'write', 3], ['frontend', 'response', 1]]) {
    const {edges} = playPhase(scaleScene(scenario, '3d', false), scalePhases(scenario)[0], 1000)
    assert.equal(edges.length, count)
    assert.ok(edges.every(e => e.kind === kind))
  }
})

test('Kho riêng nhận DB luật và hai nguồn của C10, không tham gia tra cứu hay chuyển tuyến', () => {
  assert.deepEqual(route('backup'), [['laws', 'vault'], ['n5', 'vault'], ['n6', 'vault']])
  for (const scenario of Object.keys(cases).filter(key => key !== 'backup'))
    assert.ok(!route(scenario).flat().includes('vault'))
})

test('Đổi dịch vụ tạo vector và đổi bản đọc là hai sự cố độc lập', () => {
  for (const [scenario, failed, replacement] of [['embedding', 'embed1', 'embed2'], ['replica', 'n5', 'n6']]) {
    const scene = scaleScene(scenario, '2d', false)
    assert.deepEqual(scene.nodes.filter(n => n.status === 'down').map(n => n.id), [failed])
    assert.deepEqual(route(scenario), route('query').map(([from, to]) => [from, to === failed ? replacement : to]))
  }
})

test('Sơ đồ có cùng các máy, đường gọi và vị trí riêng trên cả hai chế độ', () => {
  for (const mode of ['2d', '3d']) for (const narrow of [false, true]) for (const key of Object.keys(cases)) {
    const { nodes, edges } = scaleScene(key, mode, narrow)
    const ids = new Set(nodes.map(n => n.id))
    assert.equal(ids.size, nodes.length)
    assert.equal(new Set(nodes.map(n => n.x + '/' + n.y)).size, nodes.length)
    assert.ok(edges.every(e => ids.has(e.from) && ids.has(e.to)))
    assert.equal(nodes.filter(n => n.model === 'storage').length, 6)
    assert.equal(edges.filter(e => e.from === 'grpc-lb').length, 3)
    assert.deepEqual(edges.map(({path, ...edge}) => edge), scaleScene(key, '2d', false).edges)
  }
})

test('VPC có ba EC2 tách hai bản C10, chỉ mất các dịch vụ trên máy bị ngắt', () => {
  const scene = scaleScene('host', '2d', false)
  const groups = deploymentDepth(scene, false).zones
  const vpc = groups.find(group => group.label.startsWith('VPC'))
  assert.deepEqual(scene.nodes.filter(node => !vpc.ids.includes(node.id)).map(n => n.id).sort(), ['cdn', 'client', 'llm'])
  assert.deepEqual(groups.filter(zone => zone.label.startsWith('EC2')).map(zone => zone.ids), machinesByHost)
  assert.ok(machinesByHost[1].includes('n5') && machinesByHost[2].includes('n6'))
  const down = scene.nodes.filter(node => node.status === 'down').map(node => node.id)
  assert.deepEqual(new Set(down), new Set(machinesByHost[0]))
  assert.ok(route('host').flat().every(id => !down.includes(id)))
  assert.ok(route('host').flat().includes('coord2'))
  assert.ok(route('host').flat().includes('embed2'))
})

test('Hai sơ đồ 3D có đủ lượt gọi, đường vuông góc không cắt nhau hay xuyên máy khác', () => {
  // At the initial camera angle the routing lanes lie on a half-unit grid.
  const c = Math.cos(home.yaw), s = Math.sin(home.yaw)
  const project = ({x, y}) => [Math.round(2 * (c*x - s*y)), Math.round(2 * (s*x + c*y))]
  for (const narrow of [false, true]) for (const key of Object.keys(cases)) {
    const layers = scaleScene(key, '3d', narrow)
    for (const scene of [{...layers, edges: layers.edges.filter(e => e.kind === 'request')}, deploymentDepth(layers, narrow)]) {
      checkRoutes(scene, key)
    }
  }
  function checkRoutes(scene, key) {
    const {sites, paths} = floorPlan(scene)
    assert.equal(paths.length, key === 'frontend' ? 1 : key === 'backup' ? 3 : 11)
    const used = new Map()
    for (const [i, path] of paths.entries()) {
      const {from, to} = scene.edges[i]
      const others = sites.filter(p => p.id !== from && p.id !== to).map(project)
      const points = path.map(project)
      let previous = from
      for (let j = 1; j < points.length; j++) {
        const [x, y] = points[j - 1], [tx, ty] = points[j]
        assert.notEqual(x === tx, y === ty, key)
        const length = Math.abs(tx - x) + Math.abs(ty - y)
        for (let step = 1; step <= length; step++) {
          if (step === length && j === points.length - 1) continue
          const u = x + step * Math.sign(tx - x), v = y + step * Math.sign(ty - y)
          const cell = u + '/' + v
          // Branches from one Coordinator may share a prefix, never cross or rejoin.
          if (used.has(cell)) assert.equal(used.get(cell), previous, key + ' crossed at ' + cell)
          assert.ok(others.every(([a, b]) => Math.hypot(a - u, b - v) >= 3), key + ' blocked at ' + cell)
          used.set(cell, previous)
          previous = cell
        }
      }
    }
  }
})
