import { useId } from 'react'
import {
  Bot, BrainCircuit, CircuitBoard, Database, FileText, HardDrive, Laptop, Layers3,
  MemoryStick, Monitor, Network, Server, UsersRound, Waypoints,
} from 'lucide-react'
import type { Scene, Unit } from '../schema'
import type { Frame, Point, Sprite } from './geometry'
import { clamp, hasBadge, zoneCorners } from './geometry'
import type { tracks } from './tracks'
import { accent, signals } from './palette'

const icons = {
  people: UsersRound, laptop: Laptop, monitor: Monitor, server: Server,
  coordinator: Network, database: Database, storage: HardDrive, gpu: BrainCircuit,
  ram: MemoryStick, disk: CircuitBoard, queue: Layers3, document: FileText, index: Waypoints, llm: Bot,
} satisfies Record<Unit['model'], typeof Server>

function Tile({sprite: s}: {sprite: Sprite}) {
  const Icon = icons[s.node.model]
  const w = s.width, h = s.height, size = h * .53
  return <g className="diagram-tile" transform={`translate(${s.x} ${s.y})`} color={accent(s.node)}>
    <rect x={-w/2} y={-h/2} width={w} height={h} rx={h*.19} fill="var(--canvas)" stroke="currentColor" strokeWidth="1.5" />
    <rect x={-w/2} y={-h/2} width={w} height={h} rx={h*.19} fill="currentColor" opacity=".13" />
    <Icon x={-size/2} y={-size/2} width={size} height={size} strokeWidth={1.7}/>
    {s.node.model === 'people' && s.node.count &&
      <text y={-h*.27} x={w*.33} textAnchor="middle" fill="currentColor">{s.node.count}</text>}
  </g>
}

// A convex floor hugs the machines, including triangular groups. A plain
// bounding rectangle would wrongly put an external database in the group.
function hull(points: Point[]) {
  function half(list: Point[]) {
    const chain: Point[] = []
    for (const p of list) {
      while (chain.length > 1) {
        const a = chain.at(-2)!, b = chain.at(-1)!
        if ((b.x-a.x)*(p.y-a.y) > (b.y-a.y)*(p.x-a.x)) break
        chain.pop()
      }
      chain.push(p)
    }
    return chain.slice(0, -1)
  }
  points.sort((a,b) => a.x-b.x || a.y-b.y)
  return [...half(points), ...half(points.reverse())]
}

// Only the part of each sloping wire inside this label's horizontal span
// matters. Leave space for both the title and a travelling packet.
function zoneY(frame: Frame, x: number, width: number, anchor: number) {
  let y = anchor
  const left = x - 8, right = x + width + 8
  for (const path of frame.paths) {
    const pixels = path.map(frame.project)
    for (let i = 1; i < pixels.length; i++) {
      const a = pixels[i - 1], b = pixels[i]
      if (Math.max(a.x, b.x) < left || Math.min(a.x, b.x) > right) continue
      const high = a.y < b.y ? a : b, low = high === a ? b : a
      const dx = low.x - high.x
      const t = dx ? (clamp(high.x, left, right) - high.x) / dx : 0
      y = Math.min(y, high.y + t * (low.y - high.y) - 20)
    }
  }
  return Math.max(13, y)
}

function Zone({zone, frame}: {zone: NonNullable<Scene['zones']>[number]; frame: Frame}) {
  const color = 'var(--tone-' + (zone.tone ?? 'slate') + ')'
  const members = frame.sprites.filter(s => zone.ids.includes(s.node.id))
  if (!members.length) return null
  const points = zone.area
    ? zone.area.corners.map(frame.project)
    : hull(members.flatMap(s => zoneCorners(s.site)).map(frame.project))
  const anchor = (s: Sprite) => s.y - s.height / 2 - (hasBadge(s.node) ? 41 : 18)
  const top = members.find(s => s.node.id === zone.labelAt)
    ?? members.reduce((a, b) => anchor(a) <= anchor(b) ? a : b)
  const width = 27 + zone.label.length * 6.6
  const pin = zone.area && frame.project(zone.area.label)
  const x = clamp((pin?.x ?? top.x) - width / 2, 6, frame.width - width - 6)
  const y = pin || zone.fixedLabel ? Math.max(13, pin?.y ?? anchor(top)) : zoneY(frame, x, width, anchor(top))
  return <g className="diagram-zone" color={color}>
    <polygon points={points.map(p => `${p.x},${p.y}`).join(' ')}
      stroke="currentColor" strokeOpacity=".56" strokeWidth="1.3" strokeDasharray="6 5" strokeLinejoin="round"
      fill="currentColor" fillOpacity=".047" />
    <rect x={x} y={y - 10} width={width} height="20" rx="5" fill="var(--panel)" stroke="currentColor" strokeOpacity=".42"/>
    <text x={x + width / 2} y={y+3.7} fill="currentColor" textAnchor="middle">{zone.label}</text>
  </g>
}

