import { tr } from './language.ts'
import type { Scenario, Step } from './schema.ts'
import { edge, metric, node } from './diagram/parts.ts'

export const question = tr('Đăng ký hộ kinh doanh cần giấy tờ gì?', 'Which documents are needed to register a household business?')

interface Hop {
  title: string
  body: string
  note: string
  source: string
  area: 1 | 2 | 3 | 4
  lab?: Scenario['lab']
}

// Each index follows one phase of the overview, including parallel calls.
export const hops: Hop[] = [
  {
    title: tr('Mai bấm Tìm', 'Mai selects Search'),
    body: tr('Mai sắp mở một cửa hàng nhỏ. Cô muốn đọc quy định về hồ sơ đăng ký. Trang tra cứu mặc định dò 8 trong 16 cụm và trả tối đa 9 đoạn. Ví dụ rút gọn còn 3 tuyến để dễ theo dõi.', 'Mai is opening a small shop and wants to check the registration requirements. Search normally probes eight of sixteen clusters and returns up to nine passages. This example shows just three routes.'),
    note: tr('Mai đang tra cứu văn bản. Cô có thể mở từng nguồn để đọc mà không cần đợi LLM soạn câu trả lời.', 'Mai is looking up legal text. She can open each source directly without waiting for an LLM response.'),
    source: 'frontend/src/modules/laws/LawSearchPage.tsx',
    area: 1,
  },
  {
    title: tr('Backend kiểm tra tài khoản nào?', 'Which account does the backend check?'),
    body: tr('Backend xác minh chữ ký và thời hạn của JWT. Nếu hợp lệ, Backend dùng ID của Mai trong JWT để hỏi DB ứng dụng về vai trò và trạng thái tài khoản.', 'The backend checks the JWT signature and expiration. If valid, it uses Mai’s ID from the token to request her current role and account status from the application database.'),
    note: tr('Backend chỉ gửi ID tài khoản đến bảng users. Câu hỏi của Mai chưa được chuyển tới Coordinator.', 'The backend queries the users table by account ID. It has not sent the search to the Coordinator yet.'),
    source: 'backend/src/shared/database.ts',
    area: 1,
  },
  {
    title: tr('Tài khoản của Mai còn hiệu lực không?', 'Is Mai’s account still active?'),
    body: tr('DB ứng dụng trả về vai trò và trạng thái hiện tại. Backend xác nhận tài khoản của Mai đang hoạt động và vai trò trùng với thông tin trong JWT.', 'The application database returns the current role and status. The backend confirms that Mai’s account is active and the role matches her JWT.'),
    note: tr('Nếu tài khoản bị khóa hoặc vai trò đã thay đổi, Backend trả HTTP 401. Nếu không kiểm tra được tài khoản do lỗi DB, Backend trả HTTP 503.', 'A disabled account or a changed role results in HTTP 401. If a database error prevents the check, the backend returns HTTP 503.'),
    source: 'backend/src/shared/auth.ts',
    area: 1,
  },
  {
    title: tr('Chuyển câu hỏi cho Coordinator', 'Forward the question to the Coordinator'),
    body: tr('Sau khi xác thực tài khoản, Backend kiểm tra độ dài câu hỏi. Câu của Mai có từ 2 đến 1.000 ký tự nên Backend chuyển yêu cầu cho Coordinator.', 'After verifying the account, the backend checks that the question is 2 to 1,000 characters long and forwards it to the Coordinator.'),
    note: tr('Ứng dụng của Mai chỉ cần biết địa chỉ backend. Coordinator lo việc chọn máy nào để tìm luật.', 'Mai’s app only needs the backend address. The Coordinator selects the machines that search the legal collection.'),
    source: 'backend/src/modules/laws/law.router.ts',
    area: 1,
  },
  {
    title: tr('Từ “giấy tờ” đến “hồ sơ”', 'From “paperwork” to “application documents”'),
    body: tr('Mai viết “giấy tờ”, còn văn bản có thể dùng từ “hồ sơ”. Để tìm theo nghĩa, Coordinator gửi câu hỏi qua gRPC đến dịch vụ embedding, yêu cầu chuyển câu chữ thành một dãy số gọi là vector.', 'Mai asks about paperwork, while legislation may refer to application documents. For semantic search, the Coordinator sends her question to the Embedding Service via gRPC to convert it into a sequence of numbers called a vector.'),
    note: tr('Trong ví dụ này, hai dịch vụ chạy riêng trên cùng một máy. Muốn chuyển mô hình sang máy có GPU khác, hai bên cần xác thực lẫn nhau bằng mTLS.', 'The two services run separately on one host in this example. Moving the model to another GPU host requires mutual authentication via mTLS.'),
    source: 'coordinator/Services/Implementations/GrpcEmbeddingService.cs',
    area: 4,
  },
  {
    title: tr('Câu này đã có vector chưa?', 'Does this question already have a vector?'),
    body: tr('Giả sử đây là lượt hỏi đầu tiên. Dịch vụ tra RAM rồi đến đĩa, cả hai đều chưa có câu của Mai. BGE-M3 tính vector gồm 1.024 số. Dịch vụ lưu vector vào hai tầng cache rồi trả về cho Coordinator.', 'Assume this is the first request. The service checks RAM and disk. Neither contains Mai’s question. BGE-M3 computes a 1,024-dimensional vector, which the service caches in both layers and returns to the Coordinator.'),
    note: tr('Lần sau, nếu vector còn trong cache, Mai có thể bỏ qua bước tính trên GPU. Hệ thống vẫn phải tìm luật.', 'Next time a cache hit can skip the GPU computation. The system still needs to search the law collection.'),
    source: 'embedding-service/src/Services/EmbeddingService.cs',
    area: 4, lab: 'cache',
  },
  {
    title: tr('Ba cụm, vì sao chỉ gọi hai máy?', 'Why do three clusters use just two hosts?'),
    body: tr('Coordinator so vector với 16 tâm cụm. Ví dụ rút gọn còn #15, #10 và #4. Khi các node rảnh và chưa có mẫu độ trễ, Adaptive chọn bản chính tại Node 1 cho #15 và Node 2 cho #10, #4. Mỗi cụm có một lệnh đọc riêng.', 'The Coordinator compares the vector with 16 centroids. We follow #15, #10 and #4. With idle nodes and no latency samples, Adaptive chooses the primary on Node 1 for #15 and Node 2 for #10 and #4. Each cluster gets a separate read.'),
    note: tr('Hai máy chạy song song, các lệnh trên cùng máy chạy lần lượt. Node 3 giữ bản sao của #10 và #4, sẵn sàng thay Node 2 nếu cần.', 'The two hosts run in parallel. Calls on one host run in sequence. Node 3 holds replicas of #10 and #4 and can take over for Node 2.'),
    source: 'coordinator/Services/Implementations/ScatterGatherEngine.cs',
    area: 2, lab: 'routing',
  },
  {
    title: tr('Hai máy gửi lại những gì?', 'What do the two hosts return?'),
    body: tr('Mỗi node dùng FAISS để tìm trên đồ thị HNSW trong RAM. Ba danh sách quay về Coordinator. Mỗi đoạn gần với câu hỏi của Mai được biểu diễn bằng một mã ID và điểm tương đồng.', 'Each node searches an in-memory HNSW graph with FAISS. The Coordinator receives three lists. Each passage close to Mai’s question is represented by an ID and similarity score.'),
    note: tr('Mỗi lệnh mang mã cụm. Node chỉ tìm trên đồ thị HNSW tương ứng.', 'Each call specifies a cluster ID. The node searches only that cluster’s HNSW graph.'),
    source: 'storage-node/storage_node/storage/manager.py',
    area: 3, lab: 'offline',
  },
  {
    title: tr('Nếu hai máy cùng trả một đoạn?', 'What if both hosts return the same passage?'),
    body: tr('Hai node có thể cùng giữ một đoạn luật. Khi gặp ID trùng, Coordinator giữ bản có điểm cao nhất, xếp hạng các đoạn rồi gửi tối đa chín ID đến kho luật PostgreSQL để lấy nội dung.', 'Two nodes may hold the same passage. For each duplicate ID, the Coordinator keeps the highest score. It ranks the passages and sends up to nine IDs to PostgreSQL to retrieve their text.'),
    note: tr('Nhờ cùng dùng một ID, hệ thống nối được kết quả tìm theo nghĩa với đoạn văn mà Mai cần đọc.', 'The shared ID connects a semantic match to the passage Mai needs to read.'),
    source: 'coordinator/Services/Implementations/ScatterGatherEngine.cs',
    area: 2,
  },
  {
    title: tr('Từ mã số trở lại điều luật', 'From ID to legal text'),
    body: tr('Kho luật trả về số hiệu văn bản, tiêu đề và nội dung theo từng ID. Coordinator ghép chúng với điểm tương đồng rồi tạo trích đoạn để Mai đọc lướt trước khi mở phần chi tiết.', 'The database returns the document number, title and text for each ID. The Coordinator combines these with the scores and creates snippets for Mai to review.'),
    note: tr('Khi ghim kho, chỉ lấy đoạn đã công bố thuộc đúng thế hệ và hồ sơ. Nếu lọc xong chưa đủ, Coordinator có thể tìm bù một lần bằng vector cũ.', 'With a pinned release, only published passages from the correct generation and profile qualify. If filtering leaves too few results, the Coordinator can search once more with the same vector.'),
    source: 'coordinator/Services/Implementations/LawSearchService.cs',
    area: 2,
  },
  {
    title: tr('Đã tìm đủ các tuyến chưa?', 'Did all routes respond?'),
    body: tr('Coordinator gửi danh sách đã xếp hạng về backend, kèm thời gian xử lý và số tuyến thành công. Trong ví dụ này, cả ba tuyến đều có phản hồi sau ba RPC đến hai node.', 'The Coordinator returns a ranked list to the backend with processing time and the number of successful routes. In this example, three RPCs to two nodes cover all three routes.'),
    note: tr('Khi còn một phần tuyến thành công, HTTP 200 có thể đi kèm isDegraded. Nếu không tuyến nào thành công, API tìm văn bản báo 503.', 'Partial coverage may return HTTP 200 with isDegraded set. If no route succeeds, the text search API returns 503.'),
    source: 'backend/src/modules/coordinator/coordinator.client.ts',
    area: 1, lab: 'offline',
  },
  {
    title: tr('Mai mở nguồn để đối chiếu', 'Mai checks a source'),
    body: tr('Backend trả kết quả cho trình duyệt. Mai xem tiêu đề và trích đoạn, rồi mở đoạn liên quan đến hồ sơ đăng ký. Nếu có tuyến bị thiếu, trang tra cứu hiện cảnh báo ngay trên danh sách.', 'The backend returns the results to the browser. Mai reads titles and snippets, then opens the passage about registration paperwork. If any routes failed, a warning appears above the list.'),
    note: tr('Điểm cao cho biết đoạn văn gần với câu hỏi. Mai vẫn cần đọc nội dung để biết quy định có áp dụng cho mình hay không.', 'A high score indicates similarity to the question. Mai still needs to read the provision to decide whether it applies.'),
    source: 'frontend/src/modules/laws/LawSearchPage.tsx',
    area: 1, lab: 'empty',
  },
]

