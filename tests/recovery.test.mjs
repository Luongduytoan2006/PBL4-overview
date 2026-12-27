import test from 'node:test'
import assert from 'node:assert/strict'
import { backup } from '../src/labs/backup.ts'
import { scan, scanStep } from '../src/labs/scan.ts'
import { recovery, recoveryCases } from '../src/labs/recovery.ts'
import { floorPlan, home, layout } from '../src/diagram/geometry.ts'
import { tracks } from '../src/diagram/tracks.ts'

const cases = new Map(recoveryCases.flat().map(item => [item.id, item.step]))
const calls = id => cases.get(id).scene.edges.filter(e => e.kind !== 'idle')

test('Quét sâu · xem trước không ghi, sửa một bản sai đã xác minh, chỉ dọn bản dư theo lịch', () => {
  const writes = step => step.scene.edges.filter(e => e.kind === 'write').map(e => e.to)
  assert.deepEqual(scan.steps.map((_, i) => writes(scanStep(i, 'preview'))), [[], [], [], [], []])
  assert.deepEqual(scan.steps.map((_, i) => writes(scanStep(i, 'manual'))), [[], ['n2'], [], ['n2'], []])
  assert.deepEqual(scan.steps.map(writes), [[], ['n2'], [], ['n2'], ['n1']])
  for (const index of [1, 3, 4]) assert.match(scanStep(index, 'manual').body, /ID minh họa 900002/)
  for (const mode of ['manual', 'schedule']) {
    const path = scanStep(1, mode).scene.edges.slice(-4).map(e => [e.from, e.to])
    assert.deepEqual(path, [['n3','coord'], ['coord','n2'], ['coord','n2'], ['n2','coord']])
    assert.equal(scanStep(2, mode).metrics.at(-1).value, 'Bảo trì')
    const fixed = scanStep(3, mode)
    assert.equal(fixed.metrics.at(-1).value, '1 bản')
    assert.match(fixed.source, /Corruption/)
    assert.deepEqual(fixed.scene.edges.slice(-4).map(e => [e.from, e.to]), path)
  }
})
const writes = id => calls(id).filter(e => e.kind === 'write').map(e => e.to)

test('Backup · sao lưu đủ kho, bù đúng hai đích và dừng ghi khi SHA lệch', () => {
  const [snapshot, rotation, repair, replay, mismatch, restore] = backup.steps
  const targets = step => step.scene.edges.filter(e => e.kind === 'write').map(e => e.to)
  assert.deepEqual(snapshot.scene.edges.filter(e => e.to === 'job').map(e => e.from), ['laws', 'n1', 'n2', 'n3'])
  assert.deepEqual(targets(rotation), ['temp', 'vault'])
  assert.deepEqual(targets(repair), ['n2', 'n3'])
  assert.deepEqual(targets(replay), ['n2', 'n3'])
  assert.match(replay.body, /8 đoạn.*SHA-256/)
  assert.match(replay.body, /ID minh họa 900002/)
  assert.deepEqual(replay.scene.edges.slice(0, 6).map(e => e.to), ['vault', 'coord', 'laws', 'coord', 'embed', 'coord'])
  assert.deepEqual(targets(mismatch), [])
  assert.deepEqual(targets(restore), ['laws', 'n1', 'n2', 'n3'])
  assert.deepEqual(restore.metrics.map(m => m.value), ['Admin', 'Bộ 5', 'Bảo trì'])
  assert(backup.steps.every(s => s.evidence === 'Mô phỏng' && s.scene.nodes.some(n => n.id === 'vault')))
})

test('Recovery · mặc định đối chiếu ID rồi kiểm tra bản chép với nguồn', () => {
  const [start, compare, copy, reopen] = recovery.steps
  assert.match(start.body, /Node 3/)
  assert.match(compare.body, /900001.*900002/)
  assert.match(copy.body, /Node 3.*Node 2.*đọc lại/)
  assert.match(reopen.body, /UUID/)
  for (const step of recovery.steps)
    assert.doesNotMatch(step.body + step.note, /kho ghim|đã ghim|SHA-256|snapshot_epoch/i)
  for (const id of ['marker', 'existing', 'locked', 'source', 'save'])
    assert.match(cases.get(id).body + cases.get(id).note, /ghim/i, id)
})

