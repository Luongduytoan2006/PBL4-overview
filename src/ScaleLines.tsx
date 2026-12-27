import { useEffect, useRef } from 'react'
import type { Link, Scene } from './schema.ts'

export interface ScaleProps {
  scene: Scene
  selected?: string
  onSelect: (id: string) => void
  paused: boolean
  replay: number
}

interface LinesProps extends Pick<ScaleProps, 'paused' | 'replay'> {
  edges: Link[]
  route: (edge: Link) => string
  viewBox?: string
}

export function ScaleLines({ edges, route, paused, replay, viewBox }: LinesProps) {
  const svg = useRef<SVGSVGElement>(null)
  const active = edges.filter(edge => edge.kind === 'request')
  const duration = Math.max(active.length, 3)
  useEffect(() => { svg.current?.setCurrentTime(0) }, [replay])
  useEffect(() => {
    if (paused) svg.current?.pauseAnimations()
    else svg.current?.unpauseAnimations()
  }, [paused])

  return <svg ref={svg} aria-hidden="true" viewBox={viewBox} preserveAspectRatio="none">
    <defs>
      <marker id="scale-arrow" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto" markerUnits="userSpaceOnUse">
        <path d="M0,1 L10,5 L0,9 L2,5 Z" fill="var(--wire-request)"/>
      </marker>
    </defs>
    {edges.filter(edge => edge.kind === 'idle').map(edge => <g key={edge.from + edge.to} data-route="idle">
      <path d={route(edge)}/>
    </g>)}
    {active.map(edge => {
      const d = route(edge)
      const interval = `0;${(edge.at + .01) / duration};${(edge.at + .99) / duration}`
      return <g key={edge.from + edge.to} data-route="active">
        <path d={d} markerEnd="url(#scale-arrow)" vectorEffect="non-scaling-stroke"/>
        <circle r="4">
          <animate attributeName="opacity" values="0;1;0" calcMode="discrete" dur={duration + 's'}
            keyTimes={interval} repeatCount="indefinite"/>
          <animateMotion path={d} dur={duration + 's'} calcMode="linear" repeatCount="indefinite"
            keyPoints="0;0;1;1" keyTimes={interval + ';1'}/>
        </circle>
      </g>
    })}
  </svg>
}
