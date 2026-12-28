import { tr } from './language.ts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Keyboard, X } from 'lucide-react'
import { catalog, Drawer, Header } from './Navigation.tsx'
import { Stage } from './Stage.tsx'
import { describeCase } from './labs/guide.ts'
import { phases, tracePhase } from './trace.ts'
import { Explanation, neighbor } from './Explanation.tsx'
import { useExperiment } from './LabControls.tsx'
import { href, mapHref, parseRoute } from './navigation.ts'
import { appRead, hops, storageRead } from './question.ts'
import { overview, overviewExamples, readPairs } from './overview.ts'
import type { ViewMode } from './schema.ts'

const lab = href('tinh-huong', catalog['tinh-huong'][0].id)
const initialLinks = { 'toan-canh': mapHref(), 'tinh-huong': lab }
const queryMap = { ...overview, steps: [overview.steps[0], appRead, overview.steps[2], storageRead, overview.steps[4]] }
const short = [
  ['←  →', tr('Lùi hoặc tiến một bước', 'Move one step back or forward')],
  ['Space', tr('Dừng hoặc tiếp tục chuyển động', 'Pause or resume animation')],
  ['R', tr('Phát lại bước đang xem', 'Replay this step')],
  ['?', tr('Hiện phím tắt', 'Show shortcuts')],
  ['Esc', tr('Đóng chi tiết hoặc thu sơ đồ', 'Close details or exit the expanded view')],
]
const compactScreen = matchMedia('(max-width: 1150px)')
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')

