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
  onArrive?: () => void
}

interface LinesProps extends Omit<ScaleProps, 'scene' | 'selected' | 'onSelect'> {
  edges: Link[]
  route: (edge: Link) => NonNullable<Link['path']>
  viewBox?: string
}

const travelMs = 1000

export function ScaleLines({ edges, route, paused, replay, phase, packetMs, viewBox, onArrive }: LinesProps) {
  const svg = useRef<SVGSVGElement>(null)
  const lanes = edges.flatMap(edge => scaleLanes({...edge, path: route(edge)}, phase, 5))
  const moving = (edge: Link) => edge.kind !== 'idle' && edge.motion !== false
  lanes.sort((a, b) => Number(moving(a)) - Number(moving(b)))
  useLayoutEffect(() => {
    const packets = Array.from(svg.current!.querySelectorAll('.scale-packet'), element =>
      element.animate({offsetDistance: ['0%', '100%']}, {
        duration: travelMs, iterations: onArrive ? 1 : Infinity, fill: 'forwards', easing: 'cubic-bezier(.25,.15,.75,.85)',
      }))
    // Parallel packets share a duration. Only one advances the simulation.
    if (onArrive && packets.length) packets[0].onfinish = onArrive
    return () => packets.forEach(packet => {
      packet.onfinish = null
      packet.cancel()
    })
  }, [replay, phase, onArrive])
  useLayoutEffect(() => {
    for (const packet of svg.current!.getAnimations({subtree: true})) {
      packet.playbackRate = travelMs / packetMs
      if (paused) {
        // Show a newly selected step halfway along its route. A live pause holds its position.
        if (packet.currentTime === 0) packet.currentTime = travelMs / 2
        packet.pause()
      } else packet.play()
    }
  }, [paused, replay, phase, packetMs, onArrive])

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
        {active && <g className="scale-packet" stroke={color} strokeLinecap="round"
          style={{offsetPath: `path("${d}")`, offsetRotate: '0deg'}}>
          {/* Round caps keep the packet circular even when the host map stretches. */}
          <path d="M0 0h0" strokeWidth="24" opacity=".18" vectorEffect="non-scaling-stroke"/>
          <path d="M0 0h0" strokeWidth="12" vectorEffect="non-scaling-stroke"/>
        </g>}
      </g>
    })}
  </svg>
}
