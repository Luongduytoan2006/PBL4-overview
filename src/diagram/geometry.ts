import type { Scene, Unit } from '../schema'
import { routeLinks } from './paths.ts'
import type { GridNode } from './paths.ts'

export const home = { pitch: .705, yaw: -.4, zoom: 1, dx: 0, dy: 0 }
export type Camera = typeof home
export interface Point { x: number; y: number }

interface Site extends GridNode {
  node: Unit
}

export interface Sprite extends Point {
  site: Site
  node: Unit
  worldX: number
  worldZ: number
  width: number
  height: number
}

export interface Frame {
  width: number
  height: number
  scale: number
  spacing: number
  origin: Point
  sprites: Sprite[]
  view: Camera
  depth: boolean
  project: (point: Point) => Point
  paths: Point[][]
}

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

export function hasBadge(node: Unit) {
  return Boolean(node.badge || node.load !== undefined || node.status === 'down' || node.status === 'repair')
}

// Half-width and half-depth of each plinth, then the height and back
// edge of the equipment on it. Units match models.ts before scaling.
const dimensions: Record<Unit['model'], [number, number, number, number]> = {
  laptop: [1.215, .97, 1.68, .79],
  monitor: [1.215, .865, 1.9, .25],
  people: [1.3, .95, .97, .69],
  database: [1.09, 1.09, 1.52, .78],
  server: [1.028, .955, 1.65, .79],
  storage: [1.028, .955, 1.65, .79],
  document: [1.012, .935, 1.74, .28],
  queue: [1.012, .935, 1.74, .57],
  coordinator: [1.065, .955, 1.46, .72],
  llm: [1.065, .955, 1.39, .72],
  index: [1.065, .955, 1.39, .72],
  gpu: [1.07, 1, .92, .75],
  disk: [1.07, 1, .93, .62],
  ram: [1.07, 1, 1.06, .72],
}

export const base = .215

// The routing map never depends on a projection, camera gesture or frame
// time. An x/y pair here is an integer intersection on the X/Z floor.
export function floorPlan(scene: Scene) {
  const rows = Math.max(...scene.nodes.map(a => scene.nodes.filter(b => a.x === b.x).length))
  const ratio = scene.nodes.length >= 6 ? .98 : rows >= 3 ? 1.08 : rows === 2 ? 1.33 : 1.52
  const sites = scene.nodes.map(node => {
    const [w, d] = dimensions[node.model]
    return {
      id: node.id, node,
      x: Math.round((node.x - 50) * .24),
      y: Math.round((node.y - 50) * .2),
      halfWidth: w * ratio,
      halfHeight: d * ratio,
    }
  })
  return {sites, paths: routeLinks(sites, scene.edges), zones: scene.zones, ratio}
}

// The same two basis vectors are used by the WebGL floor, the SVG grid,
// the paths, the zone boundaries and the HTML hit targets.
function basis(yaw: number, pitch: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw), squash = Math.sin(pitch)
  const point = ({x, y}: Point) => ({x: c * x - s * y, y: (s * x + c * y) * squash})
  function box(site: Site, ratio: number) {
    const { halfWidth: w, halfHeight: d, node } = site
    const [, , top, back] = dimensions[node.model]
    const below = (Math.abs(s) * w + Math.abs(c) * d) * squash
    const radius = Math.abs(c) * w + Math.abs(s) * d
    const above = (Math.abs(s) * w * .88 + Math.abs(c) * back * ratio) * squash
      + (base + top) * Math.cos(pitch) * ratio
    return {radius, below, above: Math.max(above, below)}
  }
  return {point, box}
}

type Plan = ReturnType<typeof floorPlan>

// The outline snaps outwards to grid lines. Its corners can reach beyond
// the models, especially at the far end of an oblique row of machines.
export function zoneCorners({x, y, halfWidth, halfHeight}: GridNode): Point[] {
  const w = Math.ceil(halfWidth + .4), h = Math.ceil(halfHeight + .4)
  return [{x: x - w, y: y - h}, {x: x + w, y: y - h},
    {x: x - w, y: y + h}, {x: x + w, y: y + h}]
}

