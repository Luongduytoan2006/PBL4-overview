import { tr } from './language.ts'
import { RefreshCw, Shuffle } from 'lucide-react'
import { nodeName, primary, probeSets, storageIds, type Outage } from './labs/outage.ts'

type Props = { value: Outage; run: (next: Outage) => void }

export function OutageControls({ value, run }: Props) {
  const clusters = probeSets[value.query]
  const shared = primary(clusters[0])
  return <div className="lab-controls">
    <div className="control-title">{tr('Chọn node để mô phỏng mất kết nối', 'Select a node to simulate an outage')}</div>
    <div className="option-row node-switches">
      {storageIds.map(id => <button key={id} data-action={id} className={value[id] ? 'restore' : 'cut'}
        onClick={() => run({ ...value, [id]: !value[id], midflight: false })}>
        <span>{value[id] ? tr('Bật', 'Enable') : tr('Ngắt', 'Disconnect')}</span><span>{nodeName(id)}</span>
      </button>)}
    </div>
    <div className="option-row">
      <button data-action="retry" onClick={() => run({ ...value, [shared]: true, midflight: true })}>
        <RefreshCw size={14}/>{tr('Ngắt', 'Disconnect')} {nodeName(shared)} {tr('giữa lượt', 'mid-request')}
      </button>
      <button data-action="next-query"
        onClick={() => run({ ...value, midflight: false, query: (value.query + 1) % probeSets.length })}>
        <Shuffle size={14}/>{tr('Câu hỏi tiếp', 'Next question')}
      </button>
    </div>
  </div>
}
