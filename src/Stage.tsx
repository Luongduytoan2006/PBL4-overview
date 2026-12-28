import { tr } from './language.ts'
import './lab-guide.css'
import type { Guide } from './labs/guide.ts'
import { useEffect, useRef } from 'react'
import { Activity, ArrowLeftRight, ArrowRight, Box, Check, ChevronLeft, ChevronRight, Crosshair, Database, Gauge, Layers, Maximize, Minus, MousePointer2, Pause, Play, Plus, RotateCcw, Route, Users, Waypoints, X } from 'lucide-react'
import { Diagram } from './diagram/Diagram.tsx'
import { signals } from './diagram/palette.ts'
import type { tracePhase } from './trace.ts'
import { hops, question } from './question.ts'
import { mapHref } from './navigation.ts'
import type { Section } from './navigation.ts'
import type { DiagramHandle, Scenario, Metric, Signal, Step, ViewMode } from './schema.ts'

const names: Record<Signal, string> = {
  request: tr('Yêu cầu', 'Request'), response: tr('Phản hồi', 'Response'), write: tr('Ghi dữ liệu', 'Write'),
  error: tr('Lỗi', 'Error'), heartbeat: 'Heartbeat', idle: tr('Không dùng', 'Idle'),
}

const milestones = [
  { name: tr('Toàn tuyến', 'Full path'), firstHop: -1 },
  { name: tr('Gửi câu hỏi', 'Ask'), firstHop: 0 },
  { name: tr('Xác thực', 'Verify account'), firstHop: 1 },
  { name: tr('Tạo vector', 'Embedding'), firstHop: 4 },
  { name: tr('Tìm ID', 'Find IDs'), firstHop: 6 },
  { name: tr('Đọc luật', 'Read text'), firstHop: 8 },
  { name: tr('Trả kết quả', 'Return results'), firstHop: 10 },
]

function Stat({ metric }: {metric: Metric}) {
  const label = metric.label.toLowerCase()
  const Icon = /người|user/.test(label) ? Users : /cụm|tuyến|node|cluster|route/.test(label) ? Waypoints :
    /cpu|tải|chờ|thời gian|load|wait|time/.test(label) ? Gauge : /cache|bản|lưu|vector/.test(label) ? Database :
      /yêu cầu|http|gọi|rpc|request|call/.test(label) ? ArrowLeftRight : /tối đa|kết quả/.test(label) ? Layers : Activity
  return <div className="stat">
    <span><Icon size={14}/>{metric.label}</span>
    <strong className={metric.tone ? 'tone-' + metric.tone : ''}>{metric.value}</strong>
  </div>
}

export type Trace = ReturnType<typeof tracePhase> & { index: number; count: number }

export function HopText({ trace }: { trace: Trace }) {
  return <div className="hop-text" aria-live="polite" aria-atomic="true">
    <b>{tr('Chặng', 'Hop')} {trace.index + 1}/{trace.count}{trace.parallel > 1 ? ' · ' + trace.parallel + tr(' tuyến song song', ' parallel paths') : ''}</b>
    <span>{trace.from} <ArrowRight size={14}/> {trace.to}</span>
  </div>
}

interface Props {
  section: Section
  guide?: Guide
  hop?: number
  trace: Trace | null; canTrace: boolean; setHop: (index: number) => void
  scenario: Scenario; current: number; step: Step
  mode: ViewMode; setMode: (mode: ViewMode) => void
  paused: boolean; togglePause: () => void; replay: number; restart: () => void
  focusId?: string; select: (id: string) => void; fallback: () => void
  goto: (index: number) => void; presenting: boolean; next: () => void; previous: () => void; canGoBack: boolean
}

