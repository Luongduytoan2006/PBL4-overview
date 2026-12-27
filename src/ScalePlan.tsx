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
  if (unit.status === 'down') return unit.badge?.startsWith('C10') ? tr('C10 · Đã ngắt', 'C10 · Offline') : tr('Đã ngắt', 'Offline')
  if (unit.id === 'vault') return tr('Giữ 5 mốc', '5 backups')
  if (unit.badge === tr('Đối chiếu C10', 'Verify C10')) return unit.badge
  if (unit.id === 'cdn') return tr('Frontend tĩnh', 'Static frontend')
  if (unit.id === 'client') return tr('Trình duyệt', 'Browser')
  if (unit.id === 'llm') return tr('Hỏi đáp', 'Q&A')
  if (unit.model === 'database') return 'PostgreSQL'
  if (unit.model === 'storage') return unit.badge ? (active ? tr('Đọc C10', 'Read C10') : tr('Giữ C10', 'Stores C10')) : tr('Cụm khác', 'Other clusters')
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
  const start = `M${from.x},${from.y}`
  if (to.id === 'vault') {
    if (from.id === 'laws') return start + ` V${height * .6 - 20} H${to.x} V${to.y - 21}`
    if (from.id === 'n5') return start + ` V${to.y} H${to.x - 24}`
    return start + ` V${height * .8} H${to.x} V${to.y + 42}`
  }
  if (to.model === 'storage') {
    // Coordinator reads storage directly, bypassing the embedding services on the right.
    return start + ` V${height * .6 - 20} H${width * .807} V${height * .8} H${to.x} V${to.y - 21}`
  }
  if (from.y === to.y) return start + ' H' + (to.x - Math.sign(to.x - from.x) * 23)
  if (from.id.endsWith('-lb')) return start + ` v8 H${to.x} V${to.y - 21}`
  if (from.x === to.x) return start + ` V${to.y - 16}`
  return start + ` V${to.y - 6} H${to.x - Math.sign(to.x - from.x) * 56}`
}

export function ScalePlan({ scene, selected, onSelect, paused, replay }: ScaleProps) {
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
    const from = units.get(to.id === 'llm' ? 'be1' : to.id === 'appdb' ? 'be2' : edge.from)!
    return wire(from, to, width, height)
  }
  return <div className="scale-scroll" role="region" aria-label={tr('Sơ đồ từ trên xuống', 'Top-down view')} tabIndex={0}>
    <div className="scale-plan" data-view="2d">
      {tiers.map(([label, detail], i) => <div className="scale-tier" key={label}>
        <div><span>0{i+1}</span><strong>{label}</strong><small>{detail}</small></div>
      </div>)}
      <div className="scale-floor" ref={floor}>
        <ScaleLines edges={scene.edges} route={connection} paused={paused} replay={replay}/>
        {!used.has('vault') && (used.has('n5') || used.has('n6')) && <span className="scale-read">{tr('Đọc C10 ↓', 'Read C10 ↓')}</span>}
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
