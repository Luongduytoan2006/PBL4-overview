import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { en } from './language.ts'
import { Machine } from './Machine.tsx'

const nodes = {
  fe: [76, 279, 'Frontend'],
  be: [212, 211, 'Backend'],
  appdb: [76, 109, en ? 'App DB' : 'DB ứng dụng'],
  coord: [362, 286, 'Coordinator'],
  embed: [362, 88, 'Embedding'],
  n1: [574, 132, 'Node 1'],
  n2: [681, 259, 'Node 2'],
  n3: [574, 392, 'Node 3'],
  laws: [184, 375, en ? 'Law DB' : 'Kho luật'],
} as const

type Id = keyof typeof nodes
const routes: [Id, Id][] = [
  ['fe', 'be'], ['be', 'coord'], ['coord', 'embed'], ['coord', 'n1'],
  ['coord', 'n2'], ['coord', 'laws'], ['coord', 'n3'], ['be', 'appdb'],
]
const stages = [
  { ids: ['fe', 'be'], paths: [0], title: en ? 'A search in Vietnamese' : 'Từ câu hỏi của Mai',
    text: en ? '“What papers do I need to register a household business?”' : '“Đăng ký hộ kinh doanh cần giấy tờ gì?”' },
  { ids: ['be', 'appdb'], paths: [7], title: en ? 'Check the account' : 'Kiểm tra tài khoản',
    text: en ? 'The backend verifies the JWT and queries the app database using Mai’s ID.' : 'Backend xác minh JWT rồi dùng ID của Mai để hỏi DB ứng dụng.' },
  { ids: ['appdb', 'be'], paths: [7], reverse: true, title: en ? 'Confirm access' : 'Xác nhận quyền tra cứu',
    text: en ? 'The app database returns Mai’s account status and role.' : 'DB ứng dụng trả về trạng thái tài khoản và vai trò của Mai.' },
  { ids: ['be', 'coord'], paths: [1], title: en ? 'Forward the question' : 'Chuyển câu hỏi',
    text: en ? 'The account is active and the role matches the JWT, so the backend calls the Coordinator.' : 'Tài khoản hoạt động và vai trò khớp với JWT nên Backend gọi Coordinator.' },
  { ids: ['embed'], paths: [2], title: en ? 'Encode the question' : 'Mã hóa câu hỏi',
    text: en ? 'BGE-M3 encodes meaning as a vector of 1,024 numbers.' : 'BGE-M3 biểu diễn nghĩa của câu hỏi bằng một vector gồm 1.024 số.' },
  { ids: ['n1', 'n2'], paths: [3, 4], title: en ? 'Search in parallel' : 'Tìm song song',
    text: en ? 'In this example two nodes search their clusters and return passage IDs.' : 'Trong ví dụ này, hai nút tìm trong các cụm được chọn rồi trả về mã đoạn luật.' },
  { ids: ['laws'], paths: [5], title: en ? 'Verify the sources' : 'Đối chiếu nguồn',
    text: en ? 'The Coordinator ranks matches and reads published text from PostgreSQL.' : 'Coordinator xếp hạng, kiểm tra trạng thái công bố và lấy nội dung từ PostgreSQL.' },
  { ids: ['coord', 'be', 'fe'], paths: [1, 0], reverse: true, title: en ? 'Return the matches' : 'Trả kết quả',
    text: en ? 'The browser displays up to nine passages with links to the source texts.' : 'Qua Backend, Mai nhận tối đa chín đoạn luật và có thể mở từng văn bản gốc.' },
] satisfies { ids: string[]; paths: number[]; title: string; text: string; reverse?: boolean }[]