export function Stage(props: Props) {
  const camera = useRef<DiagramHandle>(null)
  const { scenario, step, current, mode, paused, replay } = props
  const overview = props.section === 'toan-canh'
  const map = overview && current === 0
  const { guide } = props
  const custom = !guide && step !== scenario.steps[current]
  const label = map ? tr('Đường đi của câu hỏi', 'Query path') : overview ? tr('Khu vực', 'Area') : tr('Quy trình', 'Process')
  const { trace, setHop } = props
  const hop = trace?.index ?? -1
  const steps = guide ? [milestones[0], ...guide.stages.map(([name]) => ({ name }))] : map ? milestones : scenario.steps
  const active = guide ? hop + 1 : map ? milestones.filter(m => m.firstHop <= hop).length - 1 : current
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = row.current
    if (overview || !list || list.scrollWidth <= list.clientWidth) return
    const button = list.children[active]
    if (!button) return
    const rect = button.getBoundingClientRect()
    list.scrollLeft += rect.left - list.getBoundingClientRect().left + (rect.width - list.clientWidth) / 2
  }, [active, scenario.id, current, steps.length, props.presenting, overview])
  const caption = guide && hop >= 0 ? guide.stages[hop][0] : map && hop >= 0 ? hops[hop].title : step.title
  const tracingLab = guide && trace && trace.index < trace.count - 1
  // Many badges describe the final result, such as a verified copy after read-back.
  const scene = tracingLab && scenario.lab !== 'routing' && scenario.lab !== 'offline'
    ? { ...trace.scene, nodes: trace.scene.nodes.map(node => ({ ...node, badge: undefined })) }
    : trace?.scene ?? step.scene
  const signalKinds = Array.from(new Set(scene.edges.map(edge => edge.kind)))
  return <main className="stage" data-case={guide ? current + 1 : undefined}>
    <div className="stage-heading">
      <div>
        <h1>{map ? tr('Hệ thống tra cứu luật', 'Legal search system') : overview ? step.name : scenario.title}</h1>
        {map ? <p data-testid="question" className="question">“{question}”</p>
          : overview ? <a className="return-route" data-testid="return-route" href={mapHref(props.hop)}>
              <ChevronLeft size={15}/>{props.hop ? tr('Trở về câu hỏi · Chặng ', 'Back to question · Hop ') + props.hop : tr('Về toàn cảnh', 'Overview')}</a>
          : <p>{step.name} · {step.title}</p>}
      </div>
      <div className="mode" role="group" aria-label={tr('Chế độ sơ đồ', 'Diagram mode')}>
        <button data-testid="mode-3d" aria-pressed={mode === '3d'} onClick={() => props.setMode('3d')}><Box size={16}/>3D</button>
        <button data-testid="mode-2d" aria-pressed={mode === '2d'} onClick={() => props.setMode('2d')}><Layers size={16}/>2D</button>
      </div>
    </div>
    <section className="viewport" aria-label={tr('Sơ đồ tương tác', 'Interactive diagram')}>
      <div className={'scene-bar' + (trace && !guide ? ' tracing' : '')}>
        {tracingLab ? <div className="hop-text">
          <b>{tr('Chặng', 'Stage')} {hop + 1}/{steps.length - 1}</b>
          <span>{caption}</span>
        </div> : trace && !guide ? <div className="hop-tools">
          <div className="tools">
            <button data-testid="hop-prev" aria-label={tr('Chặng trước', 'Previous hop')}
              disabled={hop === 0} onClick={props.previous}><ChevronLeft size={16}/></button>
            <button data-testid="hop-next" aria-label={tr('Chặng sau', 'Next hop')}
              disabled={hop === trace.count - 1} onClick={props.next}><ChevronRight size={16}/></button>
          </div>
          {(map || props.presenting || props.focusId) && <HopText trace={trace}/>}
        </div> : <div className="stats">{step.metrics.map((metric, i) => <Stat key={i} metric={metric} />)}</div>}
        {!guide && props.canTrace && <button className="trace" data-testid="trace"
          aria-pressed={!!trace} title={trace ? tr('Xem toàn bộ đường đi', 'View full path') : tr('Theo từng chặng', 'Follow each hop')}
          aria-label={trace ? tr('Xem toàn bộ đường đi', 'View full path') : map ? tr('Theo câu hỏi', 'Follow query') : tr('Theo từng chặng', 'Follow each hop')} onClick={() => setHop(trace ? -1 : 0)}>
          {trace ? <X size={16}/> : <Route size={16}/>}<span>{trace ? tr('Toàn tuyến', 'Full path') : map ? tr('Theo câu hỏi', 'Follow query') : tr('Từng chặng', 'Hop by hop')}</span>
        </button>}
        <div className="tools playback">
          <button data-testid="replay" title={tr('Phát lại (R)', 'Replay (R)')} aria-label={tr('Phát lại', 'Replay')} onClick={props.restart}><RotateCcw size={16}/></button>
          <button data-testid="pause" title={paused ? tr('Tiếp tục (Space)', 'Resume (Space)') : tr('Tạm dừng (Space)', 'Pause (Space)')}
            aria-pressed={paused} aria-label={paused ? tr('Tiếp tục', 'Resume') : tr('Tạm dừng', 'Pause')} onClick={props.togglePause}>
            {paused ? <Play size={15} fill="currentColor"/> : <Pause size={15} fill="currentColor"/>}
          </button>
        </div>
      </div>
      <div className="drawing">
        <Diagram ref={camera} scene={scene} mode={mode} paused={paused} replay={replay}
          focusId={props.focusId} onSelect={props.select} onFallback={props.fallback} sceneId={props.section + '/' + scenario.id} />
      </div>
      <div className="scene-bar bottom">
        <div className="legend">
          {signalKinds.map(kind => <span key={kind}><i style={{ backgroundColor: signals[kind] }}/>{kind === 'idle' && trace ? tr('Ngoài chặng', 'Outside this hop') : names[kind]}</span>)}
        </div>
        <div className="tools zoom">
          <button data-testid="zoom-out" title={tr('Thu nhỏ', 'Zoom out')} aria-label={tr('Thu nhỏ', 'Zoom out')} onClick={() => camera.current?.zoom(1 / 1.2)}><Minus size={16}/></button>
          <button data-testid="zoom-in" title={tr('Phóng to', 'Zoom in')} aria-label={tr('Phóng to', 'Zoom in')} onClick={() => camera.current?.zoom(1.2)}><Plus size={16}/></button>
          <button data-testid="fit" title={tr('Căn lại sơ đồ', 'Reset diagram')} aria-label={tr('Căn lại sơ đồ', 'Reset diagram')} onClick={() => camera.current?.reset()}><Maximize size={15}/></button>
        </div>
      </div>
    </section>
    <section className={'timeline' + (guide ? ' lab-steps' : map ? ' map-steps' : '')} aria-label={label}>
      <div className="time-info">
        <span>{props.presenting ? caption : label} <b>{custom ? tr('Đang tự thử', 'Custom example') : map || guide ? (trace ? (hop + 1) + ' / ' + trace.count : '') : (current + 1) + ' / ' + scenario.steps.length}
          {props.presenting && ' · ' + (step.evidence === 'Trong code' ? tr('Trong code', 'In code') : tr('Mô phỏng', 'Simulation'))}</b></span>
        {props.presenting
          ? <div className="tools"><button aria-label={tr('Trước', 'Previous')} onClick={props.previous} disabled={!props.canGoBack}><ChevronLeft size={16}/></button><button aria-label={tr('Sau', 'Next')} onClick={props.next} disabled={!guide && !map && !!trace && hop === trace.count - 1}><ChevronRight size={16}/></button></div>
          : <span className="tip">{mode === '3d' ? <MousePointer2 size={13}/> : <Crosshair size={14}/>}
             {mode === '3d' ? tr('Kéo chuột phải để xoay · Cuộn để thu phóng', 'Right-drag to rotate · Scroll to zoom') : tr('Chọn khối để xem chi tiết', 'Select a component for details')}</span>}
      </div>
      <div className="steps" ref={row}>
        {steps.map((s, i) =>
          <button key={i} className={!custom && i < active ? 'past' : ''} data-step={guide ? undefined : i + 1} data-stage={guide ? i : undefined}
            aria-current={!custom && i === active ? 'step' : undefined} title={s.name}
            aria-label={guide ? (i ? tr('Chặng ', 'Stage ') + i + ' · ' : '') + s.name : map ? s.name : tr('Bước ', 'Step ') + (i + 1) + ' · ' + s.name}
            onClick={() => guide ? setHop(i - 1) : map ? setHop(milestones[i].firstHop) : props.goto(i)}>
            <span>{(map || guide) && !i ? <Route size={15}/> : !custom && i < active ? <Check size={14}/> : map || guide ? i : i + 1}</span><strong>{s.name}</strong>
          </button>)}
      </div>
    </section>
  </main>
}
