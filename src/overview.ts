import { tr } from './language.ts'
import type { Scenario, Step } from './schema.ts'
import { node, edge, metric } from './diagram/parts.ts'

export const readPairs = [[1, 2, 3], [2, 3, 1], [3, 1, 2]]

function exampleRead([first, second, idle]: number[]) {
  return [
    edge('coord', 'n' + first, 4), edge('coord', 'n' + second, 4), edge('coord', 'n' + idle, 4, 'idle'),
    edge('n' + first, 'coord', 5, 'response'), edge('n' + second, 'coord', 5, 'response'),
  ]
}

function overviewStep(pair: number[]): Step {
  return {
    name: tr('Toàn hệ thống', 'Entire system'), title: tr('Một lượt tra cứu đi qua đâu?', 'Where does a query go?'),
    body: tr('Mai tìm hồ sơ đăng ký hộ kinh doanh. JWT của Mai còn hiệu lực nên Backend chuyển câu hỏi đến Coordinator mà không cần đọc DB ứng dụng. Coordinator dùng vector từ Embedding để chọn cụm. Hai node trả mã đoạn luật và điểm tương đồng. Coordinator lấy nội dung từ kho luật rồi gửi kết quả về.', 'Mai searches for business registration paperwork. Her JWT is valid, so the backend forwards the question without querying the application database. The Coordinator uses the embedding to choose clusters. Two nodes return passage IDs and similarity scores. The Coordinator fetches the legal text and returns the results.'),
    note: tr('Đây là ví dụ đọc qua hai node. Thực tế, các cụm được chọn và tải trên từng bản sao quyết định node nào nhận việc. Cả ba có thể cùng tham gia. Ghi mới cần xác nhận từ cả hai bản của mỗi cụm.', 'This example uses two nodes. In practice, the clusters selected and the load on each replica determine which nodes participate. All three can serve a query. A new write requires confirmation from both copies of its cluster.'),
    source: 'docs/SYSTEM.md', evidence: 'Trong code',
    metrics: [metric(tr('Số node', 'Nodes'), '3'), metric(tr('Số cụm', 'Clusters'), '16'), metric(tr('Bản mỗi vector', 'Copies per vector'), '2')],
    scene: {
      nodes: [
        node('fe', 8, 50), node('be', 29, 50),
        node('appdb', 17, 10, { detail: tr('PostgreSQL lưu tài khoản, phiên đăng nhập và hội thoại. Backend truy cập DB này khi đăng nhập, làm mới phiên hoặc xử lý chat. Khi Mai tra cứu, Backend tự kiểm tra mã truy cập (JWT).', 'PostgreSQL stores accounts, sessions and conversations. The backend accesses this database for sign-in, session renewal and chat. For a search, the backend validates Mai’s access token (JWT) itself.') }),
        node('coord', 54, 50), node('embed', 71, 16), node('laws', 67, 84),
        node('n1', 92, 16), node('n2', 92, 50), node('n3', 92, 84),
      ],
      zones: [{ label: 'Storage', ids: ['n1', 'n2', 'n3'], tone: 'blue' }],
      edges: [
        edge('fe', 'be', 0), edge('be', 'appdb', 1, 'idle'), edge('be', 'coord', 1),
        edge('coord', 'embed', 2), edge('embed', 'coord', 3, 'response'),
        ...exampleRead(pair),
        edge('coord', 'laws', 6), edge('laws', 'coord', 7, 'response'), edge('coord', 'be', 8, 'response'), edge('be', 'fe', 9, 'response'),
      ],
    },
  }
}

