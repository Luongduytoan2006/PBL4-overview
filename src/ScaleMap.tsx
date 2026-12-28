import { tr } from './language.ts'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, ChevronLeft, ChevronRight, Crosshair, Layers, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react'
import { ScaleOverview } from './ScaleOverview.tsx'
import { Header } from './Navigation.tsx'
import { Diagram } from './diagram/Diagram.tsx'
import { ScalePlan } from './ScalePlan.tsx'
import { ScaleHosts } from './ScaleHosts.tsx'
import { ScaleRoadmap } from './ScaleRoadmap.tsx'
import { cases, playPhase, scalePhases, scaleScene } from './scale.ts'
import { deploymentDepth } from './scaleDepth.ts'
import type { Scenario } from './scale.ts'
import type { DiagramHandle, ViewMode } from './schema.ts'
import './ScaleMap.css'

export function ScaleMap() {
  const params = new URLSearchParams(location.search)
  const view = params.get('view')
  return <><Header view="scale"/>
    {view === 'roadmap' ? <ScaleRoadmap/> : <main><ScaleOverview/><CloudModel/></main>}
  </>
}

function updateLink(field: 'scenario' | 'mode' | 'layout', value: string) {
  const url = new URL(location.href)
  url.searchParams.set(field, value)
  history.replaceState(null, '', url)
}

function phaseText(step: number, scenario: Scenario) {
  return [
    tr('Gửi câu hỏi', 'Send question'),
    tr('Chọn Backend', 'Select backend'),
    tr('JWT hợp lệ, tra tài khoản theo ID', 'JWT verified, look up the account by ID'),
    tr('Trả vai trò và trạng thái tài khoản', 'Return account role and status'),
    tr('Yêu cầu tra cứu', 'Request search'),
    tr('Chọn Coordinator', 'Select Coordinator'),
    tr('Yêu cầu tạo vector', 'Request embedding'),
    scenario === 'cache' ? tr('Tìm trong bộ nhớ đệm', 'Check cache') : tr('Chạy BGE-M3', 'Run BGE-M3'),
    scenario === 'cache' ? tr('Trả vector từ RAM', 'Return cached vector') : tr('Trả vector', 'Return vector'),
    tr('Nhận vector câu hỏi', 'Receive query vector'),
    tr('Đọc song song C0, C2 và C10', 'Search C0, C2 and C10 in parallel'),
    tr('Trả ID và điểm để gộp kết quả', 'Return IDs and scores for merging'),
    tr('Tra văn bản theo ID', 'Fetch text by ID'),
    tr('Trả các đoạn luật', 'Return legal passages'),
    tr('Trả kết quả tra cứu', 'Return search results'),
    tr('Chuyển kết quả về Backend', 'Forward results to backend'),
    tr('Gửi kết quả tra cứu', 'Send search results'),
    tr('Hiển thị các đoạn luật', 'Display the legal passages'),
  ][step]
}

