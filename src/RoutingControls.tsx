import { tr } from './language.ts'
import { RunDialog } from './RunDialog.tsx'
import { compareRoutes, healthCases, type RouteSettings } from './labs/routing.ts'

interface Props {
  value: RouteSettings
  apply: (value: RouteSettings) => void
  restart: () => void
}

export function RoutingControls({ value, apply, restart }: Props) {
  const result = compareRoutes(value)
  const diff = (result.time(result.primary) ?? 0) - (result.time(result.adaptive) ?? 0)
  return <div className="lab-controls routing-lab">
    {(['primary', 'replica'] as const).map(key => <label className="range" key={key}>
      <span>{key === 'primary' ? 'A · Primary' : 'B · Replica'} <b>{value[key]} RPC</b></span>
      <input type="range" data-action={key} min="0" max="24" value={value[key]}
        onChange={e => apply({ ...value, [key]: Number(e.target.value) })} />
    </label>)}
    <RunDialog title={tr('Mô phỏng đọc cụm #10', 'Simulate a read of cluster #10')} run={data => {
      apply({
        primary: Number(data.get('primary')), replica: Number(data.get('replica')),
        adaptive: data.get('policy') === 'adaptive',
        health: data.get('health') as RouteSettings['health'],
        baseA: Number(data.get('baseA')), baseB: Number(data.get('baseB')), perRpc: Number(data.get('perRpc')),
      })
      restart()
    }}>
      <label>{tr('Trạng thái trước khi tìm', 'State before search')}
        <select key={value.health} name="health" defaultValue={value.health}>
          {Object.entries(healthCases).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <div className="run-pair">
        <label>A · Primary (RPC)<input type="number" name="primary" min="0" max="24" required defaultValue={value.primary}/></label>
        <label>B · Replica (RPC)<input type="number" name="replica" min="0" max="24" required defaultValue={value.replica}/></label>
        <label>{tr('A khi rảnh (ms)', 'Idle A (ms)')}<input type="number" name="baseA" min="1" max="999" required defaultValue={value.baseA}/></label>
        <label>{tr('B khi rảnh (ms)', 'Idle B (ms)')}<input type="number" name="baseB" min="1" max="999" required defaultValue={value.baseB}/></label>
      </div>
      <label>{tr('Thời gian tăng thêm cho mỗi RPC (ms)', 'Extra time per RPC (ms)')}
        <input type="number" name="perRpc" min="0" max="99" required defaultValue={value.perRpc}/>
      </label>
      <div className="lab-note">{tr('Thời gian ước tính = thời gian khi rảnh + số RPC đang chạy × mức tăng. Khi cả hai node sẵn sàng, mô phỏng dùng hai thời gian này làm mẫu độ trễ.', 'Estimated time = idle time + active RPCs × extra time. When both nodes are ready, the simulation uses these estimates as latency samples.')}</div>
      <label>{tr('Chính sách trên sơ đồ', 'Policy on the diagram')}
        <select key={String(value.adaptive)} name="policy" defaultValue={value.adaptive ? 'adaptive' : 'primary'}>
          <option value="adaptive">{tr('Adaptive · 75% tải, 25% độ trễ', 'Adaptive · 75% load, 25% latency')}</option>
          <option value="primary">{tr('Primary · Ưu tiên A khi đọc được', 'Primary · Prefer A when readable')}</option>
        </select>
      </label>
    </RunDialog>
    <div className="control-title">{tr('Ước tính cho cụm #10', 'Cluster #10 estimates')}</div>
    <div className="option-row route-picks" role="group" aria-label={tr('Chính sách hiển thị trên sơ đồ', 'Policy shown on the diagram')}>
      {(['adaptive', 'primary'] as const).map(policy => {
        const adaptive = policy === 'adaptive'
        const id = result[policy]
        return <button key={policy} data-action={adaptive ? 'adaptive' : 'fixed'}
          aria-pressed={value.adaptive === adaptive} onClick={() => apply({ ...value, adaptive })}>
          {adaptive ? 'Adaptive' : 'Primary'} {id && (id === 'n2' ? '→ A' : '→ B')}
          <strong>{id ? result.time(id) + ' ms' : tr('Thiếu tuyến', 'No route')}</strong>
        </button>
      })}
    </div>
    <output className="route-result">{!result.primary ? tr('Không thể so thời gian khi mất cả hai bản.', 'Neither copy is available for a timing comparison.')
      : result.primary === result.adaptive ? tr('Hai chế độ cùng chọn ', 'Both policies choose ') + (result.primary === 'n2' ? 'A' : 'B') + '.'
      : diff === 0 ? tr('Hai tuyến có thời gian bằng nhau.', 'Both routes take the same time.')
      : 'Adaptive ' + (diff > 0 ? tr('nhanh hơn ', 'is faster by ') : tr('chậm hơn ', 'is slower by ')) + Math.abs(diff) + ' ms.'}</output>
    <span className="lab-note">{tr('Mô phỏng trong trình duyệt.', 'In-browser simulation.')}</span>
  </div>
}
