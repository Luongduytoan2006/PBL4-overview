import { tr } from './language.ts'
import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, ChevronLeft, CodeXml, FlaskConical, Lightbulb, MessageSquareText, Microscope, MousePointerClick, X } from 'lucide-react'
import type { Guide } from './labs/guide.ts'
import type { Scenario, Unit, Step } from './schema.ts'
import type { Location } from './navigation.ts'
import { href, mapHref } from './navigation.ts'
import { hops } from './question.ts'
import { ScanFlow } from './ScanFlow.tsx'
import { catalog } from './Navigation.tsx'
import { HopText, type Trace } from './Stage.tsx'

const areas: Record<string, number> = {
  client: 1, fe: 1, be: 1, appdb: 1, llm: 1, coord: 2, centers: 2, gather: 2,
  n1: 3, n2: 3, n3: 3, wal: 3, data: 3, index: 3, embed: 4, gpu: 4, queue: 4, l1: 4, l2: 4,
}

const tech: Partial<Record<string, string>> = {
  fe: 'React · TypeScript', be: 'Node.js · Express', appdb: 'PostgreSQL', laws: 'PostgreSQL',
  coord: 'C# · .NET 9', embed: 'ASP.NET Core · gRPC', gpu: 'Python · BGE-M3',
  l1: tr('RAM · LRU · 10 phút', 'RAM · LRU · 10 min'), l2: tr('SQLite · LFU · 24 giờ', 'SQLite · LFU · 24 hours'),
  n1: 'Python · FAISS', n2: 'Python · FAISS', n3: 'Python · FAISS',
  index: 'FAISS · HNSW', wal: 'CRC32 · fsync', data: 'data.bin · fsync',
}

const storageReason = tr('Python điều phối việc đọc ghi và gọi FAISS để tìm trong RAM. Mỗi node quản lý tệp và chỉ mục của riêng mình.', 'Python handles reads and writes and calls FAISS for in-memory search. Each node manages its own files and indexes.')
const profiles: Partial<Record<string, [string, string]>> = {
  fe: ['HTTP · 6010', tr('React cập nhật danh sách nguồn ngay trên trang. TypeScript giúp kiểm tra cấu trúc dữ liệu khi viết giao diện.', 'React updates the list of sources in place. TypeScript checks the shape of the data during development.')],
  be: ['HTTP · 6011', tr('Express cho phép dùng chung bước kiểm tra đăng nhập trước khi từng tuyến xử lý tra cứu hoặc chat.', 'Express checks authentication in shared middleware before routing a search or chat request.')],
  appdb: ['PostgreSQL · 6002 (Compose)', tr('Backend đọc vai trò và trạng thái tài khoản từ bảng users trước khi chuyển yêu cầu. Với hội thoại, bảng chat_jobs lưu tiến độ xử lý câu hỏi.', 'The backend reads the account role and status from the users table before forwarding a request. For chat, the chat_jobs table tracks each question.')],
  laws: ['PostgreSQL · 6003', tr('ID ổn định nối kết quả từ nhiều node với văn bản gốc. Đổi lại, sau khi tìm vector cần thêm một lượt đọc.', 'Stable IDs link results from different nodes to the original text. Retrieving that text requires an extra read after vector search.')],
  coord: ['HTTP · 5267', tr('Coordinator gọi Embedding Service qua gRPC rồi truy vấn song song các node lưu trữ. C# cho phép hủy các lời gọi khi hết hạn.', 'The Coordinator calls the Embedding Service over gRPC and queries storage nodes in parallel. C# supports cancelling requests at the deadline.')],
  embed: ['gRPC · 50061 / HTTP · 50062', tr('Coordinator gọi cổng gRPC. Dashboard đọc cache và số liệu qua HTTP. Cổng thực tế phụ thuộc cấu hình khi khởi động.', 'The Coordinator uses gRPC. The internal dashboard reads cache metrics over HTTP. The ports depend on the startup settings.')],
  gpu: [tr('1.024 chiều · tối đa 512 token', '1,024 dimensions · 512 tokens max'), tr('Python dùng lại mô hình PyTorch đã có. Chỉ tiến trình này cần GPU để tính vector.', 'Python reuses the existing PyTorch model. Only this process needs a GPU to compute vectors.')],
  n1: ['gRPC · 50051 / REST · 8001', storageReason],
  n2: ['gRPC · 50052 / REST · 8002', storageReason],
  n3: ['gRPC · 50053 / REST · 8003', storageReason],
  l1: [tr('2.000 mục · 600 giây', '2,000 entries · 600 seconds'), tr('Lấy từ RAM giúp bỏ qua lượt đọc đĩa. Khi dịch vụ dừng, tầng này mất các mục đang lưu.', 'A RAM hit avoids a disk read. These entries disappear when the service stops.')],
  l2: [tr('65.536 mục · 86.400 giây', '65,536 entries · 86,400 seconds'), tr('SQLite giữ vector còn hạn sau khi khởi động lại. Dùng đĩa cục bộ giúp tránh một lượt mạng nhưng chỉ máy này dùng được tệp.', 'SQLite preserves unexpired vectors across restarts. Local disk avoids a network call but only this machine can access the file.')],
}

