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
  vault: [862, 300], cdn: [84, 144], client: [84, 300], llm: [84, 441],
  'api-lb': [238, 300], appdb: [350, 300], 'internal-lb': [460, 300], laws: [570, 300], 'grpc-lb': [720, 300],
  be1: [350, 144], coord1: [570, 144], embed1: [720, 144], n1: [830, 144], n4: [910, 144],
  be2: [350, 441], coord2: [570, 441], embed2: [720, 441], n2: [830, 441], n5: [910, 441],
  embed3: [1082, 300], n3: [1082, 182], n6: [1082, 441],
}

function route({from, to}: Link) {
  const [x, y] = positions[from], [end, row] = positions[to]
  const start = `M${x},${y}`
  if (to === 'vault') {
    if (from === 'laws') return start + ` V258 H${end} V${row - 24}`
    if (from === 'n5') return start + ` V389 H${end} V${row + 48}`
    return start + ` H975 V${row} H${end + 24}`
  }
  if (to === 'n5' || to === 'n6') {
    const rail = from === 'coord1' ? 108 : 519
    return start + ` V${rail} H975 V${row} H${end < 975 ? end + 24 : end - 24}`
  }
  if (y === row) return start + ` H${end - 24}`
  if (to === 'client') return start + ` V${row - 24}`
  if (to === 'laws') return start + ` V${row + (y < row ? -24 : 65)}`
  if (from === 'grpc-lb') return start + ` H783 V${row} H${end + 24}`
  return start + ` H${(x + end) / 2} V${row} H${end - 24}`
}

export function ScaleHosts({ scene, selected, onSelect, paused, replay }: ScaleProps) {
  const units = new Map(scene.nodes.map(node => [node.id, node]))
  const calls = scene.edges.filter(e => e.kind === 'request').sort((a, b) => a.at - b.at)
  const order = calls[0].to === 'vault' ? [] : [calls[0].from, ...calls.map(e => e.to)]
  const active = new Set(calls.flatMap(e => [e.from, e.to]))
  function tile(id: string) {
    const unit = units.get(id)!, Icon = glyph(unit)
    const [x, y] = positions[id]
    const step = order.indexOf(id) + 1
    const aws = id.endsWith('-lb') ? 'alb' : unit.model === 'database' ? 'rds' : undefined
    const detail = id === 'api-lb' ? tr('HTTPS công khai', 'Public HTTPS') : id === 'internal-lb' ? tr('Tới Coordinator', 'To Coordinator')
      : id === 'grpc-lb' ? tr('Tới Embedding', 'To Embedding') : aws === 'rds' ? 'RDS PostgreSQL' : caption(unit, step > 0)
    return <button key={id} data-unit={id} className={'scale-unit tone-' + unit.tone}
      aria-pressed={selected === id} aria-label={unit.label + ' · ' + detail}
      title={unit.detail} data-offline={unit.status === 'down'} data-aws={aws}
      data-active={active.has(id)} style={{left: x / 12 + '%', top: y / 5.6 + '%'}} onClick={() => onSelect(id)}>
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
      <ScaleLines edges={calls} route={route} paused={paused} replay={replay} viewBox="0 0 1200 560"/>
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