export function App() {
  const [compact, setCompact] = useState(compactScreen.matches)
  const [drawer, setDrawer] = useState(!compact)
  const [presenting, present] = useState(false)
  const [position, setPosition] = useState(() => parseRoute(window.location.hash, catalog))
  const [readPath, setReadPath] = useState<boolean>()
  const [localHop, setLocalHop] = useState(-1)
  const [selected, setSelected] = useState<string>()
  const [paused, pause] = useState(reduceMotion.matches)
  const [replay, replayScene] = useState(0)
  const [mode, setMode] = useState<ViewMode>(() => window.innerWidth < 640 ? '2d' : '3d')
  const help = useRef<HTMLDialogElement>(null)
  const [fallback, showFallback] = useState(false)
  const { section, id, step: index, hop } = position
  const [pair, pickPair] = useState(0)
  const map = section === 'toan-canh' && index === 0
  const explore = map && !hop
  const comparing = section === 'toan-canh' && (index === 1 || index === 3)
  const reading = readPath ?? !!hop
  const scenario = explore ? overviewExamples[pair]
    : comparing && reading ? queryMap : catalog[section].find(entry => entry.id === id)!
  const restart = () => { pause(false); replayScene(i => i + 1) }
  const inLab = section === 'tinh-huong'
  const { step, controls, reset } = useExperiment(scenario, index, inLab, restart, () => setLocalHop(-1))
  const guide = inLab ? describeCase(scenario, index, step) : undefined
  const sequence = phases(step.scene)
  // State changes such as restarting the cache have a step but no network traffic.
  if (guide && !sequence.length) sequence.push(-1)
  const cursor = map ? (hop ?? 0) - 1 : localHop
  const trace = (!guide && sequence.length < 2) || sequence[cursor] == null ? null : {
    ...tracePhase(step.scene, sequence[cursor]), index: cursor, count: sequence.length,
  }
  const localTrace = map ? null : trace
  const setHop = (i: number) => {
    if (map) window.location.hash = mapHref(i + 1)
    else {
      setSelected(undefined)
      setLocalHop(i)
    }
  }
  const choosePath = (read: boolean) => {
    if (localTrace && read !== reading) setLocalHop(0)
    setReadPath(read)
  }
  const prev = map ? (hop ? mapHref(hop - 1) : undefined) : neighbor(position, -1)
  const after = map ? mapHref(hop === hops.length ? 0 : (hop ?? 0) + 1) : neighbor(position, 1)
  const last = useRef({ ...initialLinks })
  const next = () => {
    if (guide && cursor < sequence.length - 1) setHop(cursor + 1)
    else if (!guide && localTrace) setHop(Math.min(cursor + 1, sequence.length - 1))
    else window.location.hash = after ?? mapHref(hop)
  }
  const previous = () => {
    if (localTrace) setHop(Math.max(cursor - 1, guide ? -1 : 0))
    else if (prev) window.location.hash = prev
  }
  const canGoBack = localTrace ? inLab || cursor > 0 : !!prev
  const toggle = () => pause(value => !value)
  const select = useCallback((unit?: string) => {
    setSelected(unit)
    if (unit && compactScreen.matches) {
      present(false)
      requestAnimationFrame(() => document.querySelector('.narrative')?.scrollIntoView({ block: 'nearest' }))
    }
  }, [])
  const use2d = useCallback(() => { setMode('2d'); showFallback(true) }, [])

  useEffect(() => {
    function respectMotion(event: MediaQueryListEvent) {
      if (event.matches) pause(true)
    }
    reduceMotion.addEventListener('change', respectMotion)
    return () => reduceMotion.removeEventListener('change', respectMotion)
  }, [])

  useEffect(() => {
    if (!fallback) return
    const timeout = window.setTimeout(() => showFallback(false), 6500)
    return () => window.clearTimeout(timeout)
  }, [fallback])

  useEffect(() => {
    function resize() {
      setCompact(compactScreen.matches)
      setDrawer(!compactScreen.matches)
    }
    function navigate() {
      if (!window.location.hash) return
      const route = parseRoute(window.location.hash, catalog)
      const hash = href(route.section, route.id, route.step, route.hop)
      if (hash !== window.location.hash) history.replaceState(null, '', hash)
      last.current[route.section] = route.section === 'toan-canh' ? mapHref(route.hop) : hash
      setPosition(route)
      setLocalHop(-1)
      pickPair(0)
      setReadPath(undefined)
      reset()
      setSelected(undefined)
      if (compactScreen.matches) {
        setDrawer(false)
        window.scrollTo(0, 0)
      }
    }
    navigate()
    window.addEventListener('hashchange', navigate)
    compactScreen.addEventListener('change', resize)
    return () => {
      window.removeEventListener('hashchange', navigate)
      compactScreen.removeEventListener('change', resize)
    }
  }, [])

  useEffect(() => {
    if ((!inLab && sequence.length < 2) || localHop >= sequence.length) setLocalHop(-1)
  }, [sequence.length, localHop, inLab])

  useEffect(() => {
    document.title = (map && hop ? hops[hop - 1].title : scenario.title) + ' · Vector Lab'
  }, [scenario, map, hop])

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (document.querySelector('dialog[open]') || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return
      const target = event.target
      if (event.key === 'Escape') {
        if (compact && drawer) setDrawer(false)
        else if (selected) setSelected(undefined)
        else if (localTrace) setHop(-1)
        else if (hop && index && !presenting) window.location.hash = mapHref(hop)
        else present(false)
        return
      }
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input,textarea,select'))) return
      if (event.key === '?') help.current?.showModal()
      else if (event.key === 'ArrowRight') next()
      else if (event.key === 'ArrowLeft') previous()
      else if (event.key.toLowerCase() === 'r') restart()
      else if (event.code === 'Space') {
        if (target instanceof HTMLElement && target.matches('summary, button:focus-visible')) return
        toggle()
      } else return
      event.preventDefault()
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })

  const item = step.scene.nodes.find(n => n.id === selected)
  const visible = drawer && !presenting
  return <div className={'app' + (visible ? ' sidebar-on' : '') + (presenting ? ' is-presenting' : '')}>
    <Header compact={compact} position={position} presenting={presenting} last={last.current}
      togglePresent={() => { present(!presenting); setSelected(undefined) }}
      open={visible} toggleNav={() => setDrawer(!drawer)} help={() => help.current?.showModal()} />
    <div className="workspace">
      {visible && compact && <button className="backdrop" onClick={() => setDrawer(false)} tabIndex={-1} aria-label={tr('Đóng mục lục', 'Close contents')}/>}
      {visible && <Drawer position={position} close={() => {
        if (compact) setDrawer(false)
        if (inLab) { setHop(-1); reset() }
      }} />}
      <Stage scenario={scenario} current={index} step={step} mode={mode} hop={hop}
        guide={guide} trace={trace} canTrace={sequence.length > 1} setHop={setHop}
        setMode={view => { showFallback(false); setMode(view) }} fallback={use2d}
        paused={paused} togglePause={toggle} replay={replay} restart={restart}
        select={select} focusId={item?.id} presenting={presenting} section={section}
        goto={i => {
          if (i !== index) window.location.hash = href(section, id, i, hop)
          else { reset(); setSelected(undefined); restart() }
        }}
        next={next} previous={previous} canGoBack={canGoBack} />
      {(!presenting || item) && <Explanation location={position} scenario={scenario} step={step}
        selected={item} controls={explore ?
          <div className="lab-controls" role="group" aria-label={tr('Ví dụ chọn node đọc', 'Read routing example')}>
            <span className="control-title">{tr('Minh họa hai node nhận truy vấn', 'Two nodes handling a query')}</span>
            <div className="option-row">
              {readPairs.map(([a,b], i) => <button key={a} data-action={'pair-' + a + b}
                aria-pressed={i === pair} onClick={() => { pickPair(i); restart() }}>Node {a} + {b}</button>)}
            </div>
          </div> : comparing ?
          <div className="lab-controls" role="group" aria-label={tr('Luồng xử lý', 'Request flow')}>
            <div className="option-row">
              <button data-testid="read-path" aria-pressed={reading} onClick={() => choosePath(true)}>
                {index === 1 ? tr('Tra cứu', 'Search') : tr('Đọc vector', 'Read vectors')}
              </button>
              <button data-testid="other-path" aria-pressed={!reading} onClick={() => choosePath(false)}>
                {index === 1 ? tr('Hỏi đáp', 'Q&A') : tr('Ghi vector', 'Write vector')}
              </button>
            </div>
          </div> : controls} select={select} previous={previous} next={next} reset={reset}
        guide={guide} trace={localTrace} canGoBack={canGoBack} atEnd={!after} />}
    </div>
    {fallback && <div className="notice" role="status">{tr('Không có WebGL 2. Đã chuyển sang bản đồ 2D.', 'WebGL 2 is unavailable. Switched to 2D.')}
      <button className="icon" aria-label={tr('Đóng thông báo', 'Dismiss')} onClick={() => showFallback(false)}><X size={16}/></button>
    </div>}
    <dialog ref={help} aria-labelledby="help-heading" onClick={e => { if (e.target === help.current) help.current.close() }}>
      <div className="help-content">
        <div><Keyboard size={22}/><h2 id="help-heading">{tr('Phím tắt và thao tác', 'Keyboard shortcuts and controls')}</h2>
          <button className="icon" aria-label={tr('Đóng', 'Close')} onClick={() => help.current?.close()}><X size={18}/></button>
        </div>
        <dl>{short.map(([key, label]) => <div key={key}><dt>{label}</dt><dd><kbd>{key}</kbd></dd></div>)}</dl>
        <p>{tr('Chọn khối để xem vai trò và đường kết nối. Trong 3D, giữ chuột phải rồi kéo để xoay. Cuộn để thu phóng, dùng nút căn khung để trở lại góc ban đầu.', 'Select a component to see its role and connections. In 3D, right-drag to rotate, scroll to zoom and use the reset button to restore the initial view.')}</p>
        <p>{tr('Ở mục Tình huống, mở một nhóm để chọn kịch bản. Dùng phím → để xem từng chặng rồi chuyển sang kịch bản kế tiếp. Nhấn Esc để xem toàn tuyến.', 'In Scenarios, expand a group to choose a case. Press → to follow the stages and continue to the next case. Press Esc for the full path.')}</p>
        <p>{tr('Các tình huống chạy trong trình duyệt.', 'These scenarios run in your browser.')}</p>
      </div>
    </dialog>
  </div>
}
