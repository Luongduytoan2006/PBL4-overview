import { tr } from '../language.ts'
import type { Scenario, Step } from '../schema.ts'
import { phases } from '../trace.ts'
import type { Guide } from './guide.ts'

function outageGuide(step: Step): Guide {
  const { nodes, edges } = step.scene
  const failed = nodes.filter(n => n.status === 'down').map(n => n.label).join(', ')
  const targets = nodes.find(n => n.id === 'coord')!.badge
  const retry = edges.find(e => e.kind === 'error')
  const problem = retry
    ? tr('Đang đọc ', 'While reading ') + retry.label + tr(' thì mất kết nối. Có thể đổi sang bản sao nào?', ' the connection fails. Which replica can take over?')
    : failed
      ? failed + tr(' đã ngắt kết nối. Trong các cụm ', ' disconnected. Which of ') + targets + tr(', cụm nào còn đọc được?', ' can still be read?')
      : tr('Ba cụm ', 'Three clusters ') + targets + tr(' được chia cho hai node. Các lệnh đọc chạy theo thứ tự nào?', ' share two nodes. In what order do the reads run?')
  const stages: Guide['stages'] = phases(step.scene).map(at => {
    const batch = edges.filter(e => e.at === at && e.kind !== 'idle')
    const messages = batch.map(e => {
      const node = nodes.find(n => n.id === (e.from === 'coord' ? e.to : e.from))!.label
      if (e.kind === 'error') return node + tr(' báo UNAVAILABLE khi đọc ', ' reports UNAVAILABLE for ') + e.label + tr('. Coordinator loại node này khỏi các lệnh tiếp theo.', '. The Coordinator skips this node for the remaining reads.')
      if (e.kind === 'request') return tr('Coordinator gửi vector câu hỏi đến ', 'The Coordinator sends the query vector to ') + node + tr(' để tìm trong cụm ', ' to search cluster ') + e.label + '.'
      const request = edges.find(r => r.to === e.from && r.at === at - 1)
      return node + tr(' trả ID và điểm tương đồng của các đoạn thuộc cụm ', ' returns passage IDs and scores for cluster ') + request?.label + '.'
    })
    const name = batch.some(e => e.kind === 'error') ? tr('Mất kết nối', 'Read failed')
      : batch.some(e => e.kind === 'request') ? (at ? tr('Đọc tiếp', 'Next read') : tr('Gửi truy vấn', 'Send query'))
      : tr('Nhận ID', 'Receive IDs')
    return [name, messages.join(' ')]
  })
  if (!stages.length) stages.push([tr('Dừng tra cứu', 'Stop search'), tr('Coordinator không tìm được bản đọc nào cho ba cụm nên không gửi lệnh xuống node.', 'No copy of any selected cluster is available, so the Coordinator sends no storage requests.')])
  const completed = edges.filter(e => e.kind === 'response').length
  const recap = !completed
    ? tr('Kiểm tra cả hai bản của từng cụm → không còn tuyến đọc → báo HTTP 503. Không thể dùng bản sao lưu để trả lời trực tiếp.', 'Check both copies of each cluster → no readable routes → return HTTP 503. Backups cannot serve live queries.')
    : completed < 3
      ? tr('Bỏ qua cụm mất cả hai bản → gộp ID từ các cụm còn đọc được → trả HTTP 200 kèm cảnh báo thiếu kết quả.', 'Skip clusters with both copies offline → merge IDs from reachable clusters → return HTTP 200 with a partial-results warning.')
      : retry
        ? tr('Gặp lỗi giữa lượt → gửi lại đúng cụm đến bản sao → gộp đủ ba danh sách ID. Không cần chạy lại các lệnh đã thành công.', 'Read fails mid-query → retry that cluster on its replica → merge all three ID lists without repeating successful calls.')
        : failed
          ? tr('Loại node mất kết nối → chọn một bản còn đọc được cho từng cụm → gộp đủ ba danh sách ID. Mỗi cụm chỉ cần một bản phản hồi.', 'Skip unavailable nodes → choose one available copy per cluster → merge all three ID lists. One response per cluster suffices.')
          : tr('Chọn bản chính → đọc song song trên hai node → gộp ba danh sách ID. Hai cụm trên cùng node được đọc lần lượt.', 'Choose primary copies → query two nodes in parallel → merge three ID lists. Reads on the same node run in sequence.')
  return { problem, stages, recap }
}

