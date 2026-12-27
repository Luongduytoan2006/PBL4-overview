import { tr } from '../language.ts'
import type { Scenario, Scene } from '../schema.ts'
import { edge, metric, node } from '../diagram/parts.ts'

// One request, four possible outcomes. The line to a node groups its cluster RPCs.
function searchScene(outcome: 'empty' | 'partial' | 'offline' | 'embedding'): Scene {
  const blocked = outcome === 'embedding'
  const partial = outcome === 'partial'
  const failed = blocked || outcome === 'offline'
  const edges = [edge('be', 'coord', 0)]
  if (!blocked) edges.push(edge('coord', 'embed', 1), edge('embed', 'coord', 2, 'response'))
  else edges.push(edge('coord', 'embed', 1, 'idle'))

  const stores = (['n1', 'n2', 'n3'] as const).map((id, i) => {
    const down = outcome === 'offline' || (partial && i > 0)
    const active = !failed && !down && i < 2
    edges.push(edge('coord', id, 3, active ? 'request' : 'idle'))
    if (active) edges.push(edge(id, 'coord', 4, 'response'))
    return node(id, 90, 10 + i * 40, {
      status: down ? 'down' : active ? 'ok' : 'muted',
      badge: down ? tr('Ngắt', 'Disconnect') : !active ? tr('Chờ', 'Waiting') : partial ? tr('6 cụm', '6 clusters') : tr('4 cụm', '4 clusters'),
    })
  })
  if (partial) edges.push(edge('coord', 'laws', 5), edge('laws', 'coord', 6, 'response'))
  edges.push(edge('coord', 'be', 7, failed ? 'error' : 'response', failed ? '503' : '200'))
  return {
    nodes: [
      node('be', 8, 50), node('coord', 33, 50),
      node('embed', 58, 10, { status: blocked ? 'down' : 'ok', badge: blocked ? tr('Mất API', 'API down') : 'Vector' }),
      node('laws', 58, 90, { status: partial ? 'ok' : 'muted', badge: partial ? tr('5 đoạn', '5 passages') : tr('Chờ', 'Waiting') }),
      ...stores,
    ],
    edges,
  }
}

const search = 'coordinator/Controllers/SearchController.cs'
export const empty: Scenario = {
  id: 'empty', lab: 'empty', title: tr('Khi tra cứu thiếu kết quả', 'When search returns fewer results'),
  summary: tr('Cùng một yêu cầu tìm 9 đoạn luật. Thay đổi tình trạng dịch vụ để xem kết quả trả về.', 'Request nine legal passages. Change service availability to see how the response changes.'),
  steps: [
    {
      name: tr('Kho rỗng', 'Empty store'), title: tr('Đọc đủ cụm, không có kết quả', 'All clusters reached, no matches'),
      body: tr('Trong kho thử, cả 8 cụm được chọn đều đọc được nhưng chưa có vector. Backend trả HTTP 200 với danh sách rỗng cho người tra cứu.', 'In the test collection all eight selected clusters are readable but contain no vectors. The backend returns HTTP 200 with an empty list.'),
      note: tr('Mỗi đường trên sơ đồ gộp các lượt đọc cùng node. Ở đây Node 1 và Node 2 mỗi bên nhận 4 cụm. Node 3 vẫn sẵn sàng.', 'Each line groups reads on one node. Nodes 1 and 2 each handle four clusters. Node 3 remains available.'),
      evidence: 'Mô phỏng', source: search,
      metrics: [metric('HTTP', '200', 'green'), metric(tr('Cụm đọc được', 'Readable clusters'), '8 / 8'), metric(tr('Đoạn luật', 'Passages'), '0 / 9')],
      scene: searchScene('empty'),
    },
    {
      name: tr('Thiếu cụm', 'Partial coverage'), title: tr('Vẫn tra cứu, có cảnh báo', 'Search continues with a warning'),
      body: tr('Node 2 và Node 3 mất kết nối. Node 1 đọc được 6/8 cụm. Tra cứu trả HTTP 200 với 5/9 đoạn luật và cảnh báo “Kết quả có thể chưa đầy đủ”.', 'Nodes 2 and 3 disconnect. Node 1 can read six of eight clusters. The search returns HTTP 200 with five of nine passages and warns that results may be incomplete.'),
      note: tr('Hỏi đáp cần ít nhất 5 nguồn khác ID đã xác minh và một tuyến đọc thành công. Ví dụ này vừa đủ để tiếp tục và báo hạn chế trên Dashboard. Dưới 5 nguồn thì dừng trước khi gọi LLM.', 'Chat needs at least five verified sources with distinct IDs and one successful read path. This example just meets the minimum and flags a limitation. With fewer than five sources, the backend stops before calling the LLM.'),
      evidence: 'Mô phỏng', source: 'backend/src/modules/chat/source-policy.ts',
      metrics: [metric('HTTP', '200', 'green'), metric(tr('Cụm đọc được', 'Readable clusters'), '6 / 8', 'orange'), metric(tr('Đoạn luật', 'Passages'), '5 / 9', 'orange')],
      scene: searchScene('partial'),
    },
    {
      name: tr('Mất tuyến', 'No routes'), title: tr('Tạm dừng tra cứu', 'Search paused'),
      body: tr('Embedding đã trả vector. Coordinator chọn 8 cụm nhưng cả ba node đều ngắt kết nối. API tra cứu của Coordinator trả 503 NO_AVAILABLE_ROUTES.', 'Embedding returned a vector. The Coordinator selected eight clusters, but all three nodes are offline. Its search API returns 503 NO_AVAILABLE_ROUTES.'),
      note: tr('Backend báo tạm gián đoạn. Kho sao lưu chỉ dùng để phục hồi dữ liệu. Truy vấn phải chờ ít nhất một tuyến đọc hoạt động trở lại.', 'The backend reports a temporary outage. The backup archive is for recovery only. Queries must wait for at least one read path to return.'),
      evidence: 'Mô phỏng', source: search,
      metrics: [metric('HTTP', '503', 'red'), metric(tr('Cụm đọc được', 'Readable clusters'), '0 / 8', 'red'), metric(tr('Đoạn luật', 'Passages'), '—')],
      scene: searchScene('offline'),
    },
    {
      name: tr('Mất API', 'API down'), title: tr('Dừng trước khi chọn cụm', 'Stop before choosing clusters'),
      body: tr('Coordinator đã phát hiện API Embedding mất kết nối. Không lấy được vector từ bộ đệm hay mô hình, Coordinator trả 503. Backend cũng trả 503 cho trình duyệt.', 'The Coordinator has detected an Embedding API outage. It cannot obtain a cached or new vector, so it returns 503. The backend also sends 503 to the browser.'),
      note: tr('Chưa gửi lệnh đọc nào tới Storage. Nếu chỉ worker BGE-M3 dừng, API vẫn có thể trả vector đã lưu khi xác minh được cấu hình mô hình.', 'Storage has received no reads. If only the BGE-M3 worker stops, the API can still serve cached vectors after verifying the model profile.'),
      evidence: 'Mô phỏng', source: 'backend/src/modules/coordinator/coordinator.client.ts',
      metrics: [metric('HTTP', '503', 'red'), metric(tr('Cụm đọc được', 'Readable clusters'), '—'), metric(tr('Đoạn luật', 'Passages'), '—')],
      scene: searchScene('embedding'),
    },
  ],
}
