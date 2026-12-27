import { tr } from '../language.ts'
import type { Scenario, Step } from '../schema.ts'
import { edge, metric, node } from '../diagram/parts.ts'

export const loadOptions = [
  { value: 0, label: tr('1 worker trên 1 GPU', '1 worker on 1 GPU') },
  { value: 2, label: tr('2 worker dùng chung 1 GPU', '2 workers sharing 1 GPU') },
  { value: 3, label: tr('2 worker, mỗi worker 1 GPU', '2 workers on separate GPUs') },
] as const

const scenarios = [tr('Một câu', 'One question'), tr('Hỏi cùng lúc', 'Simultaneous queries'), tr('Chung GPU', 'Shared GPU'), tr('GPU riêng', 'Dedicated GPUs')]
const vectorsPerGpu = 6

export function loadStep(i: number, n = i === 0 ? 1 : 12): Step {
  const twoWorkers = i === 2 || i === 3
  const capacity = i === 3 ? vectorsPerGpu * 2 : vectorsPerGpu
  const done = Math.min(n, capacity)
  const waiting = n - done
  const onB = twoWorkers ? Math.floor(done / 2) : 0
  const onA = done - onB
  const worker = (id: string, label: string, y: number, count: number) =>
    node('embed', 85, y, {
      id, label, badge: `${count} vector`,
      detail: `${label} ${tr('chạy BGE-M3 để tạo vector. Trong giây đầu, tiến trình này xử lý', 'runs BGE-M3 to embed questions. In the first second it processes')} ${count} ${tr('câu.', 'queries.')}`,
      status: count === 0 ? 'muted' : waiting ? 'busy' : 'ok',
    })

  let plan = tr('Các câu chưa có trong cache xếp hàng để một worker chạy BGE-M3 tạo vector.', 'Uncached questions wait for a BGE-M3 worker to compute their vectors.')
  if (i === 2) plan = tr('Hai worker chia việc nhưng cùng dùng một GPU. Tổng công suất vẫn chỉ là 6 vector/giây.', 'Two workers split the work on one GPU. Total capacity stays at six vectors per second.')
  if (i === 3) plan = `${tr('Mỗi worker dùng một GPU riêng. Worker A tạo', 'Each worker has its own GPU. Worker A generates')} ${onA} ${tr('vector, worker B tạo', 'vectors and worker B generates')} ${onB} vector.`
  return {
    name: scenarios[i],
    title: waiting ? `${waiting} ${tr('câu phải đợi', 'queries waiting')}` : tr('Đã tạo đủ vector', 'All vectors ready'),
    evidence: 'Mô phỏng',
    body: `${plan} ${tr('Sau một giây,', 'After one second,')} ${done} ${tr('trong', 'of')} ${n} ${tr('câu đã có vector.', 'queries have vectors.')}`,
    note: twoWorkers
      ? tr('Ví dụ giả định hai worker chia đều tải. Tốc độ thực tế còn phụ thuộc độ dài câu, cách gom lô và GPU.', 'The example assumes an even split across workers. Real throughput depends on input length, batching and the GPU.')
      : tr('Mỗi câu trong ví dụ đều khác nhau. Tạo xong vector, Coordinator mới dùng nó để tìm các đoạn luật liên quan.', 'Every question is unique. Once the vector is ready, the Coordinator can search for related legal passages.'),
    metrics: [
      metric(tr('Đã tạo vector', 'Embedded'), `${done}/${n} ${tr('câu', 'queries')}`),
      metric(tr('Còn chờ', 'Waiting'), `${waiting} ${tr('câu', 'queries')}`, waiting ? 'red' : 'green'),
      metric(tr('Công suất', 'Throughput'), `${capacity} vector/s`),
    ],
    scene: {
      nodes: [
        node('people', 15, 50, { count: n, badge: n + tr(' người', ' users'), detail: tr('Mỗi người gửi một câu mới. Coordinator yêu cầu Embedding Service tạo vector cho từng câu.', 'Each user sends a new question. The Coordinator requests an embedding for each one.') }),
        node('queue', 50, 50, { id: 'waiting', badge: waiting + tr(' câu', ' queries'), status: waiting ? 'busy' : 'ok',
          detail: tr('Hàng chờ của Embedding Service giữ các câu cần tạo vector cho đến khi worker nhận việc.', 'The Embedding Service holds pending questions until a worker is available.') }),
        worker('a', twoWorkers ? 'Worker A' : 'Worker BGE-M3', twoWorkers ? 24 : 50, onA),
        ...(twoWorkers ? [worker('b', 'Worker B', 76, onB)] : []),
      ],
      edges: [
        edge('people', 'waiting', 0), edge('waiting', 'a', 1),
        ...(twoWorkers ? [edge('waiting', 'b', 1, onB ? 'request' : 'idle')] : []),
      ],
      zones: [{
        ids: twoWorkers ? ['a', 'b'] : ['a'],
        label: i === 3 ? tr('2 GPU riêng', '2 separate GPUs') : twoWorkers ? tr('Chung 1 GPU', '1 shared GPU') : '1 GPU',
        tone: 'purple',
      }],
    },
  }
}

export const load: Scenario = {
  id: 'load', lab: 'load', title: tr('Hàng chờ tạo vector', 'Embedding queue'),
  summary: `${tr('Mỗi người gửi một câu mới cùng lúc. Giả sử mỗi GPU tạo được', 'Everyone submits a different question at the same time. Assume each GPU produces')} ${vectorsPerGpu} ${tr('vector/giây.', 'vectors per second.')}`,
  steps: scenarios.map((_, i) => loadStep(i)),
}
