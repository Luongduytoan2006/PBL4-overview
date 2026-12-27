import { tr } from './language.ts'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Box, Crosshair, Layers, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react'
import { Header } from './Navigation.tsx'
import { Diagram } from './diagram/Diagram.tsx'
import { ScalePlan } from './ScalePlan.tsx'
import { ScaleHosts } from './ScaleHosts.tsx'
import { ScaleRoadmap } from './ScaleRoadmap.tsx'
import { cases, scaleScene } from './scale.ts'
import { deploymentDepth } from './scaleDepth.ts'
import type { Scenario } from './scale.ts'
import type { DiagramHandle, ViewMode } from './schema.ts'
import './ScaleMap.css'

export function ScaleMap() {
  if (new URLSearchParams(location.search).get('view') === 'roadmap') {
    return <><Header view="scale"/><ScaleRoadmap/></>
  }
  return <><Header view="scale"/><CloudModel/></>
}

function CloudModel() {
  const [scenario, setScenario] = useState<Scenario>('query')
  const [mode, setMode] = useState<ViewMode>('2d')
  const [hosts, setHosts] = useState(() => new URLSearchParams(location.search).get('layout') === 'hosts')
  const layout = hosts ? 'hosts' : 'layers'
  function changeLayout(useHosts: boolean) {
    const url = new URL(location.href)
    if (useHosts) url.searchParams.set('layout', 'hosts')
    else url.searchParams.delete('layout')
    history.replaceState(null, '', url)
    setHosts(useHosts)
    camera.current?.reset()
    select(undefined)
    restart(n => n + 1)
  }
  const [selected, select] = useState<string>()
  const [paused, pause] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [replay, restart] = useState(0)
  const camera = useRef<DiagramHandle>(null)
  const [narrow, setNarrow] = useState(() => window.innerWidth < 760)
  useEffect(() => {
    const size = matchMedia('(width < 760px)')
    function adapt() {
      setNarrow(size.matches)
      camera.current?.reset()
    }
    size.addEventListener('change', adapt)
    return () => size.removeEventListener('change', adapt)
  }, [])
  const scene = useMemo(() => {
    const base = scaleScene(scenario, mode, narrow)
    return hosts && mode === '3d' ? deploymentDepth(base, narrow) : base
  }, [scenario, mode, narrow, hosts])
  const focus = scene.nodes.find(n => n.id === selected)
  const choose = (id: string) => select(id === selected ? undefined : id)
  return (
    <main className="scale-map">
      <div className="stage-heading">
        <div>
          <h1>{tr('Mở rộng hệ thống tra cứu', 'Scaling the search system')}</h1>
          <p><strong>{tr('Đề xuất', 'Proposal')}</strong> {tr('· Mô phỏng AWS Cloud tại Singapore · 1 VPC · 3 máy EC2 trong 3 vùng sẵn sàng.', '· AWS simulation in Singapore · 1 VPC · 3 EC2 instances across 3 availability zones.')}</p>
        </div>
        <div className="scale-tabs">
        <div className="mode" role="group" aria-label={tr('Bố cục sơ đồ', 'Diagram layout')}>
          <button data-layout-choice="layers" aria-pressed={!hosts} onClick={() => changeLayout(false)}>{tr('Theo tầng', 'By layer')}</button>
          <button data-layout-choice="hosts" aria-pressed={hosts} onClick={() => changeLayout(true)}>{tr('Theo máy · AWS', 'By host · AWS')}</button>
        </div>
        <div className="mode" role="group" aria-label={tr('Chế độ sơ đồ', 'Diagram mode')}>
          <button data-testid="mode-3d" aria-pressed={mode === '3d'} onClick={() => setMode('3d')}><Box size={16}/>3D</button>
          <button data-testid="mode-2d" aria-pressed={mode === '2d'} onClick={() => setMode('2d')}><Layers size={16}/>2D</button>
        </div>
        </div>
      </div>
      <div className="scale-choices" role="group" aria-label={tr('Tình huống mô phỏng', 'Simulated scenario')}>
        {(Object.keys(cases) as Scenario[]).map(key => <button key={key} data-scenario={key}
          aria-pressed={scenario === key} onClick={() => {
            setScenario(key)
            select(undefined)
            restart(n => n + 1)
          }}>{cases[key].label}</button>)}
        <a className="scale-link" href={'?scale=1&view=roadmap' + (hosts ? '&layout=hosts' : '')}>
          {tr('Hướng phát triển', 'Future work')} <ArrowRight size={16}/>
        </a>
      </div>
      <section className="scale-stage" data-mode={mode} data-layout={layout} aria-label={tr('Mô hình mở rộng', 'Scaling model')}>
        <div className="scale-bar">
          <p aria-live="polite">{focus ? <><strong>{focus.label}</strong> · {focus.detail}</> : cases[scenario].description}</p>
          <div className="tools">
            <button aria-label={paused ? tr('Tiếp tục', 'Resume') : tr('Tạm dừng', 'Pause')} onClick={() => pause(!paused)}>
              {paused ? <Play size={16}/> : <Pause size={16}/>}
            </button>
            <button aria-label={tr('Phát lại', 'Replay')} onClick={() => { pause(false); restart(n => n + 1) }}><RotateCcw size={16}/></button>
            {mode === '3d' && <><button aria-label={tr('Thu nhỏ', 'Zoom out')} onClick={() => camera.current?.zoom(.8)}><Minus size={16}/></button>
            <button aria-label={tr('Đặt lại góc nhìn', 'Reset view')} onClick={() => camera.current?.reset()}><Crosshair size={16}/></button>
            <button aria-label={tr('Phóng to', 'Zoom in')} onClick={() => camera.current?.zoom(1.25)}><Plus size={16}/></button></>}
          </div>
        </div>
        {mode === '3d' && <Diagram ref={camera} mode={mode} scene={scene} sceneId="scale" paused={paused} replay={replay}
          focusId={selected} onSelect={choose} onFallback={() => setMode('2d')}/>}
        {mode === '2d' && hosts && <ScaleHosts scene={scene} selected={selected} onSelect={choose} paused={paused} replay={replay}/>}
        {mode === '2d' && !hosts && <ScalePlan scene={scene} selected={selected} onSelect={choose} paused={paused} replay={replay}/>}
        <div className="scale-description" aria-live="polite" data-testid="scale-detail">
          {scenario === 'backup' ? <p><span>{tr('Dữ liệu đưa vào kho', 'Backup contents')}</span> {tr('· Hình chỉ theo dõi C10. Một bộ đầy đủ bao gồm cả 6 node.', '· The diagram follows C10. A full backup covers all six nodes.')}</p>
            : <p><span>{hosts && mode === '2d' ? tr('Thứ tự gọi', 'Call order') : tr('Đường đang đi', 'Active path')}</span> {tr('· ALB là bộ cân bằng tải. Ví dụ tra cứu theo dõi cụm C10.', '· ALB stands for Application Load Balancer. The example follows cluster C10.')}</p>}
          {focus ? <p>{cases[scenario].description}</p>
            : scenario === 'backup' ? <p>{tr('Giữ 5 mốc. Chỉ bỏ mốc cũ nhất khi bộ thứ 6 đã được xác minh.', 'Keep five backups. Remove the oldest only after verifying the sixth.')}</p>
            : <p>{tr('Chọn một khối để xem vai trò. Cả hai Backend đều có thể gọi LLM và truy cập DB ứng dụng.', 'Select a component to explore its role. Both backends can call the LLM and access the application database.')}</p>}
        </div>
      </section>
      <div className="scale-notes">
        <p><strong>{tr('3 máy EC2', '3 EC2 instances')}</strong> {tr('Mỗi máy nằm trong một subnet riêng của một vùng sẵn sàng (AZ). ALB công khai nhận HTTPS. Hai ALB nội bộ chuyển tới Coordinator và Embedding.', 'Each instance has a private subnet in a separate availability zone. A public ALB accepts HTTPS. Two internal ALBs forward requests to the Coordinator and Embedding services.')}</p>
        <p><strong>{tr('3 dịch vụ Embedding', '3 Embedding services')}</strong> {tr('Mỗi máy có một GPU chạy BGE-M3. Bộ đệm RAM và SQLite của từng máy độc lập.', 'Each machine has a GPU running BGE-M3 and its own RAM and SQLite caches.')}</p>
        <p><strong>{tr('6 node và 2 kho PostgreSQL', '6 nodes and 2 PostgreSQL databases')}</strong> {tr('N5 và N6 giữ hai bản C10 trên hai máy khác nhau. RDS ứng dụng và RDS luật là hai kho dùng chung.', 'N5 and N6 hold copies of C10 on separate machines. The application and law databases each use a shared RDS instance.')}</p>
      </div>
    </main>
  )
}
