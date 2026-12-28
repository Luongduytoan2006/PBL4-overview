import { tr } from './language.ts'
import { useState, type ReactNode } from 'react'
import { ChevronDown, Clock3, Power, SlidersHorizontal } from 'lucide-react'
import { OutageControls } from './OutageControls.tsx'
import { RoutingControls } from './RoutingControls.tsx'
import type { Scenario } from './schema.ts'
import { cacheSamples, cacheStep, queries, runCache, type CacheState, type Key } from './labs/cache.ts'
import { routeSamples, routeStep, type RouteSettings } from './labs/routing.ts'
import { outages, outageStep, type Outage } from './labs/outage.ts'
import { loadOptions, loadStep } from './labs/load.ts'
import { scanStep, triggers, type Trigger } from './labs/scan.ts'
import { recoveryCases } from './labs/recovery.ts'
import './lab-controls.css'

interface Settings {
  routing?: RouteSettings
  offline?: Outage
  cache?: CacheState
  load?: number
  machine?: number
  scan?: Trigger
  recovery?: string
}

function TryPanel({ title, children }: { title: string; children: ReactNode }) {
  return <details className="try-panel">
    <summary data-action="try"><SlidersHorizontal size={15}/>{title}<ChevronDown size={15}/></summary>
    <div className="lab-controls">{children}</div>
  </details>
}

function CacheControls({ value, apply }: { value: CacheState; apply: (s: CacheState) => void }) {
  const sources = {
    RAM: [tr('Trúng', 'Hit'), tr('Bỏ qua', 'Bypass'), tr('Bỏ qua', 'Bypass')],
    DISK: [tr('Trượt', 'Miss'), tr('Trúng', 'Hit'), tr('Bỏ qua', 'Bypass')],
    MISS: [tr('Trượt', 'Miss'), tr('Trượt', 'Miss'), tr('Tính mới', 'Compute')],
  }
  const stages = value.result === 'CLOCK' || value.result === 'RESTART' ? null : sources[value.result]
  return <>
    {stages && <ol className="cache-steps" aria-label={tr('Đường lấy vector', 'Vector source')}>
      {['L1 · RAM', 'L2 · SQLite', 'BGE-M3'].map((name, i) =>
        <li key={name} data-result={stages[i]}><b>{name}</b><span>{stages[i]}</span></li>)}
    </ol>}
    <TryPanel title={tr('Tự thử bộ nhớ đệm', 'Try the cache')}>
      <div className="control-title">{tr('Gửi một câu hỏi', 'Ask a question')}</div>
      <div className="option-row">{(Object.keys(queries) as Key[]).map(key =>
        <button data-action={'ask-' + key} key={key} title={queries[key]} aria-label={key + ' · ' + queries[key]}
          aria-pressed={value.key === key} onClick={() => apply(runCache(value, key))}>{key}</button>)}</div>
      <div className="option-row">
        <button data-action="10m" onClick={() => apply(runCache(value, '10m'))}><Clock3 size={14}/>{tr('+10 phút', '+10 min')}</button>
        <button data-action="24h" onClick={() => apply(runCache(value, '24h'))}>{tr('+24 giờ', '+24 hours')}</button>
      </div>
      <button data-action="restart" onClick={() => apply(runCache(value, 'restart'))}><Power size={14}/>{tr('Khởi động lại Embedding', 'Restart Embedding')}</button>
    </TryPanel>
  </>
}

export function useExperiment(scenario: Scenario, index: number, active: boolean, restart: () => void, onChange: () => void) {
  const [settings, setSettings] = useState<Settings>({})
  const change = (next: Settings) => { onChange(); setSettings(next) }
  const step = scenario.steps[index]
  const { lab } = scenario
  const reset = () => change({})
  if (!active) return { step, controls: null, reset }
  const run = (next: Settings) => { change(next); restart() }
  if (lab === 'scan') {
    const trigger = settings.scan ?? 'schedule'
    const controls = <div className="lab-controls">
      <div className="option-row" role="group" aria-label={tr('Cách quét', 'Scan mode')}>
        {(Object.keys(triggers) as Trigger[]).map(key => <button key={key} data-action={'scan-' + key}
          aria-pressed={trigger === key} onClick={() => run({scan: key})}>{triggers[key]}</button>)}
      </div>
    </div>
    return { step: trigger === 'schedule' ? step : scanStep(index, trigger), controls, reset }
  }
  if (lab === 'recovery') {
    const choices = recoveryCases[index]
    const value = choices.find(item => item.id === settings.recovery) ?? choices[0]
    const controls = <TryPanel title={tr('Thử trường hợp khác', 'Try another case')}>
      <div className="repair-options" role="group" aria-label={tr('Tình huống phục hồi', 'Recovery scenario')}>
        {choices.map(item => <button key={item.id} data-action={'repair-' + item.id}
          aria-pressed={value.id === item.id} onClick={() => run({ recovery: item.id })}>{item.label}</button>)}
      </div>
    </TryPanel>
    return { step: value.step, controls, reset }
  }
  if (lab === 'routing') {
    const value = settings.routing ?? routeSamples[index]
    const controls = <RoutingControls value={value} apply={routing => change({ routing })} restart={restart} />
    return { step: settings.routing ? routeStep(value, index) : step, controls, reset }
  }
  if (lab === 'offline') {
    const value = settings.offline ?? outages[index]
    const controls = <OutageControls value={value} run={offline => run({ offline })}/>
    return { step: settings.offline ? outageStep(value, index) : step, controls, reset }
  }
  if (lab === 'cache') {
    const value = settings.cache ?? cacheSamples[index]
    const controls = <CacheControls value={value} apply={cache => run({ cache })}/>
    return { step: settings.cache ? cacheStep(value, index) : step, controls, reset }
  }
  if (lab === 'load') {
    const value = settings.load ?? (index === 0 ? 1 : 12)
    const machine = settings.machine ?? (index === 1 ? 0 : index)
    const controls = <TryPanel title={tr('Thử đổi số người và GPU', 'Change users and GPUs')}>
      <label className="range">
        <span>{tr('Số người cùng gửi', 'Concurrent users')} <b>{value}</b></span>
        <input type="range" min="1" max="24" data-action="people" value={value} onChange={e => change({ machine, load: Number(e.target.value) })}/>
      </label>
      <label>{tr('Cách chia tải', 'Load distribution')}
        <select name="machine" value={machine} onChange={e => run({ load: value, machine: Number(e.target.value) })}>
          {loadOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
    </TryPanel>
    return { step: settings.load ? loadStep(machine, value) : step, controls, reset }
  }
  return { step, controls: null, reset }
}
