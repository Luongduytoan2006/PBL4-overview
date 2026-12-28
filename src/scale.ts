import { tr } from './language.ts'
import { parallelPath } from './diagram/paths.ts'
import type { Link, Scene, Unit, ViewMode } from './schema.ts'
import { node } from './diagram/parts.ts'
import { machinesByHost, scaleDepth } from './scaleDepth.ts'

export const cases = {
  query: {
    label: tr('Câu hỏi mới', 'New question'),
    description: tr('Backend kiểm tra tài khoản trong DB ứng dụng. Coordinator đọc song song N1, N3 và N5, gộp kết quả rồi tra kho luật theo ID.', 'The backend checks the account in the application database. The Coordinator searches N1, N3 and N5 in parallel, merges results and fetches legal text by ID.'),
  },
  frontend: {
    label: tr('Tải giao diện', 'Load interface'),
    description: tr('Cloudflare CDN gửi các tệp Frontend đến trình duyệt. Khi bạn tra cứu, trình duyệt gọi thẳng bộ cân bằng tải API.', 'Cloudflare CDN serves the frontend files to the browser. Search requests go directly to the API load balancer.'),
  },
  cache: {
    label: tr('Hỏi lại', 'Ask again'),
    description: tr('Embedding 1 trả vector từ RAM. Coordinator 2 vẫn tìm kiếm trên N2, N3 và N5.', 'Embedding 1 returns a cached vector. Coordinator 2 still searches N2, N3 and N5.'),
  },
  embedding: {
    label: tr('Embedding 1 dừng', 'Embedding 1 down'),
    description: tr('Bộ cân bằng tải gRPC chuyển câu hỏi sang Embedding 2. Máy này có bộ đệm riêng, nên có thể phải chạy lại BGE-M3.', 'The gRPC load balancer routes this request to Embedding 2. Its separate cache may miss and require another run of BGE-M3.'),
  },
  replica: {
    label: tr('N5 dừng', 'N5 down'),
    description: tr('N5 dừng nên Coordinator đọc C10 từ N6. N1 và N3 vẫn phục vụ hai cụm còn lại.', 'When N5 stops, the Coordinator reads C10 from N6. N1 and N3 still serve the other two clusters.'),
  },
  host: {
    label: tr('EC2 1 dừng', 'EC2 1 down'),
    description: tr('EC2 2 tiếp nhận tra cứu. N2 thay N1 để đọc C0, còn N3 và N5 tiếp tục phục vụ.', 'EC2 2 takes over. N2 replaces N1 for C0, while N3 and N5 continue serving reads.'),
  },
  backup: {
    label: tr('Sao lưu', 'Backup'),
    description: tr('Ví dụ cụm C10. Hệ thống đối chiếu N5 và N6, lưu một vector cho mỗi ID cùng vị trí cả hai bản. Kho còn giữ DB luật và tâm cụm.', 'For C10, the system compares N5 and N6, then stores one vector per ID and both locations. It also archives the law database and centroids.'),
  },
}
export type Scenario = keyof typeof cases