function Detail({ item, step, location, close, select }: {
  item: Unit; step: Step; location: Location; close: () => void; select: (id: string) => void
}) {
  const area = areas[item.id]
  const profile = profiles[item.id]
  const peers = step.scene.nodes.filter(other => step.scene.edges.some(link =>
    link.from === item.id && link.to === other.id || link.to === item.id && link.from === other.id))
  return <>
    <div className="panel-top">
      <span className="reading-label">{tr('Chi tiết khối', 'Component details')}</span>
      <button data-testid="close-detail" aria-label={tr('Đóng chi tiết', 'Close details')} className="icon" onClick={close}><X size={18}/></button>
    </div>
    <div className="explain-copy">
      <h2>{item.label}</h2>
      {tech[item.id] && <div className="technology">{tech[item.id]}</div>}
      <p>{item.detail ?? step.body}</p>
      {item.badge && <p className="status-label">{tr('Trạng thái hiện tại ·', 'Current state ·')} {item.badge}</p>}
      {profile && <div className="profile">
        <h3>{tr('Cấu hình mặc định', 'Default settings')}</h3>
        <code>{profile[0]}</code>
        <p>{profile[1]}</p>
      </div>}
      {peers.length > 0 && <div className="peer-list">
        <h3>{tr('Khối liên quan', 'Related components')}</h3>
        {peers.map(peer => <button key={peer.id} onClick={() => select(peer.id)}>{peer.label}<ArrowRight size={15}/></button>)}
      </div>}
      <div className="go-links">
        {area && (location.section !== 'toan-canh' || location.step !== area) &&
          <a data-testid="detail-area" href={mapHref(location.hop, area)}><Microscope size={16}/> {tr('Xem bên trong khu vực', 'Explore this area')}</a>}
      </div>
    </div>
    <button className="return-button" onClick={close}><ChevronLeft size={16}/>{tr('Quay lại lời dẫn', 'Back to walkthrough')}</button>
  </>
}

interface Props {
  location: Location
  step: Step
  scenario: Scenario
  selected?: Unit
  controls: ReactNode
  guide?: Guide
  trace: Trace | null
  select: (id?: string) => void
  previous: () => void
  next: () => void
  reset: () => void
  canGoBack: boolean
  atEnd: boolean
}

