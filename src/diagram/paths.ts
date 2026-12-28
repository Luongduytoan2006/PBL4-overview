import type { Link } from '../schema'
import type { Point } from './geometry'

export interface GridNode extends Point {
  id: string
  halfWidth: number
  halfHeight: number
}

function distance(a: Point, b: Point) {
  return Math.abs(b.x - a.x) + Math.abs(b.y - a.y)
}

function segments(points: Point[]) {
  return points.slice(1).map((p, i) => [points[i], p] as const)
}

function crosses([a, b]: readonly Point[], node: GridNode, margin: number) {
  const w = node.halfWidth + margin, h = node.halfHeight + margin
  return Math.max(a.x, b.x) > node.x - w && Math.min(a.x, b.x) < node.x + w
    && Math.max(a.y, b.y) > node.y - h && Math.min(a.y, b.y) < node.y + h
}

function extent(node: GridNode, toward: Point) {
  return node.x === toward.x ? node.halfHeight : node.halfWidth
}

function normal(a: Point, b: Point) {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
  return { x: (a.y - b.y) / length, y: (b.x - a.x) / length }
}

// Offset the complete elbow, including its corner, to keep the two directions parallel.
export function parallelPath(points: Point[], offset: number) {
  return points.map((p, i) => {
    const before = normal(points[i - 1] ?? p, p)
    const after = normal(p, points[i + 1] ?? p)
    return { x: p.x + (before.x + after.x) * offset, y: p.y + (before.y + after.y) * offset }
  })
}

function lane(points: Point[], a: GridNode, b: GridNode, offset: number) {
  const path = parallelPath(points, offset)
  const trim = (node: GridNode, i: number, j: number) => {
    const radius = extent(node, points[j])
    path[i].x += Math.sign(points[j].x - points[i].x) * radius
    path[i].y += Math.sign(points[j].y - points[i].y) * radius
  }
  trim(a, 0, 1)
  trim(b, path.length - 1, path.length - 2)
  return path
}

// Try a straight path, elbows, then one free row or column. The small, fixed
// teaching diagrams have at most eight machines and do not need a maze solver.
function candidates(a: GridNode, b: GridNode, nodes: GridNode[]) {
  const paths: Point[][] = []
  if (a.x === b.x || a.y === b.y) paths.push([a, b])
  else paths.push([a, { x: a.x, y: b.y }, b], [a, { x: b.x, y: a.y }, b])
  if (a.y !== b.y) {
    const xs = nodes.map(n => n.x)
    for (let x = Math.min(...xs) - 3; x <= Math.max(...xs) + 3; x++) {
      if (x !== a.x && x !== b.x) paths.push([a, { x, y: a.y }, { x, y: b.y }, b])
    }
  }
  if (a.x !== b.x) {
    const ys = nodes.map(n => n.y)
    for (let y = Math.min(...ys) - 3; y <= Math.max(...ys) + 3; y++) {
      if (y !== a.y && y !== b.y) paths.push([a, { x: a.x, y }, { x: b.x, y }, b])
    }
  }
  return paths
}

type Segment = readonly [Point, Point]
function overlap([a,b]: Segment, [c,d]: Segment) {
  const axis = a.x === b.x ? 'x' : 'y'
  if (a[axis] !== c[axis] || a[axis] !== d[axis]) return 0
  const t = axis === 'x' ? 'y' : 'x'
  return Math.max(0, Math.min(Math.max(a[t], b[t]), Math.max(c[t], d[t])) -
    Math.max(Math.min(a[t], b[t]), Math.min(c[t], d[t])))
}

export function routeLinks(nodes: GridNode[], edges: Link[]): Point[][] {
  const routes = new Map<string, Point[]>()
  const taken: Segment[] = []
  const id = (a: string, b: string) => a + '/' + b
  const paired = (edge: Link) => edges.some(e => edge.from === e.to && edge.to === e.from)
  return edges.map(edge => {
    if (edge.path) return edge.path
    const a = nodes.find(n => n.id === edge.from)!
    const b = nodes.find(n => n.id === edge.to)!
    // The live map has a clear line of sight from the Coordinator to each replica.
    if (edge.direct) return lane([a, b], a, b, 0)
    // A symmetric half-cell shift separates the two lanes by exactly one cell.
    const offset = paired(edge) ? .5 : 0
    const reverse = routes.get(id(b.id, a.id))
    if (reverse) return lane([...reverse].reverse(), a, b, offset)
    const blockers = nodes.filter(n => n !== a && n !== b)
    let best = [a, b] as Point[]
    let min = Infinity
    for (const path of candidates(a, b, nodes)) {
      const lines = segments(path)
      const start = distance(a, path[1]) - extent(a, path[1])
      const end = distance(b, path.at(-2)!) - extent(b, path.at(-2)!)
      if (lines.length > 1 && Math.min(start, end) <= offset) continue
      let cost = lines.length * 2.1
      for (const line of lines) {
        const length = distance(...line)
        cost += length
        for (const node of blockers) {
          if (crosses(line, node, offset + .1)) cost += 1000
          else if (crosses(line, node, offset + .65)) cost += 2
        }
        if (lines.length > 1) for (const used of taken) cost += 2 * overlap(line, used)
      }
      // Prefer balanced elbows over tiny stubs close to a machine.
      if (lines.length > 1) cost += .08 * Math.abs(start - end) + Math.max(0, 1.3 - Math.min(start, end))
      if (cost < min) { min = cost; best = path }
    }
    routes.set(id(a.id, b.id), best)
    taken.push(...segments(best))
    return lane(best, a, b, offset)
  })
}
