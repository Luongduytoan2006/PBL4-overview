import { clamp } from './geometry'
import type { Frame, Point } from './geometry'

interface Rect extends Point { w: number; h: number }

// Labels are screen-space annotations. Keep them clear of the actual
// silhouettes and each other, even when a line of machines is foreshortened.
function freeSlot(box: Rect, taken: Rect[], frame: Frame, side: number) {
  const {x, y, w, h} = box
  if (x < 0 || x > frame.width || y < 0 || y > frame.height) return {x, y}
  const left = w + 3, right = frame.width - w - 3
  let best = {x: clamp(x, left, right), y}
  let cost = Infinity
  for (const offset of [0, -2, 7, 14, 22, 30, 40, 48, -14, -28, -44]) {
    const cy = y + offset * side
    if (cy - h < 1 || cy + h > frame.height - 1) continue
    const row = taken.filter(r => Math.abs(cy - r.y) < h + r.h + 2)
    const options = [clamp(x, left, right)]
    for (const r of row) options.push(r.x - r.w - w - 4, r.x + r.w + w + 4)
    for (const cx of options) {
      if (cx < left || cx > right) continue
      const distance = Math.abs(x - cx) + Math.abs(offset) * 1.5
      if (distance >= cost || row.some(r => Math.abs(cx - r.x) < w + r.w + 2)) continue
      cost = distance
      best = {x: cx, y: cy}
      if (cost === 0) return best
    }
  }
  return best
}

// Read once when the scene, font or view changes. Nothing measures the
// DOM while packets travel.
export function arrangeLabels(host: HTMLElement, frame: Frame) {
  const taken: Rect[] = frame.sprites.map(s => ({x: s.x, y: s.y, w: s.width / 2, h: s.height / 2}))
  for (const e of host.querySelectorAll<SVGGraphicsElement>('.diagram-zone rect, .diagram-edge-label')) {
    const {x, y, width, height} = e.getBBox()
    taken.push({x: x + width/2, y: y + height/2, w: width/2, h: height/2})
  }
  const nodes = host.querySelectorAll<HTMLElement>('.diagram-node')
  const labels = frame.sprites.flatMap((s, i) => {
    const elements = nodes[i].querySelectorAll<HTMLElement>('.diagram-caption, .diagram-badge')
    return [...elements].map(element => {
      const side = element.classList.contains('diagram-badge') ? -1 : 1
      const w = element.offsetWidth / 2, h = element.offsetHeight / 2
      return {element, side, w, h, x: s.x, y: s.y + side * (s.height / 2 + 4 + h)}
    })
  })
  labels.sort((a,b) => a.side - b.side || a.x - b.x)
  for (const label of labels) {
    const p = freeSlot(label, taken, frame, label.side)
    taken.push({...p, w: label.w, h: label.h})
    label.element.style.translate = `${p.x - label.x}px ${p.y - label.y}px`
  }
}
