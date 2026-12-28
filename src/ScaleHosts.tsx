import { tr } from './language.ts'
import { ScaleLines, type ScaleProps } from './ScaleLines.tsx'
import { Globe } from 'lucide-react'
import type { Link } from './schema.ts'
import { machinesByHost } from './scaleDepth.ts'
import { caption, glyph } from './ScalePlan.tsx'
import './ScaleHosts.css'

// The shared services sit between the two application hosts. A dedicated
// channel to the right of both hosts carries reads from Coordinator to Storage.
const positions: Record<string, [number, number]> = {
  vault: [862, 350], cdn: [84, 175], client: [84, 350], llm: [84, 525],
  'api-lb': [292, 350], appdb: [400, 350], 'internal-lb': [512, 350], laws: [616, 350], 'grpc-lb': [720, 350],
  be1: [292, 175], coord1: [512, 175], embed1: [720, 175], n1: [830, 175], n4: [910, 175],
  be2: [292, 525], coord2: [512, 525], embed2: [720, 525], n2: [830, 525], n5: [910, 525],
  embed3: [1082, 350], n3: [1082, 198], n6: [1082, 525],
}

function route({from, to}: Link) {
  const [x, y] = positions[from], [end, row] = positions[to]
  if (to === 'vault') {
    if (from === 'laws') return [{x, y}, {x, y: 298}, {x: end, y: 298}, {x: end, y: row - 24}]
    if (from === 'n5') return [{x, y}, {x, y: 456}, {x: end, y: 456}, {x: end, y: row + 50}]
    return [{x, y}, {x: 975, y}, {x: 975, y: row}, {x: end + 24, y: row}]
  }
  if (to.startsWith('n')) {
    const rail = from === 'coord1' ? 130 : 608
    const trunk = [{x, y: y + (rail < y ? -24 : 52)}, {x, y: rail}]
    if (to === 'n1') return [...trunk, {x: end, y: rail}, {x: end, y: row - 24}]
    const turn = to === 'n2' ? 786 : 975
    return [...trunk, {x: turn, y: rail}, {x: turn, y: row}, {x: end + Math.sign(turn - end) * 24, y: row}]
  }
  // Stop both directions outside the tile and its caption.
  if (x === end) return [
    {x, y: y + (row > y ? 52 : -24)},
    {x, y: row + (row > y ? -24 : to === 'embed1' ? 72 : 52)},
  ]
  const start = {x: x + 24, y}
  if (to === 'appdb') {
    const branch = y + Math.sign(row - y) * 14
    return [{x: start.x, y: branch}, {x: end, y: branch}, {x: end, y: row + (y < row ? -24 : 72)}]
  }
  if (to === 'laws') return [start, {x: end, y}, {x: end, y: row + (y < row ? -24 : 72)}]
  const finish = {x: end - 24, y: row}
  if (y === row) return [start, finish]
  return [start, {x: end - 52, y}, {x: end - 52, y: row}, finish]
}

export function ScaleHosts({ scene, selected, onSelect, ...playback }: ScaleProps) {
  const { phase } = playback
  const units = new Map(scene.nodes.map(node => [node.id, node]))
  const calls = scene.edges.filter(e => e.kind === 'request').sort((a, b) => a.at - b.at)
  const order = new Map<string, number>()
  if (calls[0].to !== 'vault') {
    order.set(calls[0].from, 1)
    for (const call of calls) order.set(call.to, call.at + 2)
  }
  const current = new Set(calls.filter(call => call.at === phase.at).flatMap(e => [e.from, e.to]))
  const active = new Set(calls.flatMap(e => [e.from, e.to]))
  function tile(id: string) {
    const unit = units.get(id)!, Icon = glyph(unit)
    const [x, y] = positions[id]
    const step = order.get(id) ?? 0
    const aws = id.endsWith('-lb') ? 'alb' : unit.model === 'database' ? 'rds' : undefined
    const detail = id === 'api-lb' ? tr('HTTPS công khai', 'Public HTTPS') : id === 'internal-lb' ? tr('Tới Coordinator', 'To Coordinator')
      : id === 'grpc-lb' ? tr('Tới Embedding', 'To Embedding') : aws === 'rds' ? 'RDS PostgreSQL' : caption(unit, step > 0)
    return <button key={id} data-unit={id} className={'scale-unit tone-' + unit.tone}
      aria-pressed={selected === id} aria-label={unit.label + ' · ' + detail}
      title={unit.detail} data-offline={unit.status === 'down'} data-aws={aws}
      data-current={current.has(id) ? phase.kind : undefined} data-active={active.has(id)} style={{left: x / 12 + '%', top: y / 6.6 + '%'}} onClick={() => onSelect(id)}>
      {aws ? <img src={`/aws/${aws}.svg`} alt=""/> : <Icon size={20}/>}
      <span><b>{unit.label}</b>{(unit.badge || aws === 'rds') && <small>{detail}</small>}</span>
      {step > 0 && <em>{step}</em>}
    </button>
  }
  return <div className="deployment-scroll" role="region" aria-label={tr('Sơ đồ theo máy', 'Deployment by host')} tabIndex={0}>
    <div className="deployment" data-view="2d">
      <div className="deployment-zone deployment-external tone-slate"><strong><Globe/>{tr('Ngoài AWS', 'Outside AWS')}</strong></div>
      <div className="deployment-zone deployment-cloud">
        <strong><img src="/aws/cloud.svg" alt=""/>AWS Cloud</strong>
        <strong className="tone-teal"><img src="/aws/region.svg" alt=""/>Region Singapore</strong>
      </div>
      <div className="deployment-zone deployment-vpc">
        <strong><img src="/aws/vpc.svg" alt=""/>{tr('VPC · 3 subnet riêng cho EC2', 'VPC · 3 private EC2 subnets')}</strong>
      </div>
      <div className="deployment-zone deployment-shared tone-purple"><strong>{tr('Dịch vụ chung', 'Shared services')}</strong></div>
      <ScaleLines {...playback} edges={calls} route={route} viewBox="0 0 1200 660"/>
      {['cdn', 'client', 'llm', 'api-lb', 'appdb', 'internal-lb', 'laws', 'grpc-lb', 'vault'].map(tile)}
      {machinesByHost.map((ids, i) => {
        const down = ids.every(id => units.get(id)?.status === 'down')
        return <div key={i} data-host={i + 1}>
          <div className="deployment-zone deployment-subnet tone-teal">
            <strong><img src="/aws/subnet.svg" alt=""/>AZ {['A', 'B', 'C'][i]}</strong>
            <strong className={down ? 'tone-red' : 'tone-orange'}>
              <img src="/aws/ec2.svg" alt=""/>EC2 {i + 1} · {down ? tr('Đã ngắt', 'Offline') : '1 GPU'}
            </strong>
          </div>
          {ids.map(tile)}
        </div>
      })}
    </div>
  </div>
}
