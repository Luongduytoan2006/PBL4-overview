import { tr } from '../language.ts'
import { forwardRef, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { X, Wrench } from 'lucide-react'
import type { CSSProperties, RefObject } from 'react'
import type { DiagramHandle, DiagramProps, Scene } from '../schema'
import { useCamera } from './camera'
import { clamp, floorPlan, layout } from './geometry'
import type { Frame, Sprite } from './geometry'
import { tracks } from './tracks'
import { arrangeLabels } from './labels'
import { accent, signals, tones } from './palette'
import { Plane } from './Plane'
import type { createWorld } from './world'
import './diagram.css'

type World = ReturnType<typeof createWorld>
type Host = RefObject<HTMLDivElement | null>

function useStage(host: Host, props: DiagramProps) {
  const [world, setWorld] = useState<World>()
  const active = useRef<World | null>(null)
  const fallback = useRef(props.onFallback)
  fallback.current = props.onFallback
  useEffect(() => {
    if (props.mode !== '3d' || active.current) return
    let cancelled = false
    function fail() {
      active.current?.destroy()
      active.current = null
      setWorld(undefined)
      fallback.current()
    }
    import('./world').then(({createWorld}) => {
      if (cancelled || !host.current) return
      active.current = createWorld(host.current, fail)
      setWorld(active.current)
    }).catch(error => {
      if (cancelled) return
      console.warn(tr('Không thể khởi tạo sơ đồ 3D.', 'Could not start the 3D view.'), error)
      fail()
    })
    return () => { cancelled = true }
  }, [host, props.mode])
  useEffect(() => () => {
    active.current?.destroy()
    active.current = null
  }, [])
  return props.mode === '3d' ? world : undefined
}

function useFrame(root: Host, depth: boolean, scene: Scene, view: Frame['view']) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({width, height})
    })
    observer.observe(root.current!)
    return () => observer.disconnect()
  }, [root])
  const plan = useMemo(() => floorPlan(scene), [scene])
  return useMemo(() => layout(plan, size.width, size.height, view, depth), [plan, size, view, depth])
}

// Move machines by their stable ID. Labels and top-down tiles travel with
// them, and the new routes appear only once both endpoints are in place.
function movement(host: HTMLElement, from: Frame | undefined, to: Frame) {
  const captions = host.querySelectorAll<HTMLElement>('.diagram-node')
  const tiles = host.querySelectorAll<SVGGElement>('.diagram-tile')
  const lines = host.querySelectorAll<SVGGElement>('[data-signal], .diagram-zone')
  const before = to.sprites.map(s => from?.sprites.find(p => p.node.id === s.node.id))
  const moving = before.some((p, i) => p && (p.x !== to.sprites[i].x || p.y !== to.sprites[i].y))
  const duration = moving ? 660 : 0
  let finished = false
  function sample(time: number) {
    if (finished) return to
    finished = time >= duration
    const progress = finished ? 1 : time / duration
    const travel = Math.min(1, progress / .78)
    const t = 1 - travel * travel * (3 - 2 * travel)
    const reveal = finished ? '' : String(clamp((progress - .58) / .36, 0, 1))
    for (const line of lines) line.style.opacity = finished ? '' : String(clamp((progress - .76) / .24, 0, 1))
    const sprites = to.sprites.map((s, i) => {
      const p = before[i] ?? s
      const offset = finished ? '' : `${(p.x - s.x) * t}px ${(p.y - s.y) * t}px`
      captions[i].style.translate = offset
      captions[i].style.opacity = before[i] ? '' : reveal
      if (tiles[i]) {
        tiles[i].style.translate = offset
        tiles[i].style.opacity = before[i] ? '' : reveal
      }
      return {...s, x: s.x + (p.x - s.x) * t, y: s.y + (p.y - s.y) * t,
        worldX: s.worldX + (p.worldX - s.worldX) * t, worldZ: s.worldZ + (p.worldZ - s.worldZ) * t}
    })
    if (finished || !from) return to
    // The two floor plans have different camera origins and equipment sizes.
    const origin = {x: to.origin.x + (from.origin.x - to.origin.x) * t,
      y: to.origin.y + (from.origin.y - to.origin.y) * t}
    return {...to, sprites, origin, scale: to.scale + (from.scale - to.scale) * t}
  }
  return {sample, duration}
}