function Grid({frame}: {frame: Frame}) {
  const id = useId()
  const {spacing, origin, view} = frame
  const squash = Math.sin(view.pitch)
  const transform = `translate(${origin.x} ${origin.y}) scale(1 ${squash}) rotate(${view.yaw * 180/Math.PI})`
  return <>
    <defs>
      <pattern id={id} width={spacing} height={spacing} patternUnits="userSpaceOnUse" patternTransform={transform}>
        <path d={`M0 ${spacing}V0H${spacing}`} fill="none" stroke="currentColor" strokeWidth="1.8" />
        {spacing > 20 && <path d={`M0 ${spacing/2}H${spacing}M${spacing/2} 0V${spacing}`}
          fill="none" stroke="currentColor" strokeWidth=".85" opacity=".44" />}
      </pattern>
    </defs>
    <rect className="diagram-grid" width="100%" height="100%" fill={`url(#${id})`} />
  </>
}

export function Plane({scene, frame, depth, routes}: {
  scene: Scene; frame: Frame; depth: boolean; routes: ReturnType<typeof tracks>
}) {
  return <svg aria-hidden="true" className="diagram-plane" width="100%" height="100%">
    <Grid frame={frame}/>
    {scene.zones?.map((zone, i) => <Zone key={i} zone={zone} frame={frame}/>)}
    {frame.sprites.map(s => <ellipse key={s.node.id} className="diagram-receipt"
      cx={s.x} cy={frame.project(s.site).y}
      rx={s.width * .56} ry={s.height * (depth ? .273 : .62)}
      fill="currentColor" fillOpacity=".18" stroke="currentColor" strokeWidth="2" opacity="0" />)}
    {scene.edges.map((edge, i) => {
      const {path, angle, to, label, from} = routes[i]
      const color = signals[edge.kind]
      const idle = edge.kind === 'idle', fail = edge.kind === 'error'
      return <g key={i} color={color} data-signal={edge.kind} data-motion={edge.motion}>
        <path d={path} className="diagram-route" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeDasharray={idle || fail ? '6 5' : undefined} opacity={idle ? .5 : .76} />
        <path d="M2 0 L-8 -4 L-6 0 L-8 4Z" transform={`translate(${to.x} ${to.y}) rotate(${angle})`} fill={color} />
        {edge.label && <text className="diagram-edge-label" x={label.x} y={label.y + 3.5} textAnchor="middle" fill={color}>{edge.label}</text>}
        <g className="diagram-packet" opacity={idle || edge.motion === false ? 0 : 1} transform={`translate(${from.x} ${from.y})`}>
          <circle r="10" fill="currentColor" opacity=".15"/>
          {edge.kind === 'write'
            ? <rect x="-4.5" y="-4.5" width="9" height="9" rx="1.8" fill="currentColor" transform="rotate(45)"/>
            : <circle r={fail ? 6 : 4.55} stroke="currentColor" strokeWidth="1.8" fill={edge.kind === 'heartbeat' ? '#101922' : color}/>}
          {fail && <path d="M-2.5 -2.5L2.5 2.5 M-2.5 2.5L2.5 -2.5" stroke="#461019" strokeWidth="1.8" strokeLinecap="round"/>}
        </g>
      </g>
    })}
    {!depth && frame.sprites.map(s => <Tile key={s.node.id} sprite={s}/>)}
  </svg>
}