test('Recovery · mỗi ví dụ là mô phỏng có nguồn, giữ đúng bốn bước gốc', () => {
  assert.equal(cases.size, 16)
  assert.deepEqual(recovery.steps, recoveryCases.map(group => group[0].step))
  for (const [id, step] of cases) {
    assert.equal(step.evidence, 'Mô phỏng')
    assert.match(step.source, /^(frontend|backend|coordinator|embedding-service|storage-node|scripts|docs)\/[\w./-]+$/)
    const ids = new Set(step.scene.nodes.map(n => n.id))
    assert.equal(ids.size, step.scene.nodes.length)
    assert(!ids.has('gpu'))
    assert(step.scene.edges.every(e => ids.has(e.from) && ids.has(e.to) && e.from !== e.to), id)
    if (id !== 'ready') assert(!step.scene.nodes.some(n => n.id === 'n2' && n.tone === 'green'))
  }
})

test('Recovery · không ghi khi kiểm thử, sai kho, khóa quá hạn hoặc bản nguồn đáng ngờ', () => {
  for (const id of ['dry', 'existing', 'marker', 'locked', 'missing', 'source', 'changed']) {
    assert.deepEqual(writes(id), [], id)
    assert(cases.get(id).scene.nodes.some(n => n.id === 'n2' && n.status === 'repair'))
  }
  assert(!calls('dry').some(e => e.to === 'n3'))
  assert(!calls('marker').some(e => e.to === 'n2'))
  assert(!calls('locked').some(e => e.to === 'n2'))
  assert.match(cases.get('legacy').body, /mặc định tắt/)
  assert.match(cases.get('pinned').note, /snapshot_epoch/)
})

test('Recovery · xác nhận ghi vẫn cần đọc lại và kiểm trạng thái trước khi mở tuyến', () => {
  for (const id of ['copied', 'target']) {
    assert.deepEqual(writes(id), ['n2'])
    const copy = calls(id)
    const afterWrite = copy.slice(copy.findIndex(e => e.kind === 'write') + 1)
    assert.deepEqual(afterWrite.map(e => e.kind), ['response', 'request', id === 'target' ? 'error' : 'response'])
    assert.deepEqual(afterWrite.map(e => e.to), ['coord', 'n2', 'coord'])
  }
  assert.deepEqual(writes('save'), ['state'])
  assert(!calls('save').some(e => e.to === 'n2'))
  assert.deepEqual(calls('ready').map(e => e.to), ['state', 'coord', 'n2', 'coord'])
  assert.deepEqual(writes('cache'), ['l1'])
  assert(cases.get('cache').metrics.some(m => m.value === '503'))
  const remoteCacheCalls = calls('cache').filter(e => e.from === 'coord' || e.to === 'coord')
  assert.deepEqual(remoteCacheCalls.map(e => [e.from, e.to]), [['coord', 'embed'], ['embed', 'coord']])
})

test('Recovery · 2D và 3D chiếu cùng đường vuông góc ở hai cỡ màn hình', () => {
  for (const [id, {scene}] of cases) {
    const plan = floorPlan(scene)
    for (const path of plan.paths) for (const [i, p] of path.slice(1).entries())
      assert((path[i].x === p.x) !== (path[i].y === p.y), id)
    for (const [w, h] of [[360, 283], [767, 407]]) for (const depth of [true, false]) {
      const frame = layout(plan, w, h, home, depth)
      for (const line of tracks(scene, frame)) for (let i = 0; i <= 20; i++) {
        const point = line.at(i / 20)
        assert(point.x >= 0 && point.x <= w && point.y >= 0 && point.y <= h, id)
      }
    }
  }
})
