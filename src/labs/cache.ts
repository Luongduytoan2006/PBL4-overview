import { tr } from '../language.ts'
import type { Scenario, Step } from '../schema.ts'
import { edge, metric, node } from '../diagram/parts.ts'

export const queries = {
  A: tr('Đăng ký hộ kinh doanh cần giấy tờ gì?', 'Which documents are needed to register a household business?'),
  B: tr('Hộ kinh doanh có được thuê lao động?', 'Can a household business hire employees?'),
  C: tr('Thủ tục đổi tên hộ kinh doanh?', 'How do I rename a household business?'),
  D: tr('Nộp đơn đăng ký tại đâu?', 'Where do I submit my application?'),
}

export type Key = keyof typeof queries
type Item = { key: Key; expires: number; frequency: number }
export type CacheAction = Key | 'restart' | '10m' | '24h'
export interface CacheState {
  now: number
  l1: Item[]
  l2: Item[]
  result: 'MISS' | 'RAM' | 'DISK' | 'CLOCK' | 'RESTART'
  key?: Key
  calls: number
  info: string
}
const initial: CacheState = { now: 0, l1: [], l2: [], result: 'CLOCK', calls: 0, info: '' }
const lifetime = 24 * 60

// Oldest first within a tier. L2 ties prefer the least recently accessed on disk.
export function runCache(state: CacheState, action: CacheAction): CacheState {
  if (action === 'restart') {
    return { ...state, key: undefined, l1: [], result: 'RESTART', info: tr('Khởi động lại Embedding Service làm trống RAM. SQLite vẫn giữ vector còn hạn trên cùng ổ đĩa. Hãy thử lại một câu đã hỏi.', 'Restarting the Embedding Service clears RAM. SQLite retains unexpired vectors on the same disk. Try a previous question again.') }
  }
  if (action === '10m' || action === '24h') {
    const now = state.now + (action === '10m' ? 10 : lifetime)
    const l1 = state.l1.filter(item => item.expires > now)
    const l2 = state.l2.filter(item => item.expires > now)
    return { ...state, now, l1, l2, key: undefined, result: 'CLOCK',
      info: tr(
        `Sau ${action === '10m' ? '10 phút' : '24 giờ'}, ${state.l1.length - l1.length} mục L1 và ${state.l2.length - l2.length} mục L2 đã hết hạn. Chọn một câu để thử lại.`,
        `After ${action === '10m' ? '10 minutes' : '24 hours'}, expired entries in L1 and L2 total ${state.l1.length - l1.length} and ${state.l2.length - l2.length} respectively. Try another question.`
      ) }
  }

  const key = action
  const hot = state.l1.find(item => item.key === key)
  const l1 = state.l1.filter(item => item.key !== key)
  if (hot) {
    return { ...state, key, l1: [...l1, hot], result: 'RAM',
      info: `${tr('API trả vector', 'The API returns vector')} ${key} ${tr('ngay từ RAM và đánh dấu vừa dùng. Lượt này bỏ qua SQLite và BGE-M3. Thời điểm hết hạn giữ nguyên.', 'directly from RAM and marks it as recently used. This skips SQLite and BGE-M3. The expiration time stays the same.')}` }
  }

  const disk = state.l2.find(item => item.key === key)
  const l2 = state.l2.filter(item => item.key !== key)
  let info = disk ? `${tr('API tìm thấy', 'The API finds')} ${key} ${tr('trong SQLite, tăng số lần dùng và đưa vector vào RAM. BGE-M3 không cần tính lại.', 'in SQLite, increments the usage counter and loads the vector into RAM. BGE-M3 skips computation.')}`
    : `${tr('RAM và SQLite đều thiếu', 'Neither RAM nor SQLite contains')} ${key}${tr('. API chuyển câu hỏi cho worker BGE-M3 rồi lưu vector nhận được vào RAM và SQLite trước khi trả về Coordinator.', '. The API forwards the question to the BGE-M3 worker and stores the vector in RAM and SQLite before returning it to the Coordinator.')}`
  if (l1.length >= 2) info += ` ${tr('L1 đẩy', 'L1 evicts')} ${l1.shift()!.key} ${tr('ra vì lâu nhất chưa dùng.', 'as the least recently used entry.')}`
  const expires = disk?.expires ?? state.now + lifetime
  l2.push({ key, frequency: (disk?.frequency ?? 0) + 1, expires })
  if (l2.length > 3) {
    const victim = l2.reduce((a, b) => a.frequency <= b.frequency ? a : b)
    l2.splice(l2.indexOf(victim), 1)
    info += ` ${tr('L2 loại', 'L2 evicts')} ${victim.key} ${tr('theo LFU, ưu tiên loại mục cũ hơn khi bằng tần suất.', 'by LFU, breaking ties by age.')}`
  }
  l1.push({ key, frequency: 1, expires: Math.min(state.now + 10, expires) })
  return { ...state, l1, l2, key, info, calls: state.calls + Number(!disk), result: disk ? 'DISK' : 'MISS' }
}

const script: CacheAction[] = ['A', 'A', 'restart', 'A', '24h', 'A']
export const cacheSamples = script.map((_, i) => script.slice(0, i + 1).reduce(runCache, initial))

