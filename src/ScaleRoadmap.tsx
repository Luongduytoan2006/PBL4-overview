import { tr } from './language.ts'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronRight, Database, Gauge, Network, Search, ServerCog } from 'lucide-react'

const topics = [
  {
    label: tr('Phân bố lại dữ liệu', 'Data rebalancing'), icon: Database,
    title: tr('Thêm node mà vẫn đọc được dữ liệu', 'Adding a node while serving reads'),
    current: tr('Cụm hiện có 3 node và mỗi vector được lưu ở 2 node. Sơ đồ 6 node mô tả đích mở rộng. Việc chuyển dữ liệu trực tuyến vẫn là đề xuất.', 'Today two of the three nodes store each vector. The six-node model illustrates a possible expansion. Online migration is still a proposal.'),
    steps: [tr('Chọn cụm', 'Pick a cluster'), tr('Sao chép', 'Copy'), tr('Đối chiếu', 'Verify'), tr('Đổi tuyến đọc', 'Switch reads')],
    proposal: tr('Chuyển từng cụm sang máy mới theo dung lượng và tải. Trong lúc sao chép, giữ tuyến cũ và ghi nhận các cập nhật phát sinh. Chỉ chuyển tuyến sau khi áp dụng hết phần thay đổi và đọc kiểm tra ở đích.', 'Move one cluster at a time based on capacity and load. Keep the existing route during the copy and track new updates. Switch only after applying those updates and verifying reads on the destination.'),
    measure: tr('Theo dõi độ trễ lúc di chuyển. Thử ngắt kết nối giữa chừng và kiểm tra từng ID vẫn có đủ hai bản đúng nội dung trước khi thu hồi bản cũ.', 'Monitor latency during migration. Disconnect a node midway and check that each ID has two valid copies before retiring its old placement.'),
  },
  {
    label: tr('Dự phòng điều phối', 'Coordinator failover'), icon: Network,
    title: tr('Ai được quyền ghi khi một Coordinator gặp sự cố?', 'Who may write when a Coordinator fails?'),
    current: tr('Adaptive có thể đổi bản đọc khi Storage gặp lỗi. Nếu Coordinator duy nhất ngừng hoạt động, các bản sao dữ liệu vẫn còn nhưng đường tra cứu bị gián đoạn.', 'Adaptive routing can switch replicas during a storage failure. If the only Coordinator stops, the data survives but search is interrupted.'),
    steps: [tr('Phát hiện lỗi', 'Detect failure'), tr('Khóa phiên cũ', 'Fence old writer'), tr('Xác minh dữ liệu', 'Verify data'), tr('Chuyển vai trò', 'Promote standby')],
    proposal: tr('Bổ sung Coordinator dự phòng và dùng một quyền ghi có thời hạn. Mỗi lần chuyển vai trò sẽ cấp một số phiên mới. Các node phải từ chối lệnh ghi từ phiên cũ, kể cả khi máy cũ vừa nối mạng lại.', 'Add a standby Coordinator and issue a time-limited write lease. Each failover assigns a new epoch. Nodes must reject writes from earlier epochs, even when the old machine reconnects.'),
    measure: tr('Mô phỏng mất liên lạc giữa hai Coordinator, đo thời gian phục hồi và kiểm tra không có hai phiên cùng ghi thành công.', 'Simulate a network partition between the two Coordinators. Measure recovery time and check that both writers can never succeed concurrently.'),
  },
  {
    label: tr('Cloud và GPU tại chỗ', 'Cloud and local GPU'), icon: ServerCog,
    title: tr('Có thể dùng lại GPU của nhóm khi đưa dịch vụ lên cloud?', 'Can the team reuse its GPU with cloud services?'),
    current: tr('Trong thử nghiệm V4, dịch vụ Embedding chạy trên một GPU tại máy chính. Mô hình AWS minh họa phương án riêng với 3 máy có GPU.', 'V4 tests used a single GPU on the main machine. The AWS model illustrates a separate option with three GPU hosts.'),
    steps: [tr('Backend trên cloud', 'Cloud backend'), 'Coordinator', tr('Mạng riêng', 'Private network'), tr('GPU tại chỗ', 'Local GPU')],
    proposal: tr('Đặt Backend và Coordinator trên cloud, kết nối riêng tới dịch vụ Embedding của nhóm qua gRPC. Giữ bộ đệm gần nơi nhận truy vấn và đặt thời hạn cho lời gọi từ xa. Khi GPU mất kết nối, báo rõ những truy vấn chưa xử lý được.', 'Run the backend and Coordinator in the cloud. Connect privately to the local Embedding Service via gRPC. Cache vectors near the query endpoint and apply deadlines to remote calls. Clearly flag unserved requests if the GPU disconnects.'),
    measure: tr('So sánh chi phí, độ trễ p95 và tỷ lệ phục vụ thành công với phương án thuê GPU. Thử cả câu mới, câu đã lưu đệm và lúc đường truyền bị ngắt.', 'Compare cost, p95 latency and success rate against a rented GPU. Include new questions, cache hits and network outages.'),
  },
  {
    label: tr('RAG và xếp hạng lại', 'RAG and reranking'), icon: Search,
    title: tr('Làm sao đưa đúng điều luật lên đầu?', 'How do we put the right legal provision first?'),
    current: tr('Hệ thống lấy tối đa 9 đoạn gần nhất theo vector ở cấu hình mặc định. Backend dùng các đoạn này để tạo câu trả lời và kiểm tra lại nguồn trích dẫn.', 'By default, vector search returns up to nine nearby passages. The backend uses them to generate an answer and checks its sources again.'),
    steps: [tr('Từ khóa và vector', 'Keywords and vectors'), tr('Gộp bằng RRF', 'Fuse with RRF'), tr('Xếp hạng lại', 'Rerank'), tr('Trả lời kèm nguồn', 'Cite sources')],
    proposal: tr('Khi câu hỏi có số điều hoặc tên văn bản, dùng BM25 để tìm chính xác từ khóa song song với tìm kiếm vector. Gộp hai danh sách theo thứ hạng bằng RRF. Một mô hình reranker sẽ đọc từng cặp câu hỏi và đoạn luật trước khi chọn nguồn cho LLM.', 'For questions that mention an article number or a document title, run BM25 keyword search alongside vector search. Combine both rankings with reciprocal rank fusion (RRF). A reranker then scores each question and passage pair to select sources for the LLM.'),
    measure: tr('Dùng bộ câu hỏi có nhãn để đo tỷ lệ tìm đúng điều luật, vị trí của nguồn đúng và thời gian trả lời. Chấm riêng độ chính xác của trích dẫn.', 'Measure how often the correct article appears, its rank and response latency on a labeled question set. Score citation accuracy separately.'),
  },
  {
    label: tr('Tự chọn tham số', 'Parameter tuning'), icon: Gauge,
    title: tr('Khi kho luật lớn lên, cần tìm trong bao nhiêu cụm?', 'How many clusters should we search as the collection grows?'),
    current: tr('Bộ V4 có 371.288 vector chia thành 16 cụm. Mỗi câu hỏi mặc định dò 8 cụm và lấy 9 kết quả. Các giá trị này được chọn từ thử nghiệm trên bộ dữ liệu trước.', 'V4 has 371,288 vectors in 16 clusters. By default, each query probes eight clusters and returns nine results. These settings come from tests on the previous dataset.'),
    steps: [tr('Lấy mẫu', 'Sample queries'), tr('Thử cấu hình', 'Test settings'), tr('Đo độ bao phủ', 'Measure recall'), tr('Chọn theo độ trễ', 'Compare latency')],
    proposal: tr('Khi dữ liệu tăng hoặc phân bố thay đổi, thử lại số cụm K, số cụm cần dò nProbe, độ sâu tìm kiếm HNSW efSearch và số kết quả topK trên một bản sao. Chỉ thay K sau khi đã phân cụm lại và kiểm tra vị trí các bản sao.', 'As the collection grows or shifts, test the cluster count K, probe count nProbe, HNSW search depth efSearch and result count topK on a copy. Change K only after reclustering and checking replica placement.'),
    measure: tr('So với tìm kiếm vét cạn để đo Recall@K. Trong các cấu hình đạt yêu cầu về độ bao phủ, chọn p95 thấp nhất rồi kiểm tra lại bằng tập câu hỏi độc lập.', 'Measure Recall@K against exhaustive search. Among the configurations that meet the recall target, choose the lowest p95 latency and validate on a separate set of questions.'),
  },
]

