import test from 'node:test'
import assert from 'node:assert/strict'
import { overview, overviewExamples } from '../src/overview.ts'
import { appRead, storageRead } from '../src/question.ts'
import { experiments } from '../src/labs/experiments.ts'
import { floorPlan, home, layout, zoneCorners } from '../src/diagram/geometry.ts'
import { routeLinks } from '../src/diagram/paths.ts'
import { tracks } from '../src/diagram/tracks.ts'

const scenarios = [overview, ...experiments]
const steps = [...scenarios.flatMap(l => l.steps), ...overviewExamples.slice(1).map(l => l.steps[0]), appRead, storageRead]
const scenes = steps.map(s => ({ ...s, plan: floorPlan(s.scene) }))
const epsilon = 1e-6
const close = (actual, expected) => assert(Math.abs(actual - expected) < epsilon, actual + ' ≠ ' + expected)
const at = (actual, expected) => { close(actual.x, expected.x); close(actual.y, expected.y) }

test('Backend đọc DB ứng dụng trước khi gọi Coordinator cho cả ba cặp node', () => {
  for (const { steps } of overviewExamples) {
    const { nodes, edges } = steps[0].scene
    assert.equal(nodes.find(n => n.id === 'appdb')?.label, 'DB ứng dụng')
    assert(!nodes.some(n => n.id === 'vault'))
    const links = edges.filter(e => e.from === 'appdb' || e.to === 'appdb')
    assert.deepEqual(links.map(e => [e.from, e.to, e.kind, e.at]), [
      ['be', 'appdb', 'request', 1], ['appdb', 'be', 'response', 2],
    ])
    assert.equal(edges.find(e => e.from === 'be' && e.to === 'coord').at, 3)
    assert(edges.some(e => e.from === 'coord' && e.to === 'laws' && e.kind === 'request'))
  }
})

test('Tâm máy ở giao điểm, mỗi cạnh đi theo hàng hoặc cột và không xuyên máy', () => {
  for (const {title, scene, plan: {sites, paths}} of scenes) {
    const byId = id => sites.find(s => s.id === id)
    assert.equal(paths.length, scene.edges.length, title)
    assert.equal(new Set(sites.map(p => p.x + '/' + p.y)).size, sites.length, title)
    for (const s of sites) assert(Number.isInteger(s.x) && Number.isInteger(s.y), title)
    for (const [i, path] of paths.entries()) {
      const {from, to, kind} = scene.edges[i]
      const message = title + ' · ' + from + ' → ' + to
      assert(path.length >= 2, message)
      if (kind === 'request') assert(byId(from).x < byId(to).x, message)
      for (const [tip, site] of [[path[0], byId(from)], [path.at(-1), byId(to)]]) {
        close(Math.max(Math.abs(tip.x - site.x) / site.halfWidth, Math.abs(tip.y - site.y) / site.halfHeight), 1)
      }
      for (let j=1; j<path.length; j++) {
        const a = path[j-1], b = path[j]
        assert((a.x === b.x) !== (a.y === b.y), message)
        const aligned = a.x === b.x ? a.x : a.y
        assert(Number.isInteger(aligned * 2), message)
        for (const n of sites) {
          const through = Math.max(a.x,b.x) > n.x - n.halfWidth + epsilon &&
            Math.min(a.x,b.x) < n.x + n.halfWidth - epsilon &&
            Math.max(a.y,b.y) > n.y - n.halfHeight + epsilon &&
            Math.min(a.y,b.y) < n.y + n.halfHeight - epsilon
          assert(!through, message + ' xuyên ' + n.id)
        }
      }
    }
  }
})

test('3D và 2D cùng mặt bằng. Mọi gói đi qua từng góc của cả tuyến sau xoay và zoom', () => {
  const cameras = [home, { yaw: 1.05, pitch: .83, zoom: 1.6, dx: -92, dy: 30 }]
  for (const {scene, plan} of scenes) for (const depth of [false,true]) for (const view of cameras) {
    const frame = layout(plan, 800, 450, view, depth)
    const {project, spacing} = frame
    const a = project({x:0,y:0}), b = project({x:1,y:0}), c = project({x:0,y:1})
    // Undo just the camera foreshortening, then assert equal sides and a right angle.
    const dx = b.x - a.x, dy = (b.y - a.y) / Math.sin(frame.view.pitch)
    const ux = c.x - a.x, uy = (c.y - a.y) / Math.sin(frame.view.pitch)
    close(Math.hypot(dx,dy), spacing)
    close(Math.hypot(ux,uy), spacing)
    close(dx * ux + dy * uy, 0)
    const wires = tracks(scene, frame)
    for (const [i, points] of plan.paths.entries()) {
      const link = scene.edges[i]
      if (view === home && link.kind === 'request') {
        const x = id => project(plan.sites.find(p => p.id === id)).x
        assert(x(link.from) < x(link.to), link.from + ' → ' + link.to + ' phải đi sang phải')
      }
      const lengths = [0]
      for (let j=1; j<points.length; j++) lengths.push(lengths[j-1] +
        Math.hypot(points[j].x - points[j-1].x, points[j].y - points[j-1].y))
      for (const [j, p] of points.entries()) at(wires[i].at(lengths[j] / lengths.at(-1)), project(p))
    }
  }
})

test('Góc nhìn mặc định chứa cả đường viền sàn sau khi đổi cỡ', () => {
  for (const {title, plan} of scenes) {
    const zones = new Set(plan.zones?.flatMap(z => z.ids))
    if (!zones.size) continue
    const corners = plan.sites.filter(s => zones.has(s.id)).flatMap(zoneCorners)
    assert(corners.length, title)
    for (const [width, height] of [[312, 254], [796, 476], [1050, 326]]) {
      for (const depth of [false, true]) {
        const frame = layout(plan, width, height, home, depth)
        for (const {x, y} of corners.map(frame.project)) {
          assert(Math.min(x, y, width - x, height - y) >= 2, title + ' · ' + width + '×' + height)
        }
      }
    }
  }
})

test('Chướng ngại vật buộc rẽ và hai chiều có làn tách biệt', () => {
  const sites = ['a','middle','b'].map((id, i) => ({id, x:i*6, y:0, halfWidth:1.5, halfHeight:1.25}))
  const [out, back] = routeLinks(sites, [{from:'a',to:'b'}, {from:'b',to:'a'}])
  assert.equal(out.length, 4)
  assert(Math.abs(out[1].y) > sites[1].halfHeight && Math.abs(back[1].y) > sites[1].halfHeight)
  close(Math.abs(out[1].y - back[1].y), 1)
})