export function cacheStep(s: CacheState, index: number): Step {
  const { result, calls, key, l1, l2 } = s
  const miss = result === 'MISS'
  const disk = result === 'DISK'
  const lookup = result === 'RAM' || miss || disk
  const title = { MISS: tr('MISS · Cần tính vector', 'MISS · Compute vector'), RAM: tr('RAM · Trúng L1', 'RAM · L1 hit'), DISK: tr('DISK · Đọc từ L2', 'DISK · L2 hit'), RESTART: tr('Mở lại dịch vụ', 'Service restarted'), CLOCK: tr('Đồng hồ đã chạy tiếp', 'Clock advanced') }
  const edges = [edge('coord', 'embed', 0, lookup ? 'request' : 'idle')]
  function visit(id: 'l1' | 'l2' | 'gpu', at: number, active: boolean) {
    edges.push(edge('embed', id, at, active ? 'request' : 'idle'))
    if (active) edges.push(edge(id, 'embed', at + 1, 'response'))
  }
  visit('l1', 1, lookup)
  visit('l2', 3, miss || disk)
  visit('gpu', 5, miss)
  if (miss) edges.push(edge('embed', 'l1', 7, 'write'), edge('embed', 'l2', 8, 'write'))
  if (disk) edges.push(edge('embed', 'l1', 5, 'write'))
  if (lookup) edges.push(edge('embed', 'coord', miss ? 9 : disk ? 6 : 3, 'response'))
  const notes = {
    MISS: tr('Các câu trùng đang xử lý có thể dùng chung một lần tính. Bộ gom lô đợi tối đa 25 ms và nhận tối đa 32 câu hỏi mỗi lô.', 'Identical requests in progress can share one computation. The batcher waits up to 25 ms and groups up to 32 questions.'),
    RAM: tr('L1 giữ tối đa 2.000 mục trong 10 phút theo cấu hình mặc định. Khi đầy, L1 loại mục lâu nhất chưa dùng (LRU).', 'By default L1 keeps up to 2,000 entries for ten minutes. When full, it evicts the least recently used entry (LRU).'),
    DISK: tr('L2 mặc định giữ tối đa 65.536 mục trong 24 giờ. Khi đầy, SQLite ưu tiên loại mục ít dùng (LFU). L1 chỉ giữ đến hạn còn lại của L2.', 'L2 holds up to 65,536 entries for 24 hours by default. SQLite evicts the least frequently used (LFU) entries first. L1 respects the remaining lifetime in L2.'),
    RESTART: tr('Nếu chỉ worker BGE-M3 dừng, API còn hoạt động có thể phục vụ các lượt trúng cache đã xác minh. Khi thiếu vector, cần worker sẵn sàng.', 'If only the BGE-M3 worker stops, the API can still serve verified cache hits. A miss needs a running worker.'),
    CLOCK: tr('L1 có hạn 10 phút, L2 có hạn 24 giờ. Đọc lại không gia hạn. Bộ đệm chỉ lưu vector câu hỏi, tra cứu văn bản luật vẫn phải chạy.', 'L1 expires after ten minutes and L2 after 24 hours. Reads do not extend those deadlines. Only question vectors are cached, so the text search still runs.'),
  }
  return {
    name: [tr('Lần đầu', 'First query'), tr('Hỏi lại', 'Ask again'), tr('Khởi động lại', 'Restart'), tr('Đọc đĩa', 'Read disk'), tr('Hết hạn', 'Expired'), tr('Tính lại', 'Recompute')][index],
    title: title[result], body: s.info, evidence: 'Mô phỏng', example: key ? key + ' · ' + queries[key] : undefined,
    source: 'embedding-service/src/Services/EmbeddingCache.cs',
    note: notes[result],
    metrics: [
      metric(tr('Thời gian', 'Time'), '+' + Math.floor(s.now / 60) + 'h ' + (s.now % 60) + 'm'),
      metric(tr('Tổng lượt GPU', 'GPU calls'), String(calls), 'purple'),
      metric(tr('Kết quả', 'Result'), lookup ? result : tr('Chờ hỏi', 'Ask a question'), miss ? 'orange' : 'green'),
    ],
    scene: {
      nodes: [
        node('coord', 12, 50),
        node('embed', 48, 50, { label: 'API gRPC', badge: lookup ? key : tr('Chờ', 'Waiting') }),
        node('l1', 84, 10, { badge: l1.map(v => v.key).join(' · ') || tr('Trống', 'Empty'), tone: result === 'RAM' ? 'green' : 'teal' }),
        node('l2', 84, 50, { badge: l2.map(v => v.key + '×' + v.frequency).join('  ') || tr('Trống', 'Empty') }),
        node('gpu', 84, 90, { status: miss ? 'ok' : 'muted', badge: miss ? tr('Tính vector', 'Embed') : tr('Nghỉ', 'Idle') }),
      ],
      edges,
      zones: [{ label: 'Embedding Service', ids: ['embed', 'l1', 'l2', 'gpu'], tone: 'purple' }],
    },
  }
}

export const cache: Scenario = {
  id: 'cache', lab: 'cache', title: tr('Thử bộ nhớ đệm', 'Explore caching'),
  summary: tr('Theo dõi một vector qua RAM và SQLite. Mô phỏng thu nhỏ còn 2 chỗ ở L1 và 3 chỗ ở L2.', 'Follow one vector through RAM and SQLite. The simulation uses two L1 slots and three L2 slots.'),
  steps: cacheSamples.map(cacheStep),
}
