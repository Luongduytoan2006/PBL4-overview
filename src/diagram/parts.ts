import { tr } from '../language.ts'
import type { Link, Metric, Model, Signal, Tone, Unit } from '../schema.ts'

// Stable IDs keep the same machine in view between consecutive steps.
const parts = {
  client: ['laptop', tr('Người dùng', 'User'), 'teal', tr('Người dùng gõ câu hỏi trong trình duyệt và nhận lại danh sách nguồn hoặc câu trả lời.', 'A user asks a question in the browser and receives a list of sources or an answer.')],
  fe: ['monitor', 'Frontend', 'blue', tr('React hiển thị giao diện. Trình duyệt gửi yêu cầu HTTP đến backend.', 'React renders the interface. The browser sends HTTP requests to the backend.')],
  be: ['server', 'Backend', 'orange', tr('Express kiểm tra quyền, gọi Coordinator và điều phối phần trả lời trong luồng chat.', 'Express checks permissions, calls the Coordinator and handles response generation in chat.')],
  people: ['people', tr('Người dùng', 'User'), 'teal', tr('Mỗi người có thể gửi một yêu cầu. Các hình người đại diện cho quy mô nhóm.', 'Each person can submit a request. The figures illustrate group size.')],
  coord: ['coordinator', 'Coordinator', 'purple', tr('Dịch vụ C# nhận câu hỏi, điều phối việc tạo vector, chọn node và tổng hợp kết quả.', 'This C# service receives questions, coordinates embedding, selects nodes and merges results.')],
  appdb: ['database', tr('DB ứng dụng', 'App DB'), 'teal', tr('PostgreSQL của ứng dụng lưu tài khoản, phiên, tin nhắn và tiến độ xử lý câu hỏi.', 'The application PostgreSQL database stores accounts, sessions, messages and job progress.')],
  laws: ['database', tr('Kho luật', 'Law DB'), 'teal', tr('PostgreSQL lưu nội dung, thông tin nguồn, ID và trạng thái vector của từng đoạn luật.', 'PostgreSQL stores the text, source, ID and vector status of each legal passage.')],
  llm: ['llm', 'LLM', 'purple', tr('Khi có nguồn và cấu hình phù hợp, backend nhờ mô hình ngôn ngữ tổng hợp câu trả lời.', 'When sources and configuration are available, the backend asks a language model to draft the answer.')],
  n1: ['storage', 'Node 1', 'blue', tr('Một tiến trình lưu trữ độc lập, giữ bản chính của cụm #15 trong ví dụ.', 'An independent storage process holding the primary copy of cluster #15 in this example.')],
  n2: ['storage', 'Node 2', 'blue', tr('Giữ bản phụ của #15 và bản chính của #10, #4 trong cách chia mặc định.', 'Holds a replica of #15 and the primary copies of #10 and #4 in the default assignment.')],
  n3: ['storage', 'Node 3', 'blue', tr('Giữ bản chính của một số cụm, đồng thời giữ bản sao của #10 và #4.', 'Holds primary copies of some clusters and replicas of #10 and #4.')],
  vault: ['disk', tr('Kho sao lưu', 'Backup store'), 'teal', tr('Kho riêng lưu DB luật, tâm cụm, vector và vị trí hai bản. Truy vấn chỉ đọc từ các node đang phục vụ.', 'A separate archive holds the law database, centroids, vectors and replica locations. Queries read only from serving nodes.')],
  wal: ['disk', 'wal.log', 'orange', tr('Nhật ký ghi trước chứa thao tác và mã kiểm tra CRC32 để phát lại lúc khởi động.', 'The write-ahead log records operations and CRC32 checksums for replay at startup.')],
  data: ['disk', 'data.bin', 'teal', tr('Dữ liệu vector trên đĩa dùng để đọc lại từng ID và dựng chỉ mục khi cần.', 'On-disk vectors support individual ID reads and index rebuilds.')],
  index: ['index', 'HNSW', 'blue', tr('Đồ thị tìm láng giềng gần đúng trong RAM do FAISS quản lý.', 'FAISS maintains the in-memory graph for approximate nearest neighbor search.')],
  centers: ['index', tr('16 tâm cụm', '16 centroids'), 'blue', tr('Mỗi tâm đại diện một vùng trong không gian vector. Coordinator chọn tâm gần bằng cosine.', 'Each centroid represents a region of vector space. The Coordinator uses cosine similarity to select nearby centroids.')],
  router: ['coordinator', tr('Định tuyến', 'Routing'), 'purple', tr('Dựa vào bảng gán cụm, tình trạng node và chính sách đọc để chọn nơi tìm kiếm.', 'Cluster assignment, node health and the read policy determine where to search.')],
  gather: ['index', tr('Gộp kết quả', 'Merge'), 'teal', tr('Gộp các ứng viên trả về, loại ID trùng và giữ những kết quả có điểm cao.', 'Combine candidates, remove duplicate IDs and keep the highest scores.')],
  embed: ['server', 'Embedding', 'purple', tr('Dịch vụ ASP.NET Core nhận gRPC từ Coordinator, quản lý cache, gom lô và gọi tiến trình Python.', 'The ASP.NET Core service handles gRPC requests from the Coordinator, manages caches, batches work and calls the Python process.')],
  gpu: ['gpu', 'BGE-M3', 'purple', tr('Python chạy BGE-M3 trên GPU để biến từng đoạn văn hoặc câu hỏi thành vector 1.024 chiều.', 'Python runs BGE-M3 on a GPU to turn each question or passage into a 1,024-dimensional vector.')],
  l1: ['ram', 'L1 · RAM', 'green', tr('L1 dùng RAM trên máy embedding. Một mục sống tối đa 10 phút và có thể bị loại sớm.', 'L1 uses the embedding host’s RAM. Entries last at most ten minutes and may be evicted earlier.')],
  l2: ['disk', 'L2 · SQLite', 'teal', tr('L2 ghi vector câu hỏi trên đĩa và tiếp tục tính thời gian hết hạn khi dịch vụ tắt.', 'L2 stores query vectors on disk. Expiration continues while the service is offline.')],
  diskItem: ['document', tr('Mục trong L2', 'L2 entries'), 'slate', tr('Mục có tần suất đọc thấp nhất bị loại trước. Nếu bằng nhau thì loại mục có lần dùng cũ hơn.', 'Evict the least frequently read entry first. Break ties by removing the least recently used one.')],
  queue: ['queue', tr('Hàng chờ', 'Queue'), 'orange', tr('Các lượt cần tính vector chờ đến khi tiến trình Python sẵn sàng nhận việc.', 'Embedding requests wait here until the Python process is ready.')],
} satisfies Record<string, [Model, string, Tone, string]>

export function node(id: keyof typeof parts, x: number, y: number, extra?: Partial<Unit>): Unit {
  const [model, label, tone, detail] = parts[id]
  return { id, model, label, x, y, tone, detail, ...extra }
}

export function edge(from: string, to: string, at: number, kind: Signal = 'request', label?: string): Link {
  return { from, to, kind, at, label }
}

export function metric(label: string, value: string, tone?: Tone): Metric {
  return { label, value, tone }
}