function CloudModel() {
  const [scenario, setScenario] = useState<Scenario>(() => {
    const selected = new URLSearchParams(location.search).get('scenario')
    return (Object.keys(cases) as Scenario[]).find(key => key === selected) ?? 'query'
  })
  const [mode, setMode] = useState<ViewMode>(() => new URLSearchParams(location.search).get('mode') === '3d' ? '3d' : '2d')
  function changeMode(next: ViewMode) {
    updateLink('mode', next)
    setMode(next)
  }
  const [hosts, setHosts] = useState(() => new URLSearchParams(location.search).get('layout') !== 'layers')
  const layout = hosts ? 'hosts' : 'layers'
  const FlatMap = hosts ? ScaleHosts : ScalePlan
  function changeLayout(useHosts: boolean) {
    updateLink('layout', useHosts ? 'hosts' : 'layers')
    setHosts(useHosts)
    camera.current?.reset()
    select(undefined)
    restart(n => n + 1)
  }
  const [selected, select] = useState<string>()
  const [paused, pause] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [replay, restart] = useState(0)
  const [step, setStep] = useState(0)
  const [speed, setSpeed] = useState(1)
  const phases = useMemo(() => scalePhases(scenario), [scenario])
  const phase = phases[step]
  const packetMs = 1600 / speed
  const next = useCallback(() => setStep(i => (i + 1) % phases.length), [phases.length])
  const onArrive = phases.length > 1 ? next : undefined
  function advance(delta: number) {
    select(undefined)
    pause(true)
    setStep(i => (i + delta + phases.length) % phases.length)
  }
  useEffect(() => {
    if (mode !== '3d' || paused || !onArrive) return
    const timer = window.setTimeout(onArrive, packetMs)
    return () => window.clearTimeout(timer)
  }, [mode, phase, packetMs, paused, onArrive, replay])
  const model = useRef<HTMLElement>(null)
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (params.has('layout') || params.has('scenario')) model.current?.scrollIntoView()
  }, [])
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
  const frame = useMemo(() => playPhase(scene, phase, packetMs), [scene, phase, packetMs])
  const active = frame.edges.filter(e => e.motion !== false)
  function labels(side: 'from' | 'to') {
    const ids = new Set(active.map(edge => edge[side]))
    return [...ids].map(id => scene.nodes.find(n => n.id === id)?.label).join(', ')
  }
  const query = scenario !== 'frontend' && scenario !== 'backup'
  const focus = scene.nodes.find(n => n.id === selected)
  const choose = (id: string) => select(id === selected ? undefined : id)
  return (
    <section ref={model} className="scale-map">
      <div className="stage-heading">
        <h2>{tr('Mô phỏng AWS tại Singapore', 'AWS simulation in Singapore')}</h2>
        <div className="scale-tabs">
        <div className="mode" role="group" aria-label={tr('Bố cục sơ đồ', 'Diagram layout')}>
          <button data-layout-choice="layers" aria-pressed={!hosts} onClick={() => changeLayout(false)}>{tr('Theo tầng', 'By layer')}</button>
          <button data-layout-choice="hosts" aria-pressed={hosts} onClick={() => changeLayout(true)}>{tr('Theo máy · AWS', 'By host · AWS')}</button>
        </div>
        <div className="mode" role="group" aria-label={tr('Chế độ sơ đồ', 'Diagram mode')}>
          <button data-testid="mode-3d" aria-pressed={mode === '3d'} onClick={() => changeMode('3d')}><Box size={16}/>3D</button>
          <button data-testid="mode-2d" aria-pressed={mode === '2d'} onClick={() => changeMode('2d')}><Layers size={16}/>2D</button>
        </div>
        </div>
      </div>
      <div className="scale-choices" role="group" aria-label={tr('Tình huống mô phỏng', 'Simulated scenario')}>
        {(Object.keys(cases) as Scenario[]).map(key => <button key={key} data-scenario={key}
          aria-pressed={scenario === key} onClick={() => {
            updateLink('scenario', key)
            setStep(0)
            setScenario(key)
            select(undefined)
            restart(n => n + 1)
          }}>{cases[key].label}</button>)}
      </div>
      <section className="scale-stage" data-mode={mode} data-layout={layout} aria-label={tr('Mô hình mở rộng', 'Scaling model')}>
        <div className="scale-bar">
          <div className="scale-progress">
            {query && <strong>{tr('“Đăng ký hộ kinh doanh cần giấy tờ gì?”', '“What documents do I need to register a household business?”')}</strong>}
            <p data-phase={phase.kind}>
              {labels('from')} → {labels('to')} · {query ? phaseText(step, scenario) : scenario === 'backup' ? tr('Ghi bản sao lưu', 'Write backup') : tr('Trả giao diện', 'Serve frontend')}
            </p>
          </div>
          <div className="tools">
            <select aria-label={tr('Tốc độ mô phỏng', 'Playback speed')} value={speed} onChange={e => setSpeed(Number(e.target.value))}>
              {[.5, 1, 1.5, 2].map(rate => <option key={rate} value={rate}>{rate}×</option>)}
            </select>
            {query && <button title={tr('Bước trước', 'Previous step')} aria-label={tr('Bước trước', 'Previous step')} onClick={() => advance(-1)}><ChevronLeft size={16}/></button>}
            <button aria-label={paused ? tr('Tiếp tục', 'Resume') : tr('Tạm dừng', 'Pause')} onClick={() => pause(!paused)}>
              {paused ? <Play size={16}/> : <Pause size={16}/>}
            </button>
            {query && <button title={tr('Bước tiếp theo', 'Next step')} aria-label={tr('Bước tiếp theo', 'Next step')} onClick={() => advance(1)}><ChevronRight size={16}/></button>}
            <button aria-label={tr('Phát lại', 'Replay')} onClick={() => { select(undefined); setStep(0); pause(false); restart(n => n + 1) }}><RotateCcw size={16}/></button>
            {mode === '3d' && <><button aria-label={tr('Thu nhỏ', 'Zoom out')} onClick={() => camera.current?.zoom(.8)}><Minus size={16}/></button>
            <button aria-label={tr('Đặt lại góc nhìn', 'Reset view')} onClick={() => camera.current?.reset()}><Crosshair size={16}/></button>
            <button aria-label={tr('Phóng to', 'Zoom in')} onClick={() => camera.current?.zoom(1.25)}><Plus size={16}/></button></>}
          </div>
        </div>
        {mode === '3d' && <Diagram ref={camera} mode={mode} scene={frame} sceneId="scale" paused={paused} replay={replay}
          focusId={selected} onSelect={choose} onFallback={() => changeMode('2d')}/>}
        {mode === '2d' && <FlatMap phase={phase} packetMs={packetMs} onArrive={onArrive} scene={scene}
          selected={selected} onSelect={choose} paused={paused} replay={replay}/>}
        <div className="scale-description" aria-live="polite" data-testid="scale-detail">
          <div className="legend">
            {query && <span><i style={{background: 'var(--wire-request)'}}/>{tr('Yêu cầu', 'Request')}</span>}
            {scenario === 'backup' ? <span><i style={{background: 'var(--wire-write)'}}/>{tr('Ghi dữ liệu', 'Write')}</span>
              : <span><i style={{background: 'var(--wire-response)'}}/>{tr('Phản hồi', 'Response')}</span>}
          </div>
          <p>{focus ? <><strong>{focus.label}</strong> · {focus.detail}</> : cases[scenario].description}</p>
        </div>
      </section>
    </section>
  )
}
