import { useImperativeHandle, useLayoutEffect, useState } from 'react'
import type { ForwardedRef, RefObject } from 'react'
import type { DiagramHandle, ViewMode } from '../schema'
import { clamp, home } from './geometry'
import type { Point, Camera } from './geometry'

function zoom(view: Camera, factor: number, x = 0, y = 0): Camera {
  const level = clamp(view.zoom * factor, .53, 3)
  return {
    ...view, zoom: level,
    dx: x + (view.dx - x) * level / view.zoom,
    dy: y + (view.dy - y) * level / view.zoom,
  }
}

export function useCamera(
  root: RefObject<HTMLDivElement | null>, controls: ForwardedRef<DiagramHandle>, mode: ViewMode, sceneId: string,
) {
  const [view, setView] = useState(home)
  useImperativeHandle(controls, () => ({
    zoom: factor => setView(v => zoom(v, factor)),
    reset: () => setView(home),
  }), [])

  useLayoutEffect(() => {
    setView(home)
    const host = root.current!
    const pointers = new Map<number, Point>()
    const controller = new AbortController()
    const { signal } = controller
    let start: Point, rotate = false, moved = false
    function local(e: MouseEvent) {
      const r = host.getBoundingClientRect()
      return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }
    }

    host.addEventListener('wheel', e => {
      e.preventDefault()
      const p = local(e)
      const amount = e.deltaY * (e.deltaMode === 1 ? 16 : 1)
      setView(v => zoom(v, Math.exp(-amount * .00175), p.x, p.y))
    }, { signal, passive: false })
    host.addEventListener('contextmenu', e => e.preventDefault(), { signal })
    host.addEventListener('pointerdown', e => {
      const point = local(e)
      if (!pointers.size) {
        start = point
        moved = false
        rotate = mode === '3d' && (e.button === 2 || e.pointerType === 'touch')
      }
      pointers.set(e.pointerId, point)
      const target = (e.target as Element).closest('button') ?? host
      target.setPointerCapture(e.pointerId)
      host.dataset.dragging = 'true'
    }, { signal })
    host.addEventListener('pointermove', e => {
      const last = pointers.get(e.pointerId)
      if (!last) return
      const p = local(e)
      if (!moved && pointers.size === 1 && Math.hypot(start.x - p.x, start.y - p.y) < 4) return
      moved = true
      pointers.set(e.pointerId, p)
      const dx = p.x - last.x, dy = p.y - last.y
      const other = [...pointers.values()].find(q => q !== p)
      if (other) {
        const oldDistance = Math.hypot(last.x - other.x, last.y - other.y)
        if (oldDistance < 2) return
        const factor = Math.hypot(p.x - other.x, p.y - other.y) / oldDistance
        setView(v => zoom(v, factor, other.x, other.y))
      } else if (rotate) {
        setView(v => ({...v, yaw: v.yaw - dx * .006, pitch: clamp(v.pitch + dy * .005, .23, 1.28)}))
      } else {
        setView(v => ({...v, dx: v.dx + dx, dy: v.dy + dy}))
      }
    }, { signal })
    function release(e: PointerEvent) {
      pointers.delete(e.pointerId)
      if (!pointers.size) delete host.dataset.dragging
    }
    host.addEventListener('pointerup', release, { signal })
    host.addEventListener('pointercancel', release, { signal })
    host.addEventListener('lostpointercapture', release, { signal })
    host.addEventListener('click', e => {
      if (moved && e.detail !== 0) {
        e.preventDefault()
        e.stopPropagation()
      }
    }, { signal, capture: true })
    return () => controller.abort()
  }, [root, mode, sceneId])
  return view
}
