import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, Github, GraduationCap, Server } from 'lucide-react'
import { Header } from './Navigation.tsx'
import { Architecture } from './Architecture.tsx'
import { href, mapHref } from './navigation.ts'
import { en } from './language.ts'
import './intro.css'

const members = [
  ['Nguyễn Anh Hoàng', en ? 'Storage engine, HNSW and recovery' : 'Lưu trữ, chỉ mục HNSW và phục hồi'],
  ['Phan Tấn Sơn', en ? 'Coordinator, routing and distributed search' : 'Điều phối, định tuyến và tìm kiếm phân tán'],
  ['Lương Duy Toàn', en ? 'Web, legal data, embedding and infrastructure' : 'Web, dữ liệu luật, embedding và hạ tầng'],
]

const tech = [
  ['Web', 'React · TypeScript · Express'],
  [en ? 'Coordination' : 'Điều phối', 'ASP.NET Core 9 · gRPC'],
  [en ? 'Encoding' : 'Mã hóa', 'BGE-M3 · PyTorch · CUDA'],
  [en ? 'Storage' : 'Lưu trữ', 'PostgreSQL 17 · Python · FAISS HNSW'],
]

// V4, 27 Dec 2026. Each row is one run of the same 20 queries against the Coordinator.
const trials = [
  [16, 20, 20, en ? 'All three nodes are available.' : 'Cả ba nút đều sẵn sàng.'],
  [16, 20, 20, en ? 'Replicas cover every cluster when node 2 stops.' : 'Các bản sao vẫn phủ đủ 16 cụm khi dừng nút 2.'],
  [11, 3, 17, en ? 'Only node 1 remains. Seventeen searches returned a warning.' : 'Chỉ còn nút 1. Có 17 lượt trả kết quả kèm cảnh báo thiếu tuyến.'],
  [0, 0, 0, en ? 'All 20 searches returned HTTP 503.' : 'Cả 20 lượt đều trả về lỗi HTTP 503.'],
] as const

function Evidence() {
  const [loss, setLoss] = useState(1)
  const [coverage, complete, hits, finding] = trials[loss]
  const labels = en ? ['All online', 'Stop N2', 'Stop N2 and N3', 'Stop all'] : ['Đủ ba nút', 'Dừng N2', 'Dừng N2 và N3', 'Dừng cả ba']
  return <section className="intro-evidence intro-wrap">
    <div>
      <span className="intro-eyebrow">{en ? 'V4 experiment · 27 Dec 2026' : 'Kiểm nghiệm V4 · 27/12/2026'}</span>
      <h2>{en ? 'What if a node goes offline?' : 'Nếu một nút ngừng hoạt động?'}</h2>
      <p>{en ? 'Three storage processes ran on one machine. For each case, the team sent the same 20 questions to the Coordinator one at a time. Each search targeted eight clusters and returned up to nine passages.' : 'Nhóm chạy ba tiến trình lưu trữ trên một máy. Ở mỗi trạng thái, nhóm gửi tuần tự cùng 20 câu hỏi đến Coordinator. Mỗi lượt tìm trong 8 cụm và lấy tối đa 9 đoạn luật.'}</p>
      <a href={href('tinh-huong', 'offline')}>{en ? 'Simulate an outage' : 'Thử ngắt nút trong mô phỏng'}<ArrowRight size={17}/></a>
    </div>
    <div className="intro-trial">
      <div role="group" aria-label={en ? 'Measured scenario' : 'Trạng thái khi đo'}>
        {labels.map((label, i) => <button key={i} aria-pressed={i === loss} onClick={() => setLoss(i)}>{label}</button>)}
      </div>
      <div aria-live="polite">
        <strong><Server size={19}/>{finding}</strong>
        {([
          [en ? 'Readable clusters' : 'Cụm đọc được', coverage, 16],
          [en ? 'All 8 clusters reached' : 'Lượt đọc đủ 8 cụm', complete, 20],
          [en ? 'Target in top 9' : 'Lượt tìm thấy đoạn đích', hits, 20],
        ] as const).map(([label, value, max]) => <div className="intro-bar" key={label}>
          <span>{label}</span><div><i style={{ width: value / max * 100 + '%' }}/></div><b>{value}/{max}</b>
        </div>)}
      </div>
    </div>
  </section>
}