// Packet positions and model transitions share one pausable clock. Camera
// gestures and switching between projections leave the packet time intact.
function useClock(root: Host, frame: Frame, routes: ReturnType<typeof tracks>, world: World | undefined, props: DiagramProps) {
  const { scene, replay, paused, sceneId } = props
  const clock = useRef({ scene: '', replay: -1, elapsed: 0, delay: 0, still: false, sync: undefined as World | undefined })
  const shift = useRef<{sceneId?: string; target?: Frame; before?: Frame}>({})
  useLayoutEffect(() => {
    if (!frame.width || !frame.height) return
    const key = JSON.stringify(scene)
    const timer = clock.current
    const changed = key !== timer.scene
    const restart = changed || timer.replay !== replay
    const previous = shift.current
    if (restart) {
      previous.before = changed && !paused && previous.sceneId === sceneId ? previous.target : undefined
      timer.scene = key
      timer.replay = replay
      timer.elapsed = 0
      timer.still = paused
    }
    if (previous.before && (previous.before.depth !== frame.depth || previous.before.view.zoom !== frame.view.zoom ||
      previous.before.view.yaw !== frame.view.yaw || previous.before.view.pitch !== frame.view.pitch ||
      previous.before.view.dx !== frame.view.dx || previous.before.view.dy !== frame.view.dy ||
      previous.before.width !== frame.width || previous.before.height !== frame.height)) previous.before = undefined
    previous.sceneId = sceneId
    const transition = movement(root.current!, previous.before, frame)
    if (restart) timer.delay = transition.duration
    // A pause in the first few frames must leave labels and machines visible.
    if (paused && timer.elapsed < timer.delay) timer.elapsed = timer.delay
    if (world && (changed || timer.sync !== world)) world.sync(scene)
    timer.sync = world

    const elements = root.current!.querySelectorAll<SVGGElement>('.diagram-packet')
    const rings = root.current!.querySelectorAll<SVGEllipseElement>('.diagram-receipt')
    const paths = scene.edges.map((edge, i) => {
      const ring = rings[frame.sprites.findIndex(s => s.node.id === edge.to)]
      return {edge, route: routes[i], element: elements[i], ring}
    })
    const rows = Math.max(1, ...scene.edges.map(e => e.at + 1))
    const duration = scene.packetMs ?? clamp(3700 / rows, 425, 1140)
    const period = rows * duration + 320
    let raf = 0
    let last = performance.now()
    function paint(now: number, initial = false) {
      const dt = clamp(now - last, 0, 90)
      last = now
      if (!initial) timer.elapsed += dt
      const current = transition.sample(timer.elapsed)
      previous.target = current
      const phase = (timer.elapsed - timer.delay) % period / duration
      for (const ring of rings) ring.setAttribute('opacity', '0')
      for (const {edge, route, element, ring} of paths) {
        if (edge.motion === false) continue
        const t = timer.still && paused && timer.elapsed === 0 ? .5 : phase - edge.at
        if (edge.kind !== 'idle' && t > .9 && t < 1.29) {
          ring.setAttribute('color', signals[edge.kind])
          ring.setAttribute('opacity', String(Math.sin((t - .9) / .39 * Math.PI)))
        }
        if (edge.kind === 'idle' || t < 0 || t > 1) {
          element.setAttribute('opacity', '0')
          continue
        }
        const {x, y} = route.at(t)
        element.setAttribute('opacity', '1')
        element.setAttribute('transform', `translate(${x} ${y})`)
      }
      // Once the models have settled, WebGL stays idle while SVG packets travel.
      if (world && (initial || (!timer.still && timer.elapsed - dt < 850)))
        world.draw(current, timer.still ? 1000 : timer.elapsed, transition.duration)
      if (!paused && (timer.elapsed < 850 || paths.length))
        raf = requestAnimationFrame(paint)
    }
    paint(last, true)
    return () => cancelAnimationFrame(raf)
  }, [frame, scene, routes, world, paused, replay, root, sceneId])
}

function Node({ sprite, props }: {sprite: Sprite; props: DiagramProps}) {
  const {node, x, y, width, height} = sprite
  const idle = node.status === 'muted', failed = node.status === 'down'
  const color = accent(node)
  const badge = node.badge ?? (failed ? tr('Mất kết nối', 'Disconnected') : node.status === 'repair' ? tr('Đang sửa', 'Repairing') : undefined)
  const load = node.load === undefined ? undefined : clamp(node.load, 0, 100)
  const style = {
    left: x, top: y, width, height, '--node-tone': color,
    '--caption-limit': '165px', '--caption-offset': '0px',
  } as CSSProperties
  return <button type="button" className="diagram-node" data-unit={node.id} data-state={node.status}
    aria-label={node.label} aria-pressed={node.id === props.focusId} style={style} title={node.detail}
    onClick={() => props.onSelect(node.id)}>
    {(badge || load !== undefined) && <span className="diagram-badge">
      {node.status === 'repair' && <Wrench size={12} />}
      {load !== undefined && <span className="diagram-load">
        <span style={{width: load + '%', backgroundColor: load >= 85 ? tones.red : load >= 50 ? tones.orange : tones.green}}/>
      </span>}
      {badge ?? `${load}%`}
    </span>}
    {failed && <span className="diagram-off"><X size={21} strokeWidth={3} /></span>}
    <span className={`diagram-caption${idle ? ' is-muted' : ''}`}>{node.label}</span>
  </button>
}

export const Diagram = forwardRef<DiagramHandle, DiagramProps>(function Diagram(props, ref) {
  const root = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const world = useStage(host, props)
  const depth = Boolean(world)
  const view = useCamera(root, ref, props.mode, props.sceneId)
  const frame = useFrame(root, depth, props.scene, view)
  const routes = useMemo(() => tracks(props.scene, frame), [props.scene, frame])
  useLayoutEffect(() => {
    if (!frame.width || !frame.height) return
    arrangeLabels(root.current!, frame)
    if (document.fonts.status === 'loaded') return
    let active = true
    document.fonts.ready.then(() => { if (active) arrangeLabels(root.current!, frame) })
    return () => { active = false }
  }, [frame])
  useClock(root, frame, routes, world, props)
  return <div ref={root} className="diagram" role="group" aria-label={tr('Sơ đồ luồng xử lý', 'Processing flow')}
    data-view={depth ? '3d' : '2d'} data-paused={props.paused}>
    {frame.width > 0 && <Plane scene={props.scene} frame={frame} depth={depth} routes={routes} />}
    <div ref={host} className="diagram-space" aria-hidden="true" hidden={!depth}/>
    {frame.width > 0 && frame.sprites.map(s =>
      <Node key={s.node.id} sprite={s} props={props}/>)}
  </div>
})