const servers = [1, 2]
const encoders = [1, 2, 3]
const stores = [1, 2, 3, 4, 5, 6]
// Three example clusters, each with two replicas in different availability zones.
const replicas = [
  {cluster: 'C0', nodes: ['n1', 'n2']},
  {cluster: 'C2', nodes: ['n3', 'n4']},
  {cluster: 'C10', nodes: ['n5', 'n6']},
]
const failures: Partial<Record<Scenario, string[]>> = {replica: ['n5'], embedding: ['embed1'], host: machinesByHost[0]}
// Five horizontal tiers in a 1000 x 600 plan. The 3D camera has its own layout.
const machines: Unit[] = [
  node('client', 500, 60, {detail: tr('Trình duyệt chạy Frontend và gửi câu hỏi qua HTTPS. Người dùng nhận kết quả qua Backend.', 'The browser runs the frontend and sends questions over HTTPS. The backend returns the results.')}),
  node('fe', 210, 60, {id: 'cdn', label: 'Cloudflare CDN', badge: 'Frontend',
    detail: tr('CDN chỉ phân phối các tệp tĩnh như HTML, CSS và JavaScript. Trình duyệt không gửi câu hỏi qua CDN này.', 'The CDN serves static HTML, CSS and JavaScript. Questions go directly to the API.')}),
  node('router', 500, 120, {id: 'api-lb', label: 'ALB API', tone: 'teal',
    detail: tr('Đầu vào HTTPS công khai. Application Load Balancer (ALB) chọn một trong hai Backend còn phục vụ.', 'Public HTTPS endpoint. The Application Load Balancer (ALB) picks an available backend.')}),
  ...servers.map(i => node('be', i === 1 ? 305 : 695, 180, {id: 'be' + i, label: 'Backend ' + i})),
  node('appdb', 904, 180, {detail: tr('Hai Backend dùng chung PostgreSQL. Sau khi kiểm tra JWT, Backend đọc vai trò và trạng thái tài khoản trong bảng users trước khi cho phép tra cứu.', 'Both backends share PostgreSQL. After verifying the JWT, the backend checks the current role and account status in the users table before allowing the search.')}),
  node('llm', 96, 180),
  node('router', 500, 240, {id: 'internal-lb', label: tr('ALB nội bộ', 'Internal ALB'), tone: 'teal',
    detail: tr('Bộ cân bằng tải trong mạng riêng chọn một Coordinator cho mỗi yêu cầu của Backend.', 'A private load balancer selects a Coordinator for each backend request.')}),
  ...servers.map(i => node('coord', i === 1 ? 305 : 695, 300, {id: 'coord' + i, label: 'Coordinator ' + i,
    detail: tr('Coordinator lấy vector, chọn bản đọc của từng cụm và tra nội dung từ kho luật.', 'The Coordinator obtains a vector, chooses a replica per cluster and fetches legal text.')})),
  node('vault', 923, 420, {detail: tr('Kho độc lập với ba EC2. Một bộ gồm DB luật, tâm cụm và dữ liệu của cả sáu node. Giữ năm mốc đã xác minh. DB ứng dụng được quản lý riêng.', 'The archive is independent of the three EC2 hosts. A backup includes the law database, centroids and all six stores. Five verified backups are retained. The application database is managed separately.')}),
  node('laws', 500, 300, {detail: tr('Amazon RDS for PostgreSQL giữ văn bản luật. Coordinator tra nội dung theo ID do các node lưu trữ trả về.', 'Amazon RDS for PostgreSQL stores legal text. The Coordinator fetches passages by the IDs returned by storage nodes.')}),
  node('router', 405, 360, {id: 'grpc-lb', label: 'ALB gRPC', tone: 'teal',
    detail: tr('Bộ cân bằng tải chọn một dịch vụ tạo vector cho từng lời gọi gRPC. Cả ba dịch vụ phải dùng cùng cấu hình mô hình.', 'The load balancer selects an embedding service for each gRPC call. All three services must share a model configuration.')}),
  ...encoders.map(i => node('embed', 120 + (i - 1) * 285, 420, {id: 'embed' + i, label: 'Embedding ' + i,
    detail: tr('Mỗi dịch vụ có L1 trong RAM, L2 trên SQLite và worker Python riêng. Nếu cả hai tầng đều thiếu vector, worker chạy BGE-M3 trên GPU.', 'Each service has its own L1 in RAM, L2 in SQLite and Python worker. If both caches miss, the worker runs BGE-M3 on the GPU.')})),
  ...stores.map((i, index) => node('n1', 90 + index * 164, 540, {
    id: 'n' + i, label: 'N' + i,
    detail: tr('Mỗi cụm có hai bản ở hai vùng khác nhau. Coordinator chọn một bản để đọc.', 'Each cluster has two replicas in separate zones. The Coordinator selects one to read.'),
  })),
]

export type Phase = {at: number; kind: 'request' | 'response' | 'write'}

