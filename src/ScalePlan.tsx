import { tr } from './language.ts'
import { useEffect, useRef, useState } from 'react'
import { Archive, Boxes, BrainCircuit, Cloud, Database, HardDrive, Laptop, Network, Server, Sparkles, Waypoints } from 'lucide-react'
import { ScaleLines, type ScaleProps } from './ScaleLines.tsx'
import type { Link, Unit } from './schema.ts'
import './ScalePlan.css'

const tiers = [
  [tr('Truy cập', 'Access'), 'Frontend · HTTPS'],
  [tr('Ứng dụng', 'Application'), '2 Backend'],
  [tr('Điều phối', 'Coordination'), '2 Coordinator'],
  [tr('Tạo vector', 'Embedding'), '3 Embedding'],
  [tr('Lưu trữ', 'Storage'), tr('6 node · 2 bản/cụm', '6 nodes · 2 copies per cluster')],
]

export function caption(unit: Unit, active: boolean) {
  if (unit.status === 'down') return tr('Đã ngắt', 'Offline')
  if (unit.id === 'vault') return tr('Giữ 5 mốc', '5 backups')
  if (unit.badge === tr('Đối chiếu C10', 'Verify C10')) return unit.badge
  if (unit.id === 'cdn') return tr('Frontend tĩnh', 'Static frontend')
  if (unit.id === 'client') return tr('Trình duyệt', 'Browser')
  if (unit.id === 'llm') return tr('Hỏi đáp', 'Q&A')
  if (unit.model === 'database') return 'PostgreSQL'
  if (unit.model === 'storage') return unit.badge ? (active ? tr('Đọc ', 'Read ') : tr('Giữ ', 'Stores ')) + unit.badge : tr('Cụm khác', 'Other clusters')
  if (unit.id.startsWith('embed')) return unit.badge || 'BGE-M3'
  return active ? tr('Nhận yêu cầu', 'Receiving') : tr('Sẵn sàng', 'Ready')
}

export function glyph(unit: Unit) {
  if (unit.id === 'vault') return Archive
  if (unit.id.endsWith('-lb')) return Waypoints
  if (unit.id.startsWith('embed')) return BrainCircuit
  switch (unit.model) {
    case 'laptop': return Laptop
    case 'monitor': return Cloud
    case 'database': return Database
    case 'coordinator': return Network
    case 'storage': return HardDrive
    case 'llm': return Sparkles
    case 'server': return Server
    default: return Boxes
  }
}

// The load balancers sit on the lane boundaries. Reserve room below each icon for its name.
function position(unit: Unit, width: number, height: number) {
  const x = width * unit.x / 1000
  const y = height * unit.y / 600 - (unit.id.endsWith('-lb') ? 0 : 10)
  return { ...unit, x, y }
}

function wire(from: Unit, to: Unit, width: number, height: number) {
  const {x, y} = from
  const end = {x: to.x, y: to.y - 21}
  if (to.id === 'vault') {
    const row = from.id === 'laws' ? height * .6 - 20 : height * .8
    if (from.id === 'n5') return [{x, y}, {x, y: to.y}, {x: to.x - 24, y: to.y}]
    return [{x, y}, {x, y: row}, {x: to.x, y: row}, from.id === 'laws' ? end : {x: to.x, y: to.y + 42}]
  }
  const down = {x, y: y + 45}
  if (to.model === 'storage') {
    const rail = width * .807, top = height * .6 - 20, bottom = height * .8
    return [down, {x, y: top}, {x: rail, y: top}, {x: rail, y: bottom}, {x: to.x, y: bottom}, end]
  }
  const side = Math.sign(to.x - x)
  if (to.id === 'appdb' && from.id === 'be1') {
    // Pass above Backend 2, which shares this row with Backend 1 and the DB.
    return [{x: x + 23, y}, {x: x + 48, y}, {x: x + 48, y: y - 35}, {x: to.x, y: y - 35}, end]
  }
  if (y === to.y) return [{x: x + side * 23, y}, {x: to.x - side * 23, y}]
  if (from.id.endsWith('-lb')) {
    if (!side) return [{x, y: y + 16}, end]
    const exit = y + 10
    return [{x: x + side * 53, y: exit}, {x: to.x, y: exit}, end]
  }
  if (!side) return [down, {x, y: to.y - 16}]
  const entry = to.y - 10
  return [down, {x, y: entry}, {x: to.x - side * 53, y: entry}]
}

export function ScalePlan({ scene, selected, onSelect, ...playback }: ScaleProps) {
  const floor = useRef<HTMLDivElement>(null)
  const [{ width, height }, resize] = useState({ width: 1000, height: 600 })
  const units = new Map(scene.nodes.map(n => [n.id, position(n, width, height)]))
  const requests = scene.edges.filter(e => e.kind === 'request')
  const used = new Set(requests.flatMap(e => [e.from, e.to]))
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => resize(entry.contentRect))
    observer.observe(floor.current!)
    return () => observer.disconnect()
  }, [])
  function connection(edge: Link) {
    const to = units.get(edge.to)!
    // The outside stubs indicate dependencies shared by the entire application tier.
    const from = units.get(to.id === 'llm' ? 'be1' : to.id === 'appdb' && edge.kind === 'idle' ? 'be2' : edge.from)!
    return wire(from, to, width, height)
  }
  return <div className="scale-scroll" role="region" aria-label={tr('Sơ đồ từ trên xuống', 'Top-down view')} tabIndex={0}>
    <div className="scale-plan" data-view="2d">
      {tiers.map(([label, detail], i) => <div className="scale-tier" key={label}>
        <div><span>0{i+1}</span><strong>{label}</strong><small>{detail}</small></div>
      </div>)}
      <div className="scale-floor" ref={floor}>
        <ScaleLines {...playback} edges={scene.edges} route={connection}/>
        {!used.has('vault') && (used.has('n5') || used.has('n6')) && <span className="scale-read">{tr('Đọc 3 cụm ↓', 'Read 3 clusters ↓')}</span>}
        {[...units.values()].map(unit => {
          const Icon = glyph(unit)
          const lb = unit.id.endsWith('-lb'), active = used.has(unit.id)
          return <button key={unit.id} data-unit={unit.id} className={'scale-unit tone-' + unit.tone}
            aria-pressed={selected === unit.id} data-active={active} data-kind={lb ? 'lb' : unit.model}
            data-offline={unit.status === 'down'} style={{left: unit.x, top: unit.y}}
            onClick={() => onSelect(unit.id)} title={unit.detail} aria-label={unit.label + ' · ' + caption(unit, active)}>
            <Icon size={lb ? 16 : 20} strokeWidth={1.8}/>
            <span><b>{unit.label}</b></span>
            {unit.badge && <small>{unit.model === 'storage' || unit.status === 'down' ? caption(unit, active) : unit.badge}</small>}
          </button>
        })}
      </div>
    </div>
  </div>
}
