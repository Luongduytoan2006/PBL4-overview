import { useEffect } from 'react'
import { ArrowRight, ArrowUpRight, Github, GraduationCap } from 'lucide-react'
import { Header } from './Navigation.tsx'
import { Architecture } from './Architecture.tsx'
import { mapHref } from './navigation.ts'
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
          <p>{en ? 'A storage node fails during a legal search. How does the system find another copy and keep the search running? When an empty node takes its place, how do we verify that every vector was restored correctly?' : 'Dữ liệu được phân tán thế nào để bạn vẫn tra cứu được luật khi một nút gặp sự cố? Khi thay nút hỏng bằng một nút trống, làm sao biết dữ liệu đã được phục hồi đúng và đủ?'}</p>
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