export function ScaleRoadmap() {
  const [index, setIndex] = useState(0)
  const topic = topics[index]
  const back = new URL(location.href)
  back.searchParams.delete('view')
  return <main className="scale-map">
    <div className="stage-heading">
      <div>
        <h1>{tr('Hướng phát triển', 'Future work')}</h1>
        <p>{tr('Các đề xuất cho phiên bản tiếp theo của hệ thống tra cứu luật.', 'Proposals for the next version of the legal search system.')}</p>
      </div>
      <a className="scale-link" href={back.href}><ArrowLeft size={16}/> {back.searchParams.has('layout') ? tr('Mô phỏng AWS', 'AWS simulation') : tr('Phương án mở rộng', 'Scaling plan')}</a>
    </div>
    <div className="scale-roadmap">
      <div role="group" aria-label={tr('Chọn hướng phát triển', 'Select a proposal')}>
        {topics.map(({ label, icon: Icon }, i) => <button key={label} aria-pressed={index === i}
          onClick={() => setIndex(i)}><Icon size={18}/>{label}<ChevronRight size={16}/></button>)}
      </div>
      <article aria-live="polite">
        <h2>{topic.title}</h2>
        <p>{topic.current}</p>
        <h3>{tr('Phương án đề xuất', 'Proposed approach')}</h3>
        <ol>{topic.steps.map((step, i) => <li key={step}>{step}{i < topic.steps.length - 1 && <ArrowRight size={16}/>}</li>)}</ol>
        <p>{topic.proposal}</p>
        <h3>{tr('Cách kiểm chứng', 'How to test it')}</h3>
        <p>{topic.measure}</p>
      </article>
    </div>
  </main>
}
