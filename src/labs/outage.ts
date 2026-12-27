import { tr } from '../language.ts'
import type { Scenario, Link, Step } from '../schema.ts'
import { node, edge, metric } from '../diagram/parts.ts'

export const storageIds = ['n1', 'n2', 'n3'] as const
type StorageId = typeof storageIds[number]
export type Outage = Record<StorageId, boolean> & { midflight: boolean; query: number }
const healthy: Outage = { n1: false, n2: false, n3: false, midflight: false, query: 0 }

export const outages = [
  healthy,
  { ...healthy, n2: true, midflight: true },
  { ...healthy, n2: true },
  { ...healthy, n2: true, n3: true },
]

// Three sample queries. The two first clusters share an owner. The last uses a different pair.
export const probeSets = [[10, 4, 15], [11, 5, 10], [12, 6, 11]]
export const primary = (cluster: number) => storageIds[cluster % 3]
const replica = (cluster: number) => storageIds[(cluster + 1) % 3]
export const nodeName = (id: StorageId) => 'Node ' + id.slice(1)
const names = (clusters: number[]) => clusters.map(id => '#' + id).join(' · ')

export function outageStep(input: Outage, index: number): Step {
  const state = { ...healthy, ...input }
  const probes = probeSets[state.query]
  const shared = primary(probes[0])
  const backup = replica(probes[0])
  const retry = state.midflight && state[shared]
  const assignments: Record<StorageId, number[]> = { n1: [], n2: [], n3: [] }
  const missing: number[] = []
  const edges: Link[] = []
  // A single UNAVAILABLE marks this node dead before its next queued call enters SearchOnce.
  if (retry) edges.push(edge('coord', shared, 0, 'error', '#' + probes[0]))
  for (const cluster of probes) {
    const target = [primary(cluster), replica(cluster)].find(id => !state[id])
    if (!target) {
      missing.push(cluster)
      continue
    }
    // Different nodes work in parallel. Each node has one gate for the current query.
    const start = 2 * assignments[target].length + Number(retry && target === backup)
    assignments[target].push(cluster)
    edges.push(edge('coord', target, start, 'request', '#' + cluster), edge(target, 'coord', start + 1, 'response'))
  }

  const active = storageIds.filter(id => !state[id])
  const nodes = storageIds.map((id, i) => {
    const owned = probes.filter(cluster => [primary(cluster), replica(cluster)].includes(id))
    if (!assignments[id].length && !(retry && id === shared)) edges.push(edge('coord', id, 0, 'idle'))
    return node(id, 79, 16 + 34 * i, {
      status: state[id] ? 'down' : 'ok',
      badge: state[id] ? tr('Ngắt', 'Disconnect') : names(assignments[id]) || tr('Dự phòng', 'Replica'),
      detail: tr('Giữ ', 'Holds ') + names(owned) + '. ' + (state[id] ? tr('Đã mất kết nối.', 'Disconnected.')
        : assignments[id].length ? tr('Đang đọc ', 'Reading ') + names(assignments[id]) + '.' : tr('Chưa nhận lệnh đọc ở lượt này.', 'No read requests this round.')),
    })
  })
  const completed = probes.length - missing.length
  const title = !completed ? tr('Tạm dừng tra cứu', 'Search paused')
    : missing.length ? tr('Vẫn tra cứu, có cảnh báo', 'Search continues with a warning')
    : active.length === 1 ? tr('Vẫn đọc đủ 3 cụm', 'All 3 clusters readable')
    : state[shared] ? nodeName(backup) + tr(' nhận hai tuyến', ' handles two routes')
    : tr('Ba lệnh cho ba cụm', 'Three calls for three clusters')
  const targets = active.filter(id => assignments[id].length)
    .map(id => nodeName(id) + tr(' đọc ', ' reads ') + names(assignments[id]) + '.').join(' ')
  const dispatch = retry
    ? nodeName(shared) + tr(' báo UNAVAILABLE ở #', ' reports UNAVAILABLE for #') + probes[0] + tr('. Coordinator đánh dấu node lỗi trước khi gửi #', '. The Coordinator marks the node down before sending #') + probes[1] + '. '
      + (state[backup] ? '' : tr('Hai tuyến chuyển sang ', 'Two routes move to ') + nodeName(backup) + tr(' bằng hai lệnh riêng. ', ' in two separate calls. '))
    : active.length < 3 ? ''
    : tr('Ở lượt đầu, các node đang rảnh và chưa có mẫu độ trễ nên Adaptive chọn bản chính. Hai máy đọc song song. Các lệnh trên cùng máy lần lượt chạy. ', 'At first, all nodes are idle with no latency samples, so Adaptive selects the primaries. Two hosts read in parallel. Reads on the same host run sequentially. ')
  const result = !completed ? tr('Không đọc được cụm nào trong lượt này. Tra cứu trả HTTP 503. Không thể lấy kết quả trực tiếp từ kho sao lưu.', 'No cluster can be read. Search returns HTTP 503. The backup store cannot serve queries directly.')
    : missing.length ? tr(' Cả hai bản của ', ' Both copies of ') + names(missing) + tr(' đều không truy cập được. Tra cứu trả HTTP 200 (isDegraded=true) và cảnh báo “Kết quả có thể chưa đầy đủ”.', ' are unavailable. Search returns HTTP 200 (isDegraded=true) and warns that results may be incomplete.')
    : active.length < 3 ? tr(' Tra cứu trả HTTP 200. Các cụm của câu này đều có phản hồi.', ' Search returns HTTP 200. Every cluster selected for this query responded.') : ''
  return {
    name: [tr('Bình thường', 'Normal'), tr('Đứt giữa lượt', 'Mid-query outage'), tr('Đã cách ly', 'Isolated'), tr('Ngắt hai node', 'Two nodes down')][index],
    title, body: dispatch + targets + result, evidence: 'Mô phỏng',
    source: 'coordinator/Services/Implementations/ScatterGatherEngine.cs',
    note: active.length < 2
      ? tr('Mất kết nối chưa đủ để kết luận mất dữ liệu. Lượt quét tạm dừng khi còn dưới hai node. Nếu kết nối lại và phát hiện hai kho cùng thiếu dữ liệu ngoài dự kiến, hệ thống chuyển sang bảo trì.', 'A disconnect alone does not prove data loss. Scanning pauses with fewer than two nodes. If two stores unexpectedly lack data on reconnection, the system enters maintenance mode.')
      : tr('Mỗi cụm có hai bản. Khi còn thời gian, một tuyến lỗi chỉ thử thêm bản còn đọc được của chính cụm đó. Đổi nơi đọc vẫn giữ nguyên hai đích ghi.', 'Each cluster has two copies. If time permits, a failed route retries only the other readable copy of that cluster. Switching reads preserves both write destinations.'),
    metrics: [metric(tr('Node hoạt động', 'Online nodes'), active.length + ' / 3'), metric(tr('Cụm đọc được', 'Readable clusters'), completed + ' / 3', !completed ? 'red' : missing.length ? 'orange' : 'green'),
      metric(tr('Lệnh gRPC', 'gRPC calls'), String(completed + Number(retry)))],
    scene: { nodes: [node('coord', 21, 50, { badge: names(probes) }), ...nodes], edges,
      zones: [{ ids: [...storageIds], label: tr('Cụm lưu trữ', 'Storage clusters'), tone: 'blue' }] },
  }
}

export const offline: Scenario = {
  id: 'offline', lab: 'offline', title: tr('Khi node mất kết nối', 'When nodes disconnect'),
  summary: tr('Ví dụ này chọn 3 cụm. Hỏi đáp mặc định chọn 8 cụm. Kết quả phụ thuộc vào những cụm còn đọc được.', 'This example selects three clusters. Chat selects eight by default. Results depend on which clusters are still readable.'),
  steps: outages.map(outageStep),
}
