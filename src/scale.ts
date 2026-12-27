import { tr } from './language.ts'
import type { Scene, Unit, ViewMode } from './schema.ts'
import { node } from './diagram/parts.ts'
import { machinesByHost, scaleDepth } from './scaleDepth.ts'

export const cases = {
  query: {
    label: tr('Câu hỏi mới', 'New question'),
    description: tr('Backend 1 chuyển câu hỏi đến Coordinator 1. Embedding 1 tạo vector. Với cụm C10, Coordinator đọc N5 rồi lấy văn bản từ kho luật.', 'Backend 1 forwards the question to Coordinator 1. Embedding 1 produces a vector. For C10, the Coordinator reads N5 and retrieves the text from the law database.'),
  },
  frontend: {
    label: tr('Tải giao diện', 'Load interface'),
    description: tr('Cloudflare CDN gửi các tệp Frontend đến trình duyệt. Khi bạn tra cứu, trình duyệt gọi thẳng bộ cân bằng tải API.', 'Cloudflare CDN serves the frontend files to the browser. Search requests go directly to the API load balancer.'),
  },
  cache: {
    label: tr('Hỏi lại', 'Ask again'),
    description: tr('Lượt sau qua Backend 2 và Coordinator 2 nhưng vẫn đến Embedding 1. L1 trả vector từ RAM. Coordinator vẫn phải tìm đoạn luật trên N5.', 'The next request goes through Backend 2 and Coordinator 2, but still reaches Embedding 1. L1 returns the vector from RAM. The Coordinator still searches N5.'),
  },
  embedding: {
    label: tr('Embedding 1 dừng', 'Embedding 1 down'),
    description: tr('Bộ cân bằng tải gRPC chuyển câu hỏi sang Embedding 2. Máy này có bộ đệm riêng, nên có thể phải chạy lại BGE-M3.', 'The gRPC load balancer routes this request to Embedding 2. Its separate cache may miss and require another run of BGE-M3.'),
  },
  replica: {
    label: tr('N5 dừng', 'N5 down'),
    description: tr('Cụm C10 có hai bản trên N5 và N6. Khi N5 mất kết nối, Coordinator đọc bản còn lại trên N6. Bốn nút khác không giữ C10.', 'C10 has copies on N5 and N6. When N5 disconnects, the Coordinator reads N6. The other four nodes do not hold C10.'),
  },
  host: {
    label: tr('EC2 1 dừng', 'EC2 1 down'),
    description: tr('EC2 1 dừng kéo theo Backend 1, Coordinator 1, Embedding 1, N1 và N4. Các bộ cân bằng tải chọn EC2 2 cho lượt mới. C10 vẫn đọc được trên N5.', 'Losing EC2 1 takes down Backend 1, Coordinator 1, Embedding 1, N1 and N4. The load balancers choose EC2 2 for a new request. C10 is still available on N5.'),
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
const failures: Partial<Record<Scenario, string[]>> = {replica: ['n5'], embedding: ['embed1'], host: machinesByHost[0]}
// Five horizontal tiers in a 1000 x 600 plan. The 3D camera has its own layout.
const machines: Unit[] = [
  node('client', 500, 60, {detail: tr('Trình duyệt chạy Frontend và gửi câu hỏi qua HTTPS. Người dùng nhận kết quả qua Backend.', 'The browser runs the frontend and sends questions over HTTPS. The backend returns the results.')}),
  node('fe', 210, 60, {id: 'cdn', label: 'Cloudflare CDN', badge: 'Frontend',
    detail: tr('CDN chỉ phân phối các tệp tĩnh như HTML, CSS và JavaScript. Trình duyệt không gửi câu hỏi qua CDN này.', 'The CDN serves static HTML, CSS and JavaScript. Questions go directly to the API.')}),
  node('router', 500, 120, {id: 'api-lb', label: 'ALB API', tone: 'teal',
    detail: tr('Đầu vào HTTPS công khai. Application Load Balancer (ALB) chọn một trong hai Backend còn phục vụ.', 'Public HTTPS endpoint. The Application Load Balancer (ALB) picks an available backend.')}),
  ...servers.map(i => node('be', i === 1 ? 305 : 695, 180, {id: 'be' + i, label: 'Backend ' + i})),
  node('appdb', 904, 180, {detail: tr('Amazon RDS for PostgreSQL lưu tài khoản, phiên đăng nhập và lịch sử trò chuyện. Hai Backend dùng chung kho này.', 'Amazon RDS for PostgreSQL holds accounts, sessions and chats. Both backends share this database.')}),
  node('llm', 96, 180),
  node('router', 500, 240, {id: 'internal-lb', label: tr('ALB nội bộ', 'Internal ALB'), tone: 'teal',
    detail: tr('Bộ cân bằng tải trong mạng riêng chọn một Coordinator cho mỗi yêu cầu của Backend.', 'A private load balancer selects a Coordinator for each backend request.')}),
  ...servers.map(i => node('coord', i === 1 ? 305 : 695, 300, {id: 'coord' + i, label: 'Coordinator ' + i,
    detail: tr('Coordinator lấy vector, chọn bản đọc của từng cụm và tra nội dung từ kho luật. Ví dụ này theo dõi riêng cụm C10.', 'The Coordinator obtains a vector, chooses a replica per cluster and fetches legal text. This example follows C10.')})),
  node('vault', 923, 420, {detail: tr('Kho độc lập với ba EC2. Một bộ gồm DB luật, tâm cụm và dữ liệu của cả sáu node. Giữ năm mốc đã xác minh. DB ứng dụng được quản lý riêng.', 'The archive is independent of the three EC2 hosts. A backup includes the law database, centroids and all six stores. Five verified backups are retained. The application database is managed separately.')}),
  node('laws', 500, 300, {detail: tr('Amazon RDS for PostgreSQL giữ văn bản luật. Coordinator tra nội dung theo ID do các node lưu trữ trả về.', 'Amazon RDS for PostgreSQL stores legal text. The Coordinator fetches passages by the IDs returned by storage nodes.')}),
  node('router', 405, 360, {id: 'grpc-lb', label: 'ALB gRPC', tone: 'teal',
    detail: tr('Bộ cân bằng tải chọn một dịch vụ tạo vector cho từng lời gọi gRPC. Cả ba dịch vụ phải dùng cùng cấu hình mô hình.', 'The load balancer selects an embedding service for each gRPC call. All three services must share a model configuration.')}),
  ...encoders.map(i => node('embed', 120 + (i - 1) * 285, 420, {id: 'embed' + i, label: 'Embedding ' + i,
    detail: tr('Mỗi dịch vụ có L1 trong RAM, L2 trên SQLite và worker Python riêng. Nếu cả hai tầng đều thiếu vector, worker chạy BGE-M3 trên GPU.', 'Each service has its own L1 in RAM, L2 in SQLite and Python worker. If both caches miss, the worker runs BGE-M3 on the GPU.')})),
  ...stores.map((i, index) => node('n1', 90 + index * 164, 540, {
    id: 'n' + i, label: 'N' + i, badge: i >= 5 ? 'C10' : undefined,
    detail: i >= 5 ? tr('Nút lưu trữ này giữ một bản của cụm C10. Mỗi lượt đọc cụm chỉ cần một bản sẵn sàng.', 'This node holds a copy of C10. One available copy is enough for a cluster read.')
      : tr('Nút lưu trữ này phục vụ các cụm khác. Mỗi cụm có hai bản trên hai nút khác nhau.', 'This node serves other clusters. Each cluster has two copies on distinct nodes.'),
  })),
]

export function scaleScene(scenario: Scenario, mode: ViewMode, narrow: boolean): Scene {
  const offline = new Set(failures[scenario])
  const encoder = offline.has('embed1') ? 'embed2' : 'embed1'
  const storage = offline.has('n5') ? 'n6' : 'n5'
  const backup = scenario === 'backup'
  const frontend = scenario === 'frontend'
  const query = !frontend && !backup
  const server = scenario === 'cache' || offline.has('be1') ? 2 : 1
  const coordinator = 'coord' + server
  const nodes = machines.map(unit => ({
    ...unit,
    ...(query && unit.id === encoder && {badge: scenario === 'cache' ? tr('Trúng L1', 'L1 hit') : 'BGE-M3'}),
    ...(backup && (unit.id === 'n5' || unit.id === 'n6') && {badge: tr('Đối chiếu C10', 'Verify C10')}),
    ...(offline.has(unit.id) && {status: 'down' as const, badge: unit.badge === 'C10' ? tr('C10 · Dừng', 'C10 · Down') : tr('Dừng', 'Stop')}),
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
    link('be' + i, 'internal-lb', 2, active)
    link('internal-lb', 'coord' + i, 3, active)
  }
  // Fan out from one Coordinator. Only one holder of C10 receives the read.
  link('be' + server, 'llm', 0, false)
  link('be' + server, 'appdb', 0, false)
  link(coordinator, 'grpc-lb', 4, query)
  for (const i of encoders) link('grpc-lb', 'embed' + i, 5, query && encoder === 'embed' + i)
  for (const i of stores) link(coordinator, 'n' + i, 6, query && storage === 'n' + i)
  link(coordinator, 'laws', 7, query)
  if (backup) {
    // Show the inputs for one cluster. These arrows indicate data flow, not RPCs.
    for (const source of ['laws', 'n5', 'n6']) link(source, 'vault', 0, true)
  }
  return {nodes: mode === '3d' ? scaleDepth(nodes, narrow) : nodes, edges, zones: [{label: 'Storage', ids: stores.map(i => 'n' + i), tone: 'blue'}]}
}