export const appRead: Step = {
  name: tr('Tra cứu & chat', 'Search & chat'), title: tr('Tra cứu trả thẳng các nguồn', 'Search returns the sources directly'),
  example: question,
  body: tr('Backend nhận câu hỏi từ trình duyệt và xác minh JWT. Backend đọc vai trò và trạng thái tài khoản từ DB ứng dụng. Nếu tài khoản đang hoạt động và vai trò khớp với JWT, Backend gọi Coordinator rồi trả danh sách đoạn luật về trình duyệt.', 'The backend receives the question from the browser and verifies the JWT. It reads the current role and account status from the application database. If the account is active and the role matches the JWT, the backend calls the Coordinator and returns the passages to the browser.'),
  note: tr('Đây là thao tác Tìm. Chỉ khi Mai chuyển sang chat, backend mới có thể nhờ LLM tổng hợp câu trả lời từ các nguồn.', 'This is the Search action. The backend can ask an LLM to summarize sources when Mai switches to chat.'),
  source: 'backend/src/modules/laws/law.router.ts', evidence: 'Trong code',
  metrics: [metric(tr('Giao tiếp', 'Protocol'), 'HTTP'), metric(tr('Mặc định', 'Default'), tr('8 / 16 cụm', '8 / 16 clusters')), metric(tr('Tối đa', 'Limit'), tr('9 đoạn', '9 passages'))],
  scene: {
    nodes: [
      node('fe', 15, 50, { label: tr('Trình duyệt', 'Browser'), detail: tr('Trang React gửi câu hỏi đến Backend rồi hiển thị các đoạn luật và cảnh báo nếu thiếu tuyến.', 'The React page sends the question to the backend and displays passages with a warning if routes are missing.') }),
      node('be', 50, 50, { detail: tr('Express xác thực người dùng, kiểm tra câu hỏi và chuyển yêu cầu đến Coordinator. Backend giữ nguyên thứ tự kết quả.', 'Express authenticates the user, validates the question and forwards it to the Coordinator. The backend preserves the result order.') }),
      node('appdb', 85, 84, { detail: tr('Bảng users lưu vai trò và trạng thái hiện tại của tài khoản. Backend đọc hai trường này theo ID của Mai.', 'The users table stores each account’s role and status. The backend reads both fields using Mai’s ID.') }),
      node('coord', 85, 16, { detail: tr('Coordinator nhận câu hỏi, tìm các đoạn gần về nghĩa và trả cho backend nội dung kèm thông tin về các tuyến đã tìm.', 'The Coordinator finds semantically similar passages and returns their text and route coverage to the backend.') }),
    ],
    edges: [
      edge('fe', 'be', 0), edge('be', 'appdb', 1), edge('appdb', 'be', 2, 'response'),
      edge('be', 'coord', 3), edge('coord', 'be', 4, 'response'), edge('be', 'fe', 5, 'response'),
    ],
    zones: [{ label: tr('Tra cứu luật', 'Legal search'), ids: ['fe', 'be'], tone: 'blue' }],
  },
}

