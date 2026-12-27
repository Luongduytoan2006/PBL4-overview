import assert from 'node:assert/strict'
import test from 'node:test'
import { cache } from '../src/labs/cache.ts'
import { empty } from '../src/labs/empty.ts'

function messages(step) {
  return step.scene.edges.filter(e => e.kind !== 'idle')
    .sort((left, right) => left.at - right.at)
    .map(e => e.from + '>' + e.to)
}

test('Bốn trạng thái của cùng đường tra cứu phân biệt rỗng, thiếu, mất tuyến và mất API', () => {
  const [ok, partial, offline, unavailable] = empty.steps
  for (const step of empty.steps) {
    assert.deepEqual(step.scene.nodes.filter(n => n.model === 'storage').map(n => n.id), ['n1', 'n2', 'n3'])
    assert.equal(messages(step)[0], 'be>coord')
    assert.equal(messages(step).at(-1), 'coord>be')
    assert(!messages(step).some(route => route === 'be>embed'))
  }
  assert.deepEqual(messages(ok).filter(r => r.startsWith('coord>n')), ['coord>n1', 'coord>n2'])
  assert.deepEqual(messages(partial).filter(r => r.startsWith('coord>n')), ['coord>n1'])
  assert(messages(partial).includes('coord>laws'))
  assert.deepEqual(messages(offline), ['be>coord', 'coord>embed', 'embed>coord', 'coord>be'])
  assert.deepEqual(messages(unavailable), ['be>coord', 'coord>be'])
})

test('Chỉ API điều phối L1, L2 và BGE-M3. Khởi động và chờ không tạo yêu cầu', () => {
  const [miss, ram, restart, disk, clock] = cache.steps
  const throughRam = ['coord>embed', 'embed>l1', 'l1>embed']
  const throughDisk = [...throughRam, 'embed>l2', 'l2>embed']
  assert.deepEqual(messages(ram), [...throughRam, 'embed>coord'])
  assert.deepEqual(messages(disk), [...throughDisk, 'embed>l1', 'embed>coord'])
  assert.deepEqual(messages(miss), [...throughDisk, 'embed>gpu', 'gpu>embed', 'embed>l1', 'embed>l2', 'embed>coord'])
  for (const step of [restart, clock]) assert.deepEqual(messages(step), [])
})
