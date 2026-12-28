import { BrainCircuit, Database, Network, Server, ShieldCheck } from 'lucide-react'
import { tr } from './language.ts'
import './ScaleOverview.css'

const changes = [
  {
    icon: Server, need: tr('Nhiều người truy cập', 'More users'),
    change: tr('1 → 2 Backend', '1 → 2 backends'),
    reason: tr('Bộ cân bằng tải API (ALB) chia yêu cầu cho hai Backend dùng chung cơ sở dữ liệu ứng dụng.',
      'An API load balancer (ALB) distributes requests across two backends sharing the application database.'),
  },
  {
    icon: Network, need: tr('Điều phối bị gián đoạn', 'Coordinator failure'),
    change: tr('1 → 2 Coordinator', '1 → 2 coordinators'),
    reason: tr('Khi một Coordinator dừng, ALB nội bộ chuyển yêu cầu tra cứu mới sang Coordinator còn lại.',
      'If one Coordinator stops, an internal ALB sends new searches to the other.'),
  },
  {
    icon: BrainCircuit, need: tr('GPU quá tải', 'GPU overload'),
    change: tr('1 → 3 GPU', '1 → 3 GPUs'),
    reason: tr('ALB gRPC chia yêu cầu tạo vector cho ba dịch vụ Embedding, mỗi dịch vụ dùng một GPU.',
      'A gRPC ALB distributes embedding requests across three services, each with its own GPU.'),
  },
  {
    icon: Database, need: tr('Kho vector tăng', 'More vectors'),
    change: tr('3 → 6 nút lưu trữ', '3 → 6 storage nodes'),
    reason: tr('Phân bổ lại các cụm trên sáu nút, giữ hai bản của mỗi cụm ở hai vùng sẵn sàng khác nhau.',
      'Redistribute clusters across six nodes and keep each cluster’s two replicas in separate availability zones.'),
  },
  {
    icon: ShieldCheck, need: tr('Mất cả hai bản', 'Both replicas lost'),
    change: tr('Kho sao lưu độc lập', 'Independent backups'),
    reason: tr('Giữ năm bản sao lưu đã kiểm tra, gồm dữ liệu sáu nút, tâm cụm và cơ sở dữ liệu luật.',
      'Keep five verified backups covering all six nodes, cluster centroids and the legal database.'),
  },
]

export function ScaleOverview() {
  return <section className="scale-overview">
    <h1>{tr('Đề xuất mở rộng theo từng vấn đề', 'Proposed changes by workload and risk')}</h1>
    {changes.map(({icon: Icon, need, change, reason}) => <article key={need}>
      <Icon size={22}/>
      <div><h2>{need}</h2><strong>{change}</strong></div>
      <p>{reason}</p>
    </article>)}
  </section>
}