export const storageRead: Step = {
  name: 'Storage Node', title: tr('Tìm vector trong RAM', 'In-memory vector search'),
  body: tr('Coordinator gọi SearchVector qua gRPC, gửi mã cụm 10 cùng vector của Mai và yêu cầu tối đa chín kết quả. Trên Node 2, FAISS đi theo các liên kết của đồ thị HNSW để tìm những điểm gần nhất. Node trả ID và điểm tương đồng về Coordinator.', 'The Coordinator calls SearchVector over gRPC with cluster ID 10, Mai’s vector and a limit of nine. On Node 2, FAISS follows HNSW graph links to find nearby points. The node returns IDs and similarity scores.'),
  note: tr('Lệnh tìm này dùng chỉ mục riêng của cụm 10 đã nạp vào RAM. Nội dung điều luật sẽ được lấy riêng từ PostgreSQL.', 'This search uses the in-memory index dedicated to cluster 10. PostgreSQL provides the legal text separately.'),
  source: 'storage-node/storage_node/api/grpc_server.py', evidence: 'Trong code',
  metrics: [metric(tr('Đầu vào', 'Input'), tr('1.024 số', '1,024 values')), metric(tr('Chỉ mục', 'Index'), 'HNSW'), metric(tr('Đầu ra', 'Output'), tr('ID + điểm', 'ID + score'))],
  scene: {
    nodes: [
      node('coord', 15, 50, { detail: tr('Coordinator gửi từng mã cụm trong một lệnh tìm riêng. Khi nhận kết quả, nó gộp danh sách của Node 2 với danh sách từ Node 1.', 'The Coordinator makes one call per cluster. It merges the list from Node 2 with the results from Node 1.') }),
      node('n2', 50, 50, { label: tr('Máy chủ gRPC', 'gRPC server'), detail: tr('Tiến trình Python trên Node 2 nhận lệnh SearchVector, kiểm tra trạng thái WARM rồi chuyển mã cụm, vector và số kết quả cần lấy cho bộ tìm kiếm.', 'The Python process on Node 2 receives SearchVector, verifies WARM status and passes the cluster ID, vector and requested result count to the search engine.') }),
      node('index', 85, 50, { label: 'FAISS · HNSW', badge: 'RAM', detail: tr('FAISS tìm gần đúng trong chỉ mục cụm 10 trên Node 2. Đồ thị giúp giảm số vector phải so sánh, nhưng có thể bỏ sót một đoạn phù hợp.', 'FAISS runs approximate search in Node 2’s cluster 10 index. The graph reduces the number of comparisons but may miss a relevant passage.') }),
    ],
    edges: [edge('coord', 'n2', 0), edge('n2', 'index', 1), edge('index', 'n2', 2, 'response'), edge('n2', 'coord', 3, 'response')],
    zones: [{ label: 'Node 2', ids: ['n2', 'index'], tone: 'teal' }],
  },
}
