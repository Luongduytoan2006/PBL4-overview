import type { Scene } from '../schema'
import type { Frame, Point, Sprite } from './geometry'
import { hasBadge } from './geometry.ts'

function mix(a: Point, b: Point, t: number) {
  return {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t}
}

function touchesCaption(p: Point, s: Sprite, half: number, small: boolean) {
  const dx = Math.abs(p.x - s.x) - half
  const above = p.y < s.y
  const gap = Math.abs(p.y - s.y) - s.height / 2
  if (gap < 0 || gap > (small ? 27 : 32)) return false
  if (above) return hasBadge(s.node) && dx < (s.node.badge?.length ?? 8) * 3.45 + 10
  return dx < s.node.label.length * (small ? 3.25 : 4) + 8
}

// From a floor point, look toward the camera along the projected depth
// axis. Keep the arrow visible when a route enters the back of a machine.
function obscured(point: Point, sprite: Sprite, frame: Frame) {
  if (!frame.depth) return false
  const {site} = sprite
  const {pitch, yaw} = frame.view
  const height = sprite.height / frame.spacing
  let near = 0, far = height / Math.tan(pitch) * .69
  function clip(coordinate: number, direction: number, extent: number) {
    if (Math.abs(direction) < 1e-6) return Math.abs(coordinate) <= extent
    const a = (-extent - coordinate) / direction, b = (extent - coordinate) / direction
    near = Math.max(near, Math.min(a, b))
    far = Math.min(far, Math.max(a, b))
    return near < far
  }
  return clip(point.x - site.x, Math.sin(yaw), site.halfWidth * .88)
    && clip(point.y - site.y, Math.cos(yaw), site.halfHeight * .83)
}

export function tracks(scene: Scene, frame: Frame) {
  const small = frame.width < 570
  const labels: (Point & {half: number})[] = []
  return scene.edges.map((edge, i) => {
    const target = frame.sprites.find(s => s.node.id === edge.to)!
    const path = frame.paths[i]
    const pixels = path.map(frame.project)
    let total = 0
    const segments = path.slice(1).map((p, k) => {
      const a = pixels[k], b = pixels[k + 1], from = path[k]
      const length = Math.hypot(p.x - from.x, p.y - from.y)
      total += length
      return {a, b, from, to: p, length, end: total, width: Math.hypot(b.x - a.x, b.y - a.y)}
    })
    // Travel at a constant speed on the actual floor, including at elbows.
    function at(t: number) {
      const dist = t * total
      const s = segments.find(item => item.end >= dist) ?? segments.at(-1)!
      return mix(s.a, s.b, 1 - (s.end - dist) / s.length)
    }
    function arrow() {
      for (let k = segments.length - 1; k >= 0; k--) {
        const {a, b, from, to, width} = segments[k]
        const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI
        for (let gap = 5; gap < width; gap += 2) {
          const t = 1 - gap / width
          const pixel = mix(a, b, t)
          if (!obscured(mix(from, to, t), target, frame) && !touchesCaption(pixel, target, 3, small))
            return {to: pixel, angle}
        }
      }
      const {a, b} = segments[0]
      return {to: mix(a, b, .5), angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI}
    }
    function label() {
      if (!edge.label) return pixels[0]
      const half = edge.label.length * (small ? 3.1 : 3.45)
      const longest = [...segments].sort((a, b) => b.width - a.width)
      for (const {a, b, width} of longest) {
        const ux = (b.x - a.x) / width, uy = (b.y - a.y) / width
        for (const gap of [14, 23, 32, 41]) for (const side of [1, -1]) {
          const offset = side * (gap + Math.abs(uy) * half)
          for (const t of [.5, .35, .65, .2, .8]) {
            const p = mix(a, b, t)
            p.x -= uy * offset
            p.y += ux * offset
            if (p.x < half || p.x > frame.width - half || p.y < 10 || p.y > frame.height - 10) continue
            if (labels.some(l => Math.abs(l.x - p.x) < half + l.half + 8 && Math.abs(l.y - p.y) < 17)) continue
            if (frame.sprites.some(s => touchesCaption(p, s, half, small) ||
              (Math.abs(p.x - s.x) < s.width / 2 + half + 3 && Math.abs(p.y - s.y) < s.height / 2 + 6))) continue
            labels.push({...p, half})
            return p
          }
        }
      }
      return at(.5)
    }
    return {
      from: pixels[0], ...arrow(), at, label: label(),
      path: 'M' + pixels.map(p => p.x + ',' + p.y).join('L'),
    }
  })
}
