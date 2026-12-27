import test from 'node:test'
import assert from 'node:assert/strict'
import { cases, scaleScene } from '../src/scale.ts'
import { deploymentDepth, machinesByHost } from '../src/scaleDepth.ts'
import { floorPlan, home } from '../src/diagram/geometry.ts'

function route(scenario) {
  return scaleScene(scenario, '2d', false).edges.filter(e => e.kind === 'request')
    .sort((a, b) => a.at - b.at).map(e => [e.from, e.to])
}

test('Cloudflare chỉ phân phối Frontend. Một câu hỏi chọn đúng một máy mỗi tầng', () => {
  assert.deepEqual(route('frontend'), [['cdn', 'client']])
  assert.deepEqual(route('query'), [
    ['client', 'api-lb'], ['api-lb', 'be1'], ['be1', 'internal-lb'], ['internal-lb', 'coord1'],
    ['coord1', 'grpc-lb'], ['grpc-lb', 'embed1'], ['coord1', 'n5'], ['coord1', 'laws'],
  ])
  assert.deepEqual(route('cache'), route('query').map(pair => pair.map(id => id === 'be1' || id === 'coord1' ? id.replace('1', '2') : id)))
  assert.equal(scaleScene('cache', '2d', false).nodes.find(n => n.id === 'embed1').badge, 'Trúng L1')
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
    assert.deepEqual(edges, scaleScene(key, '2d', false).edges)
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

test('Theo máy 3D có đủ lượt gọi, đường vuông góc không cắt nhau hay xuyên máy khác', () => {
  // At the initial camera angle the routing lanes lie on a half-unit grid.
  const c = Math.cos(home.yaw), s = Math.sin(home.yaw)
  const project = ({x, y}) => [Math.round(2 * (c*x - s*y)), Math.round(2 * (s*x + c*y))]
  for (const narrow of [false, true]) for (const key of Object.keys(cases)) {
    const scene = deploymentDepth(scaleScene(key, '3d', narrow), narrow)
    const {sites, paths} = floorPlan(scene)
    assert.equal(paths.length, key === 'frontend' ? 1 : key === 'backup' ? 3 : 8)
    const used = new Set()
    for (const [i, path] of paths.entries()) {
      const {from, to} = scene.edges[i]
      const others = sites.filter(p => p.id !== from && p.id !== to).map(project)
      const points = path.map(project)
      for (let j = 1; j < points.length; j++) {
        const [x, y] = points[j - 1], [tx, ty] = points[j]
        assert.notEqual(x === tx, y === ty, key)
        const length = Math.abs(tx - x) + Math.abs(ty - y)
        for (let step = 1; step <= length; step++) {
          if (step === length && j === points.length - 1) continue
          const u = x + step * Math.sign(tx - x), v = y + step * Math.sign(ty - y)
          const cell = u + '/' + v
          assert.ok(!used.has(cell), key + ' crossed at ' + cell)
          assert.ok(others.every(([a, b]) => Math.hypot(a - u, b - v) >= 3), key + ' blocked at ' + cell)
          used.add(cell)
        }
      }
    }
  }
})