// Use a uniform number of pixels per square, with room for text that
// remains upright and readable even on compact stages.
function fit(plan: Plan, width: number, height: number, depth: boolean) {
  const projection = basis(depth ? home.yaw : 0, depth ? home.pitch : Math.PI / 2)
  const compact = width < 570
  const zoned = new Set(plan.zones?.flatMap(z => z.ids))
  const entries = plan.sites.map(site => {
    const zone = zoned.has(site.id)
    const head = (zone ? 29 : 8) + (hasBadge(site.node) ? (compact ? 23 : 30) : 4)
    const foot = compact ? 30 : 36
    const {x, y} = projection.point(site)
    const {radius, above, below} = projection.box(site, plan.ratio)
    return {x, y, radius, above, below, head, foot}
  })
  for (const path of plan.paths) for (const turn of path.slice(1, -1)) {
    entries.push({...projection.point(turn), radius: 0, above: 0, below: 0, head: 12, foot: 12})
  }
  for (const zone of plan.zones ?? []) for (const corner of zone.area?.corners ?? []) {
    entries.push({...projection.point(corner), radius: 0, above: 0, below: 0, head: 13, foot: 7})
  }
  for (const site of plan.sites) {
    if (!zoned.has(site.id)) continue
    for (const corner of zoneCorners(site)) {
      entries.push({...projection.point(corner), radius: 0, above: 0, below: 0, head: 6, foot: 6})
    }
  }
  const minX = Math.min(...entries.map(r => r.x - r.radius))
  const maxX = Math.max(...entries.map(r => r.x + r.radius))
  const margin = compact ? 12 : 23
  // A stack of replicas projects toward the right. Leave room for its
  // last status badge so it stays with that replica on narrow screens.
  const stack = plan.sites.filter(s => s.x > 0 && hasBadge(s.node))
  const gutter = compact && depth && stack.some(s => stack.filter(p => p.x === s.x).length >= 3) ? 44 : 0
  let spacing = Math.min((width - margin * 2 - gutter) / (maxX - minX), 76)
  for (const a of entries) for (const b of entries) {
    const extent = b.y + b.below - (a.y - a.above)
    if (extent > 0) spacing = Math.min(spacing, (height - a.head - b.foot) / extent)
  }
  spacing = Math.max(1, spacing)
  const minY = Math.min(...entries.map(r => (r.y - r.above) * spacing - r.head))
  const maxY = Math.max(...entries.map(r => (r.y + r.below) * spacing + r.foot))
  return {spacing, dx: -(minX + maxX) * spacing / 2 - gutter / 2, dy: -(minY + maxY) / 2}
}

export function layout(plan: Plan, width: number, height: number, camera: Camera, depth: boolean): Frame {
  const view = depth ? camera : {...camera, pitch: Math.PI / 2, yaw: 0}
  const { dx, dy, yaw, pitch, zoom } = view
  const fitView = fit(plan, width, height, depth)
  const origin = {x: width/2 + dx + fitView.dx * zoom, y: height/2 + dy + fitView.dy * zoom}
  const projection = basis(yaw, pitch)
  const spacing = fitView.spacing * zoom
  const project = (p: Point) => {
    const {x, y} = projection.point(p)
    return {x: origin.x + x * spacing, y: origin.y + y * spacing}
  }
  const sprites = plan.sites.map(site => {
    const {x, y} = project(site)
    const {radius, above, below} = projection.box(site, plan.ratio)
    return {
      site, node: site.node,
      worldX: site.x * fitView.spacing,
      worldZ: site.y * fitView.spacing,
      x, y: y + (below - above) * spacing / 2,
      width: radius * spacing * 2,
      height: (above + below) * spacing,
    }
  })
  return {width, height, view, depth, origin, spacing, scale: fitView.spacing * plan.ratio,
    sprites, project, paths: plan.paths}
}