export function Explanation({ location, step, scenario, selected, controls, guide, trace, select, previous, next, reset, canGoBack, atEnd }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const position = location.step + 1
  const last = position === scenario.steps.length
  const map = location.section === 'toan-canh' && location.step === 0
  const hop = map && location.hop ? hops[location.hop - 1] : undefined
  const story = hop ?? step
  const lab = hop?.lab ?? scenario.lab
  const lastHop = map && location.hop === hops.length
  const start = map && !hop
  const custom = step !== scenario.steps[location.step]
  const stage = trace && guide?.stages[trace.index]
  const lastStage = trace && trace.index === trace.count - 1
  const routes = stage && trace ? trace.scene.edges.filter(edge => edge.kind !== 'idle') : []
  const crossing = routes.some(edge => edge.from !== routes[0].from && edge.to !== routes[0].to)
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = 0 }, [selected, location, trace?.index])
  return <aside data-testid="narrative" className="narrative" aria-label={tr('Lời dẫn', 'Walkthrough')}>
    {selected ?
      <Detail key={selected.id} item={selected} location={location} step={step} select={select} close={() => select()} />
      : <>
      <div className="panel-top">
        {guide && !custom ? <span className="reading-label">{stage && trace
          ? <>{tr('Chặng', 'Stage')} {trace.index + 1} <span>/ {trace.count}</span></>
          : <>{tr('Kịch bản', 'Scenario')} {position} <span>/ {scenario.steps.length}</span></>}</span>
          : custom ? <button className="reset-sample" onClick={reset}>{tr('Về mẫu', 'Reset')} {position}</button>
          : <span className="reading-label">{map ? hop ? <>{tr('Chặng', 'Hop')} {location.hop} <span>/ {hops.length}</span></> : tr('Toàn tuyến', 'Full path')
              : <>{location.section === 'toan-canh' ? tr('Khu vực', 'Area') : tr('Bước', 'Step')} {String(position).padStart(2, '0')} <span>/ {String(scenario.steps.length).padStart(2, '0')}</span></>}</span>}
        <span className="evidence">
          {step.evidence === 'Trong code' ? <CodeXml size={14}/> : <FlaskConical size={13}/>}
          {step.evidence === 'Trong code' ? tr('Trong code', 'In code') : tr('Mô phỏng', 'Simulation')}
        </span>
      </div>
      <div ref={scrollRef} className="explain-copy">
        <div key={scenario.id + location.step + '/' + location.hop} className="story-enter">
          {guide && <div className="case-problem">
            <h3>{tr('Tình huống', 'Situation')}</h3><p>{guide.problem}</p>
          </div>}
          <h2 aria-live="polite">{stage ? stage[0] : story.title}</h2>
          {stage && trace?.from && !crossing && <div className="case-route">{trace.from} <ArrowRight size={15}/> {trace.to}</div>}
          {!guide && controls}
          {step.example && !stage && <blockquote><MessageSquareText size={19}/><span>{step.example}</span></blockquote>}
          <p>{stage ? stage[1] : story.body}</p>
          {guide && lastStage && <div className="case-recap">
            <h3>{tr('Tóm tắt quy trình', 'Process recap')}</h3><p>{guide.recap}</p>
          </div>}
          {guide && controls}
          {(lab === 'scan' || lab === 'recovery' || lab === 'backup') && <ScanFlow/>}
          {hop && <a className="try-lab" data-testid="inside" href={mapHref(location.hop, hop.area)}>
            <Microscope size={17}/>{tr('Bên trong', 'Inside')} {scenario.steps[hop.area].name}<ArrowUpRight size={15}/></a>}
          {start && <p className="select-prompt"><MousePointerClick size={17}/>{tr('Chọn một khối để xem bên trong, hoặc theo câu hỏi của Mai từ đầu.', 'Select a component to look inside, or follow Mai’s question from the start.')}</p>}
          <div className="takeaway">
            <h3><Lightbulb size={17}/>{tr('Điểm cần nhớ', 'Key point')}</h3>
            <p>{story.note}</p>
          </div>
          {map && lab && <a className="try-lab" href={href('tinh-huong',lab)}>
            <FlaskConical size={16}/>{catalog['tinh-huong'].find(l => l.id === lab)?.title}<ArrowUpRight size={15}/></a>}
          {story.source && <details className="sources">
            <summary><CodeXml size={16}/>{tr('Đối chiếu mã nguồn', 'Source reference')}</summary>
            <code>{story.source}</code>
          </details>}
          {location.section === 'toan-canh' && !map && <p className="select-prompt"><MousePointerClick size={17}/>{tr('Chọn một khối trên bản đồ để mở chi tiết.', 'Select a component on the map to see details.')}</p>}
        </div>
      </div>
      <div className="step-actions">
        {trace && !guide && <HopText trace={trace}/>}
        {!start && <button className="prev" data-testid="previous" disabled={!canGoBack} onClick={previous}><ChevronLeft size={16}/>{tr('Quay lại', 'Back')}</button>}
        <button className="next" data-testid="next" disabled={!guide && !!lastStage} onClick={next}>
          {guide ? lastStage ? atEnd ? tr('Về toàn cảnh', 'Overview') : tr('Kịch bản sau', 'Next case')
            : tr('Tiếp theo', 'Next') : start ? tr('Theo câu hỏi của Mai', 'Follow Mai’s question') : lastHop ? tr('Toàn tuyến', 'Full path') : hop || trace ? tr('Chặng sau', 'Next hop')
            : atEnd ? (location.hop ? tr('Về câu hỏi', 'Back to question') : tr('Về toàn cảnh', 'Overview'))
            : last ? tr('Tình huống tiếp theo', 'Next scenario') : tr('Tiếp theo', 'Next')}<ArrowRight size={17}/>
        </button>
      </div>
    </>}
  </aside>
}

export function neighbor(location: Location, delta: 1 | -1) {
  const { section, id, step } = location
  const list = catalog[section]
  const index = list.findIndex(l => l.id === id)
  const nextStep = step + delta
  if (nextStep >= 0 && nextStep < list[index].steps.length) return href(section, id, nextStep, location.hop)
  const other = list[index + delta]
  return other ? href(section, other.id, delta > 0 ? 0 : other.steps.length - 1) : undefined
}
