export type Model = 'people' | 'laptop' | 'monitor' | 'server' | 'coordinator' | 'database' | 'storage' | 'gpu' | 'ram' | 'disk' | 'queue' | 'document' | 'index' | 'llm'
export type Tone = 'green' | 'blue' | 'orange' | 'purple' | 'teal' | 'red' | 'slate'
export type Status = 'ok' | 'busy' | 'down' | 'muted' | 'repair'
export type Signal = 'request' | 'response' | 'write' | 'error' | 'idle' | 'heartbeat'
type FloorPoint = { x: number; y: number }

export interface Unit {
  id: string
  model: Model
  label: string
  x: number
  y: number
  tone?: Tone
  status?: Status
  badge?: string
  count?: number
  load?: number
  detail?: string
}
export interface Link {
  from: string
  to: string
  direct?: boolean
  motion?: boolean
  path?: FloorPoint[]
  kind: Signal
  at: number
  label?: string
}
export interface Scene {
  nodes: Unit[]
  edges: Link[]
  packetMs?: number
  zones?: {
    label: string
    ids: string[]
    tone?: Tone
    labelAt?: string
    fixedLabel?: boolean
    area?: { corners: FloorPoint[]; label: FloorPoint }
  }[]
}
export type Evidence = 'Mô phỏng' | 'Trong code'
export interface Metric { label: string; value: string; tone?: Tone }
export interface Step {
  name: string
  title: string
  body: string
  note: string
  evidence: Evidence
  metrics: Metric[]
  scene: Scene
  example?: string
  source?: string
}
export interface Scenario {
  id: string
  title: string
  summary: string
  steps: Step[]
  lab?: 'load' | 'routing' | 'offline' | 'scan' | 'cache' | 'recovery' | 'backup' | 'empty'
}
export type ViewMode = '3d' | '2d'
export interface DiagramProps {
  scene: Scene
  mode: ViewMode
  paused: boolean
  replay: number
  focusId?: string
  onSelect: (id: string) => void
  onFallback: () => void
  sceneId: string
}
export interface DiagramHandle {
  zoom: (factor: number) => void
  reset: () => void
}
