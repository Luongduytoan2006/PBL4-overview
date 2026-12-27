import { tr } from '../language.ts'
import type { Scenario, Step, Unit } from '../schema.ts'
import { node, edge, metric } from '../diagram/parts.ts'

export function preferReplica(primary: number, replica: number, capacity = 4) {
  return 2 * primary >= capacity && replica < primary
}

export const healthCases = {
  ready: tr('Cả hai sẵn sàng', 'Both ready'),
  cold: tr('Chưa đủ mẫu độ trễ trong 30 giây', 'Too few latency samples within 30 seconds'),
  stale: tr('Heartbeat cũ hơn 6 giây', 'Heartbeat older than 6 seconds'),
  primaryDown: tr('A không đọc được', 'A unreadable'),
  replicaDown: tr('B không đọc được', 'B unreadable'),
  bothDown: tr('Mất cả hai bản', 'Both copies lost'),
}
export interface RouteSettings {
  primary: number
  replica: number
  adaptive: boolean
  health: keyof typeof healthCases
  baseA: number
  baseB: number
  perRpc: number
}

const defaults: RouteSettings = {
  primary: 6, replica: 3, adaptive: true, health: 'ready',
  baseA: 12, baseB: 12, perRpc: 4,
}
export const routeSamples: RouteSettings[] = [
  defaults,
  { ...defaults, primary: 1, replica: 0 },
  { ...defaults, primary: 2, replica: 1, health: 'cold' },
  { ...defaults, primary: 3, replica: 3, baseA: 36 },
]

export function compareRoutes({ primary: p, replica: r, health, baseA, baseB, perRpc }: RouteSettings) {
  const a = health === 'primaryDown' || health === 'bothDown' ? null : baseA + p * perRpc
  const b = health === 'replicaDown' || health === 'bothDown' ? null : baseB + r * perRpc
  const primary = a === null ? (b === null ? null : 'n3') : 'n2'
  // One cluster, so no prior assignments. Use the simulated times as the two recent samples.
  const delta = health === 'ready' && a !== null && b !== null
    ? 75 * (p-r) / (p+r+2) + 25 * (a-b) / (a+b) : null
  const takeReplica = delta !== null ? delta > 0 : health === 'cold' && preferReplica(p, r)
  const adaptive = takeReplica ? 'n3' : primary
  const time = (id: string | null) => id === 'n2' ? a : id === 'n3' ? b : null
  return { a, b, primary, adaptive, time, delta }
}