function emptyGuide(index: number): Guide {
  const problem = [
    tr('Cả tám cụm đều đọc được nhưng chưa có vector. Backend sẽ nhận gì?', 'All eight clusters are readable but empty. What does the Backend receive?'),
    tr('Node 2 và Node 3 mất kết nối. Nếu chỉ còn Node 1, có thể trả đủ chín đoạn luật không?', 'Nodes 2 and 3 are offline. Can Node 1 return all nine passages?'),
    tr('Cả ba node đều ngắt kết nối. Có vector câu hỏi thì còn tra cứu được không?', 'All three nodes are offline. Is a query vector enough to continue?'),
    tr('API Embedding mất kết nối. Coordinator có thể chọn cụm để tìm luật không?', 'The Embedding API is down. Can the Coordinator still select clusters?'),
  ][index]
  const stages: Guide['stages'] = [[tr('Gửi câu hỏi', 'Send question'), tr('Backend gửi câu hỏi cho Coordinator để tìm tối đa chín đoạn luật trong tám cụm.', 'The Backend asks the Coordinator for up to nine passages from eight clusters.')]]
  if (index !== 3) stages.push(
    [tr('Gọi Embedding', 'Get embedding'), tr('Coordinator gửi văn bản câu hỏi qua gRPC để lấy vector dùng khi tìm kiếm.', 'The Coordinator sends the question text over gRPC to obtain a search vector.')],
    [tr('Nhận vector', 'Receive vector'), tr('Embedding trả vector 1.024 chiều. Coordinator so với 16 tâm cụm để chọn tám cụm gần nhất.', 'Embedding returns 1,024 values. The Coordinator compares them with 16 centroids and selects the closest eight.')],
  )
  if (index === 0) stages.push(
    [tr('Đọc tám cụm', 'Read clusters'), tr('Coordinator giao bốn cụm cho Node 1 và bốn cụm cho Node 2. Mỗi cụm nhận một lệnh tìm riêng.', 'Nodes 1 and 2 each search four clusters, with one call per cluster.')],
    [tr('Không có ID', 'No matches'), tr('Cả hai node trả danh sách rỗng. Không có ID để lấy văn bản từ DB luật.', 'Both nodes return empty lists. There are no IDs to fetch from the law database.')],
  )
  if (index === 1) stages.push(
    [tr('Đọc sáu cụm', 'Read six'), tr('Coordinator chỉ gửi lệnh cho sáu cụm có bản trên Node 1 và đánh dấu hai cụm không đọc được.', 'The Coordinator routes six clusters to Node 1 and flags the two unavailable clusters.')],
    [tr('Gộp ID', 'Merge IDs'), tr('Node 1 trả ID và điểm tương đồng. Coordinator xếp hạng và loại ID trùng.', 'Node 1 returns IDs and scores. The Coordinator ranks matches and removes duplicates.')],
    [tr('Tra DB luật', 'Fetch text'), tr('Coordinator dùng các ID đã chọn để yêu cầu PostgreSQL trả văn bản tương ứng.', 'The Coordinator asks PostgreSQL for the text associated with the selected IDs.')],
    [tr('Nhận văn bản', 'Receive text'), tr('DB luật trả năm đoạn. Coordinator ghép từng đoạn với ID và điểm của nó.', 'The law database returns five passages. The Coordinator attaches each passage to its ID and score.')],
  )
  stages.push([
    index < 2 ? tr('Trả kết quả', 'Return results') : tr('Báo lỗi', 'Return error'),
    [
      tr('Coordinator trả HTTP 200 kèm danh sách rỗng vì cả tám cụm đã phản hồi.', 'The Coordinator returns HTTP 200 with an empty list because all eight clusters replied.'),
      tr('Coordinator trả HTTP 200 kèm năm đoạn luật và cảnh báo thiếu kết quả do hai cụm chưa được đọc.', 'The Coordinator returns HTTP 200 with five passages and warns that two clusters were skipped.'),
      tr('Không có bản nào của tám cụm cho phép đọc. Coordinator báo 503 NO_AVAILABLE_ROUTES cho Backend.', 'No selected cluster has a readable copy. The Coordinator returns 503 NO_AVAILABLE_ROUTES to the Backend.'),
      tr('Coordinator biết API Embedding đã ngắt kết nối nên trả HTTP 503 ngay, trước khi gọi Storage.', 'The Embedding API is known to be offline. The Coordinator returns HTTP 503 before contacting storage.'),
    ][index],
  ])
  const recap = [
    tr('Tạo vector → đọc đủ tám cụm → nhận danh sách rỗng. Không có ID để tra DB luật, nhưng lượt đọc vẫn thành công.', 'Embed the question → read all eight clusters → receive no matches. Search succeeds with no IDs to fetch from the law database.'),
    tr('Đọc sáu cụm còn lại → gộp ID → lấy năm đoạn từ DB luật. Người dùng vẫn có nguồn để xem và biết kết quả có thể thiếu.', 'Read six available clusters → merge IDs → fetch five passages. Users can review the sources and see that coverage is incomplete.'),
    tr('Có vector → chọn tám cụm → không tìm được bản đọc → tạm dừng. Cần khôi phục ít nhất một tuyến trước khi thử lại.', 'Get the vector → select eight clusters → find no readable copies → pause. Restore at least one read route before retrying.'),
    tr('Phát hiện API mất kết nối → dừng trước bước chọn cụm → báo gián đoạn. Không có lệnh nào được gửi tới Storage.', 'Detect an unavailable API → stop before cluster selection → report the outage. No storage calls are sent.'),
  ][index]
  return { problem, stages, recap }
}

