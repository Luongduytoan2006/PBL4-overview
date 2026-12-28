import { useLayoutEffect, useRef } from 'react'
import type { Link, Scene } from './schema.ts'
import { scaleLanes, type Phase } from './scale.ts'

export interface ScaleProps {
  scene: Scene
  selected?: string
  onSelect: (id: string) => void
  paused: boolean
  replay: number
  phase: Phase
  packetMs: number
}

interface LinesProps extends Omit<ScaleProps, 'scene' | 'selected' | 'onSelect'> {
  edges: Link[]
  route: (edge: Link) => NonNullable<Link['path']>
  viewBox?: string
}

export function ScaleLines({ edges, route, paused, replay, phase, packetMs, viewBox }: LinesProps) {
  const svg = useRef<SVGSVGElement>(null)
  const lanes = edges.flatMap(edge => scaleLanes({...edge, path: route(edge)}, phase, 5))
  const moving = (edge: Link) => edge.kind !== 'idle' && edge.motion !== false
  lanes.sort((a, b) => Number(moving(a)) - Number(moving(b)))
  useLayoutEffect(() => {
    const clock = svg.current!
    clock.setCurrentTime(clock.animationsPaused() ? packetMs / 2000 : 0)
  }, [replay, phase, packetMs])
  useLayoutEffect(() => {
    if (paused) svg.current!.pauseAnimations()
    else svg.current!.unpauseAnimations()
  }, [paused])

  return <svg ref={svg} aria-hidden="true" viewBox={viewBox} preserveAspectRatio="none">
    <defs>
      {['request', 'response', 'write'].map(kind => <marker key={kind} id={'scale-' + kind}
        markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto" markerUnits="userSpaceOnUse">
        <path d="M0,1 L10,5 L0,9 L2,5 Z" fill={'var(--wire-' + kind + ')'}/>
      </marker>)}
    </defs>
    {lanes.map(edge => {
      const d = 'M' + edge.path!.map(p => p.x + ',' + p.y).join('L')
      const active = moving(edge)
      const color = 'var(--wire-' + edge.kind + ')'
      return <g key={edge.from + edge.to + edge.kind} data-route={edge.kind}
        data-flow={active ? edge.kind : undefined} data-from={edge.from} data-to={edge.to}>
        <path d={d} markerEnd={edge.kind === 'idle' ? undefined : 'url(#scale-' + edge.kind + ')'}
          fill="none" stroke={color} strokeWidth={active ? 3 : 1.7} strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
        {active && <circle key={d} r="5" stroke="var(--panel)" strokeWidth="1.5" fill={color}>
          <animateMotion path={d} dur={packetMs + 'ms'} calcMode="linear" repeatCount="indefinite"/>
        </circle>}
      </g>
    })}
  </svg>
}