export const overview: Scenario = {
  id: 'overview', title: tr('Toàn cảnh hệ thống', 'System overview'),
  summary: tr('Chọn một khối để xem vai trò của nó hoặc đi sâu vào từng khu vực.', 'Select a component to see its role or explore each part of the system.'),
  steps: [
    overviewStep(readPairs[0]),
    {
      name: tr('Tra cứu & chat', 'Search & chat'), title: tr('Nếu Backend dừng giữa câu hỏi?', 'What if the backend stops mid-question?'),
      body: tr('Backend ghi câu hỏi vào bảng chat_jobs trước khi tìm nguồn. Mặc định hệ thống yêu cầu 9 đoạn luật. Nếu còn ít nhất 5 đoạn hợp lệ và có tuyến đọc thành công, Backend có thể nhờ LLM soạn bản nháp. Backend kiểm tra lại nguồn trước khi lưu câu trả lời.', 'The backend saves the question in chat_jobs before retrieving sources. By default it asks for nine passages. With at least five valid passages and one successful route, it can ask the LLM for a draft. It rechecks sources before saving the answer.'),
      note: tr('Nếu Backend dừng đột ngột, tiến trình mới nhận lại việc khi quyền xử lý cũ hết hạn. Có bản nháp thì kiểm lại nguồn, chưa có thì tìm lại. Giao diện theo dõi trạng thái của chính câu hỏi đó.', 'After a crash, a new process claims the job when the previous lease expires. It checks sources if a draft exists, or runs search again otherwise. The interface tracks the original question.'),
      source: 'backend/src/modules/chat/chat-jobs.ts', evidence: 'Trong code',
      metrics: [metric(tr('Nguồn tối thiểu', 'Min. sources'), tr('5 đoạn', '5 passages')), metric(tr('Giữ quyền', 'Lease'), tr('15 giây', '15 seconds')), metric(tr('Tối đa', 'Limit'), tr('3 lượt', '3 attempts'))],
      scene: {
        nodes: [
          node('fe', 15, 50, { detail: tr('Khi bị gián đoạn, giao diện hỏi lại trạng thái theo mã phiên và cho phép gửi lại nếu việc đã thất bại.', 'After an interruption the interface checks the session status and allows a retry if the job failed.') }),
          node('be', 50, 50, { detail: tr('Backend gia hạn quyền xử lý khi còn làm việc. Hết ba lượt nhận việc mà vẫn gián đoạn, câu hỏi được đánh dấu thất bại.', 'The backend renews the lease while working. After three interrupted attempts it marks the question as failed.') }),
          node('coord', 85, 16, { detail: tr('Coordinator tìm nguồn cho bản nháp và đọc lại nội dung từng nguồn trước khi Backend công bố câu trả lời.', 'The Coordinator retrieves sources for the draft and reads each one again before the backend publishes the answer.') }),
          node('llm', 85, 50),
          node('appdb', 85, 84, { badge: 'chat_jobs', detail: tr('PostgreSQL lưu câu hỏi đang xử lý, số lượt nhận việc và bản nháp. Lưu cặp tin nhắn và đánh dấu hoàn tất trong cùng một giao dịch.', 'PostgreSQL stores the pending question, claim count and draft. Saving both messages and marking the job complete happen in one transaction.') }),
        ],
        edges: [
          edge('fe', 'be', 0), edge('be', 'appdb', 1, 'write', tr('Câu hỏi', 'Question')),
          edge('be', 'coord', 2), edge('coord', 'be', 3, 'response', tr('Nguồn', 'Source')),
          edge('be', 'llm', 4), edge('llm', 'be', 5, 'response'),
          edge('be', 'appdb', 6, 'write', tr('Bản nháp', 'Draft')), edge('be', 'coord', 7, 'request', tr('Kiểm lại', 'Recheck')),
          edge('coord', 'be', 8, 'response'), edge('be', 'appdb', 9, 'write', tr('Hoàn tất', 'Complete')),
          edge('be', 'fe', 10, 'response'),
        ],
      },
    },
    {
      name: 'Coordinator', title: tr('Chọn cụm rồi chọn bản đọc', 'Choose clusters, then replicas'),
      body: tr('Mặc định Coordinator chọn 8 trong 16 cụm gần nhất. Adaptive tính 75% tải và 25% độ trễ. Ví dụ 3 cụm này giả sử các node đang rảnh và chưa đủ mẫu độ trễ nên đọc bản chính. Node 1 tìm #15, Node 2 lần lượt tìm #10 và #4. Coordinator gộp kết quả, bỏ ID trùng rồi lấy văn bản từ PostgreSQL.', 'The Coordinator normally probes the closest eight of sixteen clusters. Adaptive weights load at 75% and latency at 25%. In this three-cluster example, idle nodes lack enough latency samples, so the primary copies serve reads. Node 1 searches #15. Node 2 searches #10 and then #4. The Coordinator merges results, removes duplicate IDs and fetches text from PostgreSQL.'),
      note: tr('Nếu Node 2 lỗi giữa lượt, Coordinator thử đúng cụm trên Node 3 khi còn thời gian. Nếu đã biết Node 2 không đọc được, Coordinator chọn thẳng bản còn tốt.', 'If Node 2 fails mid-query and time remains, the Coordinator retries the same cluster on Node 3. If Node 2 is already known to be down, it picks the healthy copy immediately.'),
      source: 'coordinator/Services/Implementations/ScatterGatherEngine.cs', evidence: 'Trong code',
      metrics: [metric(tr('Mặc định', 'Default'), tr('8 / 16 cụm', '8 / 16 clusters')), metric(tr('Đọc', 'Read'), 'Adaptive'), metric(tr('Tối đa', 'Limit'), tr('9 đoạn', '9 passages'))],
      scene: {
        nodes: [
          node('centers', 8, 50), node('router', 31, 50, { id: 'coord' }), node('gather', 54, 50), node('laws', 70, 84),
          node('n1', 91, 16, { badge: '#15' }), node('n2', 91, 50, { badge: '#10 · #4' }), node('n3', 91, 84),
        ],
        zones: [{ label: 'Coordinator', ids: ['centers', 'coord', 'gather'], tone: 'purple', labelAt: 'centers' }],
        edges: [
          edge('centers', 'coord', 0), edge('coord', 'n1', 1), edge('coord', 'n2', 1, 'request', '#10'),
          edge('coord', 'n3', 1, 'idle'), edge('n1', 'gather', 2, 'response'), edge('n2', 'gather', 2, 'response'),
          edge('coord', 'n2', 3, 'request', '#4'), edge('n2', 'gather', 4, 'response'),
          edge('gather', 'laws', 5), edge('laws', 'gather', 6, 'response'),
        ],
      },
    },
    {
      name: 'Storage Node', title: tr('Ghi bền trước khi xác nhận', 'Persist data before acknowledgment'),
      body: tr('Một vector mới đi qua nhật ký WAL, tệp dữ liệu bền vững rồi vào đồ thị HNSW trên RAM. Node phản hồi sau khi hoàn tất ghi. Để công bố trạng thái đã vector hóa, Coordinator còn cần xác nhận từ đích thứ hai.', 'A new vector goes to the write-ahead log, then to the durable data file and finally to the HNSW graph in RAM. The node acknowledges the write after completion. The Coordinator waits for the second target before marking the vector as published.'),
      note: tr('Nếu tiến trình dừng giữa lúc ghi, node dựng lại chỉ mục từ bản chụp hoặc tệp dữ liệu rồi phát lại WAL. Khi mất cả ổ đĩa, Coordinator cần chép bù từ bản còn tốt.', 'If the process stops during a write, the node rebuilds the index from a snapshot or data file and replays the WAL. If an entire disk fails, the Coordinator must copy from a healthy replica.'),
      source: 'storage-node/storage_node/storage/manager.py', evidence: 'Trong code',
      metrics: [metric(tr('Chiều', 'Dimensions'), '1.024'), metric(tr('Chỉ mục', 'Index'), 'HNSW'), metric(tr('Ghi bền', 'Durability'), '2 fsync')],
      scene: {
        nodes: [node('coord', 11, 50), node('wal', 37, 50), node('data', 63, 50), node('index', 89, 50)],
        zones: [{ label: 'Storage Node', ids: ['wal', 'data', 'index'], tone: 'blue' }],
        edges: [edge('coord', 'wal', 0, 'write'), edge('wal', 'data', 1, 'write'), edge('data', 'index', 2, 'write'), edge('index', 'coord', 3, 'response')],
      },
    },
    {
      name: 'Embedding', title: tr('Khi nào cần chạy BGE-M3?', 'When does BGE-M3 run?'),
      body: tr('Coordinator gọi Embedding Service qua gRPC. Dịch vụ tìm vector câu hỏi trong RAM rồi SQLite. Nếu cả hai đều thiếu, dịch vụ gom các câu hỏi khác nhau vào một lô để tiến trình Python chạy BGE-M3 trên GPU. Các yêu cầu trùng có thể dùng chung một kết quả.', 'The Coordinator calls Embedding via gRPC. The service looks up the query vector in RAM and then in SQLite. On a double miss it batches distinct questions so the Python worker can run BGE-M3 on the GPU. Identical requests can share a result.'),
      note: tr('Khi worker đang nạp lại, câu hỏi trúng cache vẫn có thể được phục vụ nếu hồ sơ mô hình đã xác minh. Nạp tài liệu dùng hàng đợi riêng và luôn cần worker sẵn sàng.', 'While the worker reloads, verified model profiles still allow cache hits. Document ingestion uses a separate queue and always needs a ready worker.'),
      source: 'embedding-service/src/Services/EmbeddingService.cs', evidence: 'Trong code',
      metrics: [metric(tr('Lô tối đa', 'Max. batch'), tr('32 câu', '32 queries')), metric(tr('Gom tối đa', 'Batch wait'), '25 ms'), metric('Vector', tr('1.024 chiều', '1,024 dimensions'))],
      scene: {
        packetMs: 1000,
        nodes: [
          node('coord', 9, 50), node('embed', 38, 50, { label: 'API gRPC' }),
          node('l1', 66, 16), node('l2', 66, 50), node('queue', 66, 84), node('gpu', 92, 84),
        ],
        zones: [{ label: 'Embedding Service', ids: ['embed', 'l1', 'l2', 'queue', 'gpu'], tone: 'purple' }],
        edges: [
          edge('coord', 'embed', 0), edge('embed', 'l1', 1), edge('l1', 'embed', 2, 'response', 'MISS'),
          edge('embed', 'l2', 3), edge('l2', 'embed', 4, 'response', 'MISS'),
          edge('embed', 'queue', 5), edge('queue', 'gpu', 6), edge('gpu', 'embed', 7, 'response'),
          edge('embed', 'l1', 8, 'write'), edge('embed', 'l2', 9, 'write'), edge('embed', 'coord', 10, 'response'),
        ],
      },
    },
  ],
}

export const overviewExamples = readPairs.map(pair => ({
  ...overview, steps: [overviewStep(pair), ...overview.steps.slice(1)],
}))