function routingGuide(step: Step, index: number, custom: boolean): Guide {
  const target = step.scene.edges.find(e => e.kind === 'request')?.to
  if (!target) return {
    problem: tr('Cả Node 2 và Node 3 đều không đọc được. Node 1 có thể thay thế không?', 'Nodes 2 and 3 are unavailable. Can Node 1 take over?'),
    stages: [[tr('Kiểm tra bản', 'Check replicas'), tr('Node 1 không giữ cụm #10. Coordinator dừng trước khi gửi lệnh gRPC.', 'Node 1 has no copy of #10. The Coordinator stops before sending a gRPC request.')]],
    recap: tr('Lọc các node giữ #10 → kiểm tra kết nối → dừng vì cả hai bản đều không đọc được. Nếu chỉ hỏi cụm này, API trả 503.', 'Find the owners of #10 → check connectivity → stop because both copies are unavailable. A query for this cluster alone returns 503.'),
  }
  const node = step.scene.nodes.find(n => n.id === target)!.label
  const problem = custom ? tr('Với tải và tình trạng kết nối đã chọn, bản nào sẽ phục vụ cụm #10?', 'Given the selected load and connectivity, which copy will serve #10?') : [
    tr('A xử lý sáu RPC, B xử lý ba. Nên gửi yêu cầu đọc cụm #10 đến đâu?', 'A handles six RPCs and B handles three. Which copy should serve #10?'),
    tr('A chỉ có một RPC, còn B đang rảnh. Adaptive có chuyển lượt đọc sang B không?', 'A has one RPC and B is idle. Will Adaptive switch to B?'),
    tr('Chưa đủ mẫu độ trễ trong 30 giây. Coordinator chọn bản đọc dựa vào đâu?', 'There are too few latency samples in the last 30 seconds. How does the Coordinator choose?'),
    tr('Hai node cùng xử lý ba RPC nhưng độ trễ khác nhau. Bản nào được ưu tiên?', 'Both nodes handle three RPCs but their latency differs. Which copy wins?'),
  ][index]
  return {
    problem,
    stages: [
      [tr('Chọn bản đọc', 'Select replica'), step.body + tr(' Coordinator gửi vector câu hỏi và mã cụm #10 đến ', ' The Coordinator sends the query vector and cluster ID #10 to ') + node + '.'],
      [tr('Nhận kết quả', 'Receive IDs'), node + tr(' trả ID và điểm của các đoạn gần nhất trong cụm #10 để Coordinator gộp kết quả.', ' returns IDs and scores from #10 for the Coordinator to merge.')],
    ],
    recap: step.metrics[0].value + tr(' chọn ', ' selects ') + node + tr(' cho lượt đọc này. Hai vị trí lưu của cụm #10 vẫn giữ nguyên.', ' for this read. Both copies of #10 remain in place.'),
  }
}