export function Intro() {
  useEffect(() => {
    document.title = en ? 'Vector Lab · Distributed vector database' : 'Vector Lab · Cơ sở dữ liệu vector phân tán'
  }, [])
  return <div className="intro">
    <Header view="intro"/>
    <main>
      <section className="intro-hero intro-wrap">
        <div className="intro-heading">
          <div className="intro-university">
            <img src="/dut.png" width="46" height="46" alt={en ? 'DUT logo' : 'Logo Bách khoa Đà Nẵng'}/>
            <div>
              <strong>{en ? 'University of Science and Technology, Da Nang' : 'Trường Đại học Bách khoa – Đại học Đà Nẵng'}</strong>
              <span className="intro-eyebrow">{en ? 'PBL4 · Operating systems and computer networks' : 'PBL4 · Hệ điều hành và mạng máy tính'}</span>
            </div>
          </div>
          <h1>{en ? <><em>Distributed</em><br/>vector database</> : <>Cơ sở dữ liệu<br/>vector <em>phân tán</em></>}</h1>
          <p>{en ? 'Find Vietnamese laws by meaning. Follow a question across the system and see how replicas keep search running when a storage node fails.' : 'Tra cứu pháp luật tiếng Việt theo ngữ nghĩa. Theo dấu một câu hỏi để xem cách các bản sao giúp hệ thống tiếp tục tìm kiếm khi một nút lưu trữ gặp sự cố.'}</p>
          <div className="intro-actions">
            <a href={mapHref()}>{en ? 'Explore the system' : 'Khám phá hệ thống'}<ArrowRight size={18}/></a>
            <a href="https://github.com/Luongduytoan2006/PBL4-overview" target="_blank" rel="noreferrer">
              <Github size={18}/>GitHub<ArrowUpRight size={15}/>
            </a>
          </div>
        </div>
        <Architecture/>
      </section>
      <dl className="intro-data intro-wrap">
        {[
          [en ? '371,288' : '371.288', en ? 'legal passage vectors' : 'vector đoạn luật'],
          [en ? '1,024' : '1.024', en ? 'dimensions per vector' : 'chiều mỗi vector'],
          ['16', en ? 'data clusters' : 'cụm dữ liệu'],
          ['3', en ? 'storage nodes' : 'nút lưu trữ'],
          ['2', en ? 'copies per vector' : 'bản mỗi vector'],
        ].map(([number, label]) => <div key={label}><dt>{label}</dt><dd>{number}</dd></div>)}
      </dl>
      <Evidence/>
      <div className="intro-about">
        <section className="intro-wrap">
          <div>
            <span className="intro-eyebrow">{en ? 'About the project' : 'Đề tài PBL4'}</span>
            <h2>{en ? 'Building a fault-tolerant, recoverable distributed infrastructure for a vector database' : 'Xây dựng hạ tầng phân tán có khả năng chịu lỗi và phục hồi cho cơ sở dữ liệu vector'}</h2>
            <p>{en ? 'Each vector is written to two separate nodes. When a node returns, the Coordinator checks its data and repairs missing copies before routing queries to it again.' : 'Hệ thống ghi mỗi vector lên hai nút khác nhau. Khi một nút hoạt động trở lại, Coordinator đối chiếu dữ liệu và khôi phục các bản còn thiếu trước khi cho phép đọc lại.'}</p>
            <dl>{tech.map(([area, stack]) => <div key={area}><dt>{area}</dt><dd>{stack}</dd></div>)}</dl>
          </div>
          <div>
            <span className="intro-eyebrow">{en ? 'Project team' : 'Nhóm thực hiện'}</span>
            <h3><GraduationCap size={24}/>{en ? 'The University of Danang – University of Science and Technology' : 'Trường Đại học Bách khoa – Đại học Đà Nẵng'}</h3>
            <p>{en ? 'Faculty of Electronics and Artificial Intelligence' : 'Khoa Điện tử và Trí tuệ nhân tạo'}</p>
            <p>{en ? 'Supervisor' : 'Giảng viên hướng dẫn'} · <strong>{en ? 'Dr.' : 'TS.'} Phạm Minh Tuấn</strong></p>
            <dl>{members.map(([name, role]) => <div key={name}><dt>{name}</dt><dd>{role}</dd></div>)}</dl>
          </div>
        </section>
      </div>
    </main>
  </div>
}