export function scalePhases(scenario: Scenario): Phase[] {
  if (scenario === 'backup') return [{at: 0, kind: 'write'}]
  if (scenario === 'frontend') return [{at: 0, kind: 'response'}]
  // Check the account first. Wait for the embedding and all reads before fetching the text.
  const send = (at: number): Phase => ({at, kind: 'request'})
  const reply = (at: number): Phase => ({at, kind: 'response'})
  return [
    send(0), send(1), send(2), reply(2), send(3), send(4), send(5), send(6), reply(6), reply(5),
    send(7), reply(7), send(8), reply(8), reply(4), reply(3), reply(1), reply(0),
  ]
}

// Separate the two directions along the same elbows, even on a rotated 3D floor.
export function scaleLanes(edge: Link, phase: Phase, gap: number): Link[] {
  if (edge.kind === 'idle') return [edge]
  if (edge.to === 'vault') return [{...edge, kind: 'write'}]
  if (edge.from === 'cdn') return [{...edge, kind: 'response'}]
  const current = edge.at === phase.at
  return [
    {...edge, at: 0, motion: current && phase.kind === 'request',
      path: edge.path && parallelPath(edge.path, gap)},
    {...edge, at: 0, motion: current && phase.kind === 'response', kind: 'response',
      from: edge.to, to: edge.from, path: edge.path && parallelPath([...edge.path].reverse(), gap)},
  ]
}

export function playPhase(scene: Scene, phase: Phase, packetMs: number): Scene {
  const edges = scene.edges.filter(e => e.kind !== 'idle').flatMap(edge => scaleLanes(edge, phase, .52))
  return {...scene, edges, packetMs}
}

export function scaleScene(scenario: Scenario, mode: ViewMode, narrow: boolean): Scene {
  const offline = new Set(failures[scenario])
  const encoder = offline.has('embed1') ? 'embed2' : 'embed1'
  const reads = replicas.map(({nodes}) => nodes.find(id => !offline.has(id) && !(scenario === 'cache' && id === 'n1')))
  const backup = scenario === 'backup'
  const frontend = scenario === 'frontend'
  const query = !frontend && !backup
  const server = scenario === 'cache' || offline.has('be1') ? 2 : 1
  const coordinator = 'coord' + server
  const nodes = machines.map(unit => ({
    ...unit,
    ...(query && unit.model === 'storage' && {badge: replicas.find(r => r.nodes.includes(unit.id))?.cluster}),
    ...(query && unit.id === encoder && {badge: scenario === 'cache' ? tr('Trúng L1', 'L1 hit') : 'BGE-M3'}),
    ...(backup && (unit.id === 'n5' || unit.id === 'n6') && {badge: tr('Đối chiếu C10', 'Verify C10')}),
    ...(offline.has(unit.id) && {status: 'down' as const, badge: tr('Đã ngắt', 'Offline')}),
  }))
  const edges: Scene['edges'] = []
  function link(from: string, to: string, at: number, active: boolean) {
    edges.push({from, to, at: active ? at : 0, direct: true, kind: active ? 'request' : 'idle'})
  }
  link('cdn', 'client', 0, frontend)
  link('client', 'api-lb', 0, query)
  for (const i of servers) {
    const active = query && i === server
    link('api-lb', 'be' + i, 1, active)
    link('be' + i, 'internal-lb', 3, active)
    link('internal-lb', 'coord' + i, 4, active)
  }
  link('be' + server, 'llm', 0, false)
  link('be' + server, 'appdb', 2, query)
  link(coordinator, 'grpc-lb', 5, query)
  for (const i of encoders) link('grpc-lb', 'embed' + i, 6, query && encoder === 'embed' + i)
  for (const i of stores) link(coordinator, 'n' + i, 7, query && reads.includes('n' + i))
  link(coordinator, 'laws', 8, query)
  if (backup) {
    // Show the inputs for one cluster. These arrows indicate data flow, not RPCs.
    for (const source of ['laws', 'n5', 'n6']) link(source, 'vault', 0, true)
  }
  const scene: Scene = {nodes, edges, zones: [{label: 'Storage', ids: stores.map(i => 'n' + i), tone: 'blue'}]}
  return mode === '3d' ? scaleDepth(scene, narrow) : scene
}