function cacheGuide(step: Step, index: number, custom: boolean): Guide {
  const result = step.metrics[2].value
  if (!step.example) {
    const restart = step.title === tr('Mở lại dịch vụ', 'Service restarted')
    return {
      problem: restart ? tr('Sau khi khởi động lại Embedding, vector cũ còn ở đâu?', 'Where are cached vectors after Embedding restarts?')
        : tr('Khi thời gian trôi qua, những vector nào còn dùng được?', 'Which vectors remain usable after time advances?'),
      stages: [[restart ? tr('Xóa RAM', 'Clear RAM') : tr('Kiểm tra hạn', 'Check expiry'), step.body]],
      recap: restart ? tr('L1 mất khi tiến trình dừng. Ở lần hỏi sau, dịch vụ có thể nạp lại vector còn hạn từ SQLite.', 'L1 disappears when the process stops. The next request can reload an unexpired vector from SQLite.')
        : tr('Dịch vụ bỏ các mục hết hạn. Lần hỏi sau chỉ cần tính lại nếu cả hai tầng đều thiếu vector hợp lệ.', 'Expired entries are discarded. The next request needs inference only if neither tier holds a valid vector.'),
    }
  }
  const problem = custom ? tr('Với nội dung cache hiện tại, câu vừa chọn cần chạy GPU hay có thể dùng lại vector?', 'Can the selected question reuse a vector, or does it require GPU inference?') : [
    tr('Câu hỏi mới chưa có trong bộ đệm. Dịch vụ tạo và lưu vector như thế nào?', 'A new question has no cached vector. How is it computed and stored?'),
    tr('Cùng câu hỏi vừa được gửi lại. Có cần truy cập ổ đĩa hay GPU không?', 'The same question arrives again. Is disk or GPU access needed?'),
    '',
    tr('Sau khi khởi động lại, RAM trống. Dịch vụ lấy lại vector bằng cách nào?', 'RAM is empty after restart. How can the service recover the vector?'),
    '',
    tr('Sau 24 giờ, cả hai tầng đều hết hạn. Hỏi lại cần tính gì?', 'Both entries have expired after 24 hours. What must be recomputed?'),
  ][index]
  const stages: Guide['stages'] = [
    [tr('Gửi câu hỏi', 'Send question'), tr('Coordinator gửi câu hỏi qua gRPC. Embedding dùng khóa của câu hỏi để tra bộ đệm.', 'The Coordinator sends the question over gRPC. Embedding uses its key to search the cache.')],
    [tr('Tra RAM', 'Check RAM'), tr('Dịch vụ tìm trong L1 xem khóa này còn vector hợp lệ hay không.', 'The service checks L1 for an unexpired vector under this key.')],
    result === 'RAM' ? [tr('Trúng RAM', 'RAM hit'), tr('L1 trả vector và đánh dấu vừa dùng. Thời hạn cũ giữ nguyên.', 'L1 returns the vector and updates recency without extending expiry.')]
      : [tr('Trượt RAM', 'RAM miss'), tr('L1 không có vector còn hạn. Dịch vụ chuyển sang tra ổ đĩa.', 'L1 has no valid vector. The service moves on to disk.')],
  ]
  if (result !== 'RAM') stages.push(
    [tr('Tra SQLite', 'Check SQLite'), tr('Dịch vụ tìm cùng khóa trong bảng cache SQLite trên đĩa và kiểm tra hạn dùng.', 'The service looks up the same key in SQLite on disk and checks expiry.')],
    result === 'DISK' ? [tr('Trúng đĩa', 'Disk hit'), tr('SQLite trả vector còn hạn và tăng bộ đếm số lần dùng. Dịch vụ bỏ qua GPU.', 'SQLite returns the valid vector and increments its usage count. The service skips the GPU.')]
      : [tr('Trượt đĩa', 'Disk miss'), tr('SQLite cũng thiếu vector hợp lệ. Dịch vụ phải tính từ văn bản câu hỏi.', 'SQLite has no valid vector either. The question text must be embedded.')],
  )
  if (result === 'MISS') stages.push(
    [tr('Gọi BGE-M3', 'Run BGE-M3'), tr('API đưa câu hỏi vào lô để worker Python chạy BGE-M3 trên GPU.', 'The API batches the question for the Python worker to run BGE-M3 on the GPU.')],
    [tr('Nhận vector', 'Get vector'), tr('Worker trả vector 1.024 chiều cho API Embedding.', 'The worker returns the 1,024-dimensional vector to the Embedding API.')],
  )
  if (result !== 'RAM') stages.push([tr('Ghi RAM', 'Write RAM'), tr('API đưa vector vào L1 để lần hỏi gần nhất có thể đọc nhanh. Hạn dùng tối đa là 10 phút và không vượt hạn L2.', 'The API caches the vector in L1 for quick reuse, for up to ten minutes and never past L2 expiry.')])
  if (result === 'MISS') stages.push([tr('Ghi SQLite', 'Write SQLite'), tr('API lưu khóa và vector vào SQLite với hạn 24 giờ để dùng lại sau khi khởi động lại.', 'The API stores the key and vector in SQLite for 24 hours so they can survive a restart.')])
  stages.push([tr('Trả vector', 'Return vector'), tr('API trả vector cho Coordinator để chọn cụm. Coordinator vẫn phải truy vấn các node để tìm đoạn luật.', 'The API returns the vector for cluster selection. The Coordinator still queries storage for legal passages.')])
  const recap = result === 'RAM'
    ? tr('Tra RAM → lấy vector còn hạn → trả cho Coordinator. Lượt hỏi này bỏ qua cả ổ đĩa và GPU.', 'Check RAM → reuse the valid vector → reply to the Coordinator. The request skips both disk and GPU.')
    : result === 'DISK'
      ? tr('Trượt RAM → đọc SQLite → nạp lại RAM → trả vector. Bản trên đĩa giúp tránh chạy lại BGE-M3.', 'Miss in RAM → read SQLite → refill RAM → return the vector. The disk copy avoids running BGE-M3 again.')
      : tr('Tra RAM → tra SQLite → chạy BGE-M3 → lưu vào cả hai tầng → trả vector. Lần hỏi lại có thể bỏ qua GPU.', 'Check RAM → check SQLite → run BGE-M3 → store in both tiers → return the vector. Repeat queries can skip the GPU.')
  return { problem, stages, recap }
}