const descriptions: Record<Id, string> = {
  fe: en ? 'React renders the search form and the verified passages.' : 'React hiển thị ô tra cứu và các đoạn luật đã đối chiếu.',
  be: en ? 'Express authenticates the user and checks the request.' : 'Express xác thực người dùng và kiểm tra yêu cầu tra cứu.',
  appdb: en ? 'PostgreSQL returns the current account status and role to the backend.' : 'PostgreSQL trả về trạng thái và vai trò hiện tại của tài khoản cho Backend.',
  coord: en ? 'ASP.NET Core selects 8 of 16 clusters and merges their results.' : 'ASP.NET Core chọn 8 trong 16 cụm, gộp kết quả và loại mã trùng.',
  embed: en ? 'The gRPC service checks the cache before running BGE-M3 on the GPU.' : 'Dịch vụ gRPC tra bộ nhớ đệm trước khi chạy BGE-M3 trên GPU.',
  n1: en ? 'In this example Node 1 searches the HNSW index of cluster 15.' : 'Trong ví dụ này, nút 1 tìm trên chỉ mục HNSW của cụm 15.',
  n2: en ? 'Node 2 handles clusters 10 and 4 in separate gRPC calls.' : 'Nút 2 nhận hai lệnh gRPC riêng cho cụm 10 và cụm 4.',
  n3: en ? 'Node 3 can serve copies of clusters 10 and 4 if Node 2 fails.' : 'Nút 3 giữ bản sao của cụm 10 và cụm 4, có thể thay nút 2 khi gặp lỗi.',
  laws: en ? 'PostgreSQL stores original passages and their publication status.' : 'PostgreSQL lưu nội dung gốc và trạng thái công bố của từng đoạn luật.',
}

const width = 760, height = 470

function Wires({ step, selected, playing }: { step: number; selected?: Id; playing: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const element = canvas.current!
    const ctx = element.getContext('2d')
    if (!ctx) return
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    const { paths, reverse } = stages[step]
    let frame = 0
    const started = performance.now()
    function draw(time: number) {
      if (!ctx) return
      ctx.clearRect(0, 0, width, height)
      routes.forEach(([from, to], index) => {
        const [x, y] = nodes[from], [u, v] = nodes[to]
        const active = selected ? from === selected || to === selected : paths.includes(index)
        ctx.lineWidth = active ? 3.5 : 2.2
        ctx.strokeStyle = active ? '#e54658' : '#96a1b7'
        ctx.setLineDash(index > 5 && !active ? [6, 6] : [])
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(u, v)
        ctx.stroke()
        if (!active) return
        const p = playing ? ((time - started) / 1650) % 1 : .5
        const t = reverse ? 1 - p : p
        ctx.beginPath()
        ctx.setLineDash([])
        ctx.arc(x + (u - x) * t, y + (v - y) * t, 6.5, 0, Math.PI * 2)
        ctx.fillStyle = '#e54658'
        ctx.fill()
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 2.5
        ctx.stroke()
      })
      if (playing) frame = requestAnimationFrame(draw)
    }
    draw(started)
    return () => cancelAnimationFrame(frame)
  }, [step, selected, playing])
  return <canvas ref={canvas} width={width * 2} height={height * 2} aria-hidden="true"/>
}

export function Architecture() {
  const [step, setStep] = useState(0)
  const [selected, select] = useState<Id>()
  const [playing, play] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const stage = stages[step]
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => setStep(i => (i + 1) % stages.length), 4950)
    return () => clearInterval(timer)
  }, [playing])
  function move(amount: number) {
    select(undefined)
    play(false)
    setStep((step + amount + stages.length) % stages.length)
  }
  return <figure className="intro-figure" aria-label={en ? 'Interactive system diagram' : 'Sơ đồ hệ thống tương tác'}>
    <div className="intro-scene">
      <Wires step={step} selected={selected} playing={playing}/>
      {(Object.keys(nodes) as Id[]).map(id => {
        const [x, y, label] = nodes[id]
        return <button key={id} style={{ left: x / width * 100 + '%', top: y / height * 100 + '%' }}
          aria-pressed={id === selected} data-active={selected ? selected === id : stage.ids.includes(id)}
          onClick={() => { play(false); select(id === selected ? undefined : id) }}>
          <Machine id={id}/><span>{label}</span>
        </button>
      })}
    </div>
    <figcaption>
      <button className="intro-play" onClick={() => { select(undefined); play(!playing) }}
        aria-label={playing ? (en ? 'Pause' : 'Tạm dừng') : (en ? 'Play query' : 'Phát truy vấn')}>
        {playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}
      </button>
      <div aria-live={playing ? 'off' : 'polite'}>
        <strong>{selected ? nodes[selected][2] : stage.title}</strong>
        <p>{selected ? descriptions[selected] : stage.text}</p>
      </div>
      <div className="intro-step">
        <button className="icon" aria-label={en ? 'Previous step' : 'Bước trước'} onClick={() => move(-1)}><ChevronLeft size={17}/></button>
        {step + 1}/{stages.length}
        <button className="icon" aria-label={en ? 'Next step' : 'Bước sau'} onClick={() => move(1)}><ChevronRight size={17}/></button>
      </div>
    </figcaption>
  </figure>
}