export function routeStep(settings: RouteSettings, index: number): Step {
  const { primary: p, replica: r, adaptive, health } = settings
  const result = compareRoutes(settings)
  const pick = adaptive ? result.adaptive : result.primary
  const reason = !pick ? tr('Cả hai bản của cụm #10 đều không đọc được. Nếu chỉ hỏi cụm này, API trả 503.', 'Both copies of cluster #10 are unreadable. A query for this cluster alone returns HTTP 503.')
    : result.a === null ? tr('A không đọc được. Cả hai chính sách đều chuyển sang B để giữ tuyến cho cụm #10.', 'A is unreadable. Both policies switch to B to keep cluster #10 available.')
    : result.b === null ? tr('B không đọc được nên chỉ A có thể phục vụ cụm #10.', 'B is unreadable, so only A can serve cluster #10.')
    : !adaptive ? tr('Primary giữ A khi bản chính còn đọc được, dù B có ít RPC hơn.', 'Primary keeps A while it is readable, even when B has fewer RPCs.')
    : health === 'stale' ? tr('Heartbeat cũ hơn 6 giây. Cả hai vẫn đọc được nhưng Adaptive giữ A vì số liệu tải đã cũ.', 'The heartbeat is more than 6 seconds old. Both copies remain readable, but Adaptive keeps A because the load data is stale.')
    : health === 'cold' ? tr('Chưa đủ mẫu tìm kiếm trong 30 giây. Chỉ chuyển sang B khi A có từ 2 RPC và B ít bận hơn.', 'Too few search samples in the last 30 seconds. Switch to B only when A has at least 2 RPCs and B is less busy.')
    : result.delta === 0 ? tr('Hai bản có cùng điểm. Adaptive giữ bản chính A.', 'The copies have equal scores. Adaptive keeps primary A.')
    : `${tr('Adaptive chọn', 'Adaptive selects')} ${pick === 'n3' ? 'B' : 'A'} ${tr('vì điểm thấp hơn khi tính 75% tải và 25% độ trễ. A có', 'because it has a lower score with load weighted at 75% and latency at 25%. A has')} ${p} RPC, ${result.a} ${tr('ms. B có', 'ms. B has')} ${r} RPC, ${result.b} ms.`
  const owner = (isReplica: boolean): Unit => {
    const load = isReplica ? r : p
    const id = isReplica ? 'n3' : 'n2'
    const ms = result.time(id)
    return node(id, 79, isReplica ? 84 : 50, {
      label: isReplica ? 'B · Node 3' : 'A · Node 2',
      badge: ms === null ? tr('Mất kết nối', 'Disconnected') : load + ' RPC · ' + ms + ' ms',
      status: ms === null ? 'down' : load >= 4 ? 'busy' : 'ok',
      load: ms === null ? 0 : Math.min(100, load * 25),
      tone: pick === id ? 'green' : 'blue',
    })
  }
  const target = !pick ? tr('Thiếu tuyến', 'No route') : pick === 'n3' ? 'Node 3' : 'Node 2'
  return {
    name: [tr('A bận', 'A busy'), tr('Ít tải', 'Low load'), tr('Thiếu mẫu', 'Too few samples'), tr('Bằng tải', 'Equal load')][index],
    title: pick ? tr('Đọc từ ', 'Read from ') + target : tr('Không còn bản đọc', 'No readable copy'),
    body: reason,
    evidence: 'Mô phỏng', source: 'coordinator/Services/Implementations/ReadRouting.cs',
    note: tr('Mỗi đích được cộng một RPC dự kiến và số cụm đã giao trong lượt này. Với cụm #10 minh họa, số đã giao bằng 0. Hệ thống thật đo thời gian tìm trên từng node, gồm cả thời gian qua mạng.', 'Each destination counts one proposed RPC plus the clusters already assigned in this query. For cluster #10 in this example, none have been assigned yet. The real system measures each node’s search time, including network latency.'),
    metrics: [metric(tr('Chính sách', 'Policy'), adaptive ? 'Adaptive' : 'Primary'),
      metric(health === 'cold' ? tr('Ngưỡng tải', 'Load threshold') : tr('Tải / độ trễ', 'Load / latency'),
        !adaptive ? tr('Không áp dụng', 'Not applicable') : health === 'cold' ? '2 RPC' : result.delta === null ? '—' : '75% / 25%'),
      metric(tr('Đích đọc', 'Read target'), target, pick ? 'green' : 'red')],
    scene: {
      nodes: [node('coord', 21, 50, { badge: tr('Cụm #10', 'Cluster #10') }),
        node('n1', 79, 16, { badge: tr('Không giữ #10', 'No copy of #10'), status: 'muted' }), owner(false), owner(true)],
      edges: [edge('coord', 'n1', 0, 'idle'), edge('coord', 'n2', 0, pick === 'n2' ? 'request' : 'idle'),
        edge('coord', 'n3', 0, pick === 'n3' ? 'request' : 'idle'), ...(pick ? [edge(pick, 'coord', 1, 'response')] : [])],
    },
  }
}

export const routing: Scenario = {
  id: 'routing', lab: 'routing', title: tr('Chọn bản đọc theo tải', 'Choose a replica by load'),
  summary: tr('So sánh Adaptive và Primary trên cụm #10 với tải và độ trễ giả lập.', 'Compare Adaptive and Primary on cluster #10 with simulated load and latency.'),
  steps: routeSamples.map(routeStep),
}

export { offline, outageStep } from './outage.ts'