function loadGuide(step: Step): Guide {
  const workers = step.scene.nodes.filter(n => n.id === 'a' || n.id === 'b')
  const count = step.scene.nodes.find(n => n.id === 'people')!.count
  const shared = workers.length > 1 && step.metrics[2].value === '6 vector/s'
  const problem = workers.length === 1
    ? tr('Một worker nhận ', 'One worker receives ') + count + tr(' câu hỏi chưa có trong cache. Sau một giây, còn bao nhiêu câu phải đợi?', ' uncached queries. How many will still be waiting after one second?')
    : shared
      ? tr('Hai worker dùng chung một GPU. Chia việc có tăng được số vector tạo trong một giây không?', 'Two workers share one GPU. Can splitting the work increase throughput?')
      : tr('Mỗi worker có GPU riêng. Hai máy có xử lý hết hàng chờ trong một giây không?', 'Each worker has its own GPU. Can they clear the queue in one second?')
  return {
    problem,
    stages: [
      [tr('Xếp hàng', 'Queue queries'), tr('Embedding nhận ', 'Embedding receives ') + count + tr(' câu khác nhau chưa có vector và đưa vào hàng chờ.', ' distinct uncached queries and queues them for inference.')],
      [tr('Chia việc', 'Assign work'), workers.map(n => n.detail).join(' ') + tr(' Số câu còn đợi sau một giây là ', ' Still queued after one second — ') + step.metrics[1].value + '.'],
    ],
    recap: workers.length === 1
      ? tr('Xếp hàng → worker tạo vector → trả cho Coordinator. Với một GPU, tối đa sáu câu được xử lý trong giây đầu của mô phỏng.', 'Queue requests → compute vectors → return them to the Coordinator. One simulated GPU processes up to six questions in the first second.')
      : shared
        ? tr('Chia hàng chờ cho hai worker → cùng dùng một GPU → tổng công suất vẫn là sáu vector mỗi giây. Thêm tiến trình chưa tăng công suất GPU.', 'Split the queue → share one GPU → throughput stays at six vectors per second. Adding a worker does not increase GPU capacity.')
        : tr('Chia hàng chờ → hai GPU tính song song → gộp kết quả. Mô phỏng xử lý tối đa 12 câu mỗi giây khi chia đều tải.', 'Split the queue → compute on two GPUs in parallel → combine results. This simulation handles up to 12 questions per second with balanced load.'),
  }
}

export function queryGuide(scenario: Scenario, index: number, step: Step): Guide {
  const custom = step !== scenario.steps[index]
  switch (scenario.lab) {
    case 'offline': return outageGuide(step)
    case 'empty': return emptyGuide(index)
    case 'routing': return routingGuide(step, index, custom)
    case 'cache': return cacheGuide(step, index, custom)
    case 'load': return loadGuide(step)
    default: throw new Error('Unknown query scenario ' + scenario.id)
  }
}
