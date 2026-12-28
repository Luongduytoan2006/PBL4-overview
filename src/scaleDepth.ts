import { tr } from './language.ts'
import { home } from './diagram/geometry.ts'
import type { Link, Scene, Unit } from './schema.ts'

// Columns and rows seen from the home camera. One point per service keeps
// every layer in place as the active route changes.
type Floor = Record<string, [number, number]>
const desktop: Floor = {
  cdn: [-40, -23], client: [-23, -23], 'api-lb': [0, -23],
  llm: [-40, -10], be1: [-14, -10], 'internal-lb': [0, -10], be2: [14, -10], appdb: [38, -10],
  coord1: [-14, 2], laws: [0, 2], coord2: [14, 2], vault: [38, 2],
  'grpc-lb': [-26, 10],
  embed1: [-40, 23], embed2: [-26, 23], embed3: [-12, 23],
  n1: [0, 23], n2: [8, 23], n3: [16, 23], n4: [24, 23], n5: [32, 23], n6: [40, 23],
}
const mobile: Floor = {
  cdn: [-10, -35], client: [0, -35], 'api-lb': [0, -25],
  be1: [-6, -17], be2: [6, -17],
  llm: [-10, -8], 'internal-lb': [0, -8], appdb: [10, -8],
  coord1: [-6, 1], coord2: [6, 1], laws: [0, 1],
  'grpc-lb': [-10, 10], vault: [10, 10],
  embed1: [-9, 21], embed2: [-9, 31], embed3: [-9, 41],
  n5: [2, 21], n6: [10, 21], n1: [2, 31], n2: [10, 31], n3: [2, 41], n4: [10, 41],
}

function layerTurns(edge: Link, narrow: boolean): [number, number][] {
  const floor = narrow ? mobile : desktop
  const [x, y] = floor[edge.from], [tx, ty] = floor[edge.to]
  if (edge.from === 'cdn' || edge.from === 'client') return []
  if (edge.from === 'api-lb') return narrow ? [[tx, y]] : [[x, -15], [tx, -15]]
  if (edge.to === 'internal-lb') return narrow ? [[tx, y]] : []
  if (edge.from === 'internal-lb') return narrow ? [[tx, y]] : [[x, -3], [tx, -3]]
  if (edge.to === 'appdb' || edge.to === 'llm') {
    if (x * tx > 0) return narrow ? [[tx, y]] : []
    if (edge.to === 'appdb') return narrow
      ? [[3, y], [3, -13], [tx, -13]]
      : [[-9, y], [-9, -12.5], [tx, -12.5]]
    const lane = narrow ? -13 : -5
    return [[x, lane], [tx, lane]]
  }
  if (edge.to === 'laws') return []
  if (edge.to === 'vault') {
    if (edge.from === 'laws') return narrow ? [[x, ty]] : [[x, 8], [22, 8], [22, ty]]
    if (edge.from === 'n5') {
      const lane = narrow ? 14 : 12
      return [[x, lane], [tx, lane]]
    }
    return narrow ? [[14, y], [14, ty]] : [[x, 12], [44, 12], [44, ty]]
  }
  if (edge.to === 'grpc-lb') return x < 0 ? [[tx, y]] : [[x, ty]]
  if (edge.from === 'grpc-lb') {
    if (narrow) return [[-14, y], [-14, ty]]
    return tx === x ? [] : [[tx, y]]
  }
  // Branch off the shared storage lane only when level with the target.
  if (narrow) return x < 0 ? [[x, 6], [6.5, 6], [6.5, ty]] : [[8, y], [8, ty]]
  return x < 0 ? [[x, 12], [tx, 12]] : [[21, y], [21, 12], [tx, 12]]
}

export function scaleDepth(scene: Scene, narrow: boolean): Scene {
  const floor = narrow ? mobile : desktop
  return {
    ...scene,
    nodes: place(scene.nodes, floor),
    edges: scene.edges.map(edge => ({
      ...edge, path: [floor[edge.from], ...layerTurns(edge, narrow), floor[edge.to]].map(floorPoint),
    })),
  }
}

export const machinesByHost = [
  ['be1', 'coord1', 'embed1', 'n1', 'n4'],
  ['be2', 'coord2', 'embed2', 'n2', 'n5'],
  ['embed3', 'n3', 'n6'],
]

const hosts: Floor = {
  vault: [0, 26],
  cdn: [-30, -37], client: [-8, -37], llm: [18, -37],
  'api-lb': [-8, -16], appdb: [0, -8], 'internal-lb': [-8, 1], laws: [0, 12], 'grpc-lb': [-8, 31],
  n1: [-54, -16], be1: [-30, -16], coord1: [-30, 12], n4: [-54, 31], embed1: [-30, 31],
  be2: [18, -16], n2: [36, -16], coord2: [18, 12], embed2: [18, 31], n5: [36, 31],
  n3: [53, -16], embed3: [53, 2], n6: [53, 31],
}
const stackedHosts: Floor = {
  vault: [-1, -23],
  cdn: [0, -46], client: [-11, -46], llm: [11, -46],
  'api-lb': [-11, -32], 'internal-lb': [0, -32], 'grpc-lb': [11, -32], laws: [5, -23], appdb: [-9, -23],
  be1: [-11, -11], coord1: [0, -11], embed1: [11, -11], n1: [-9, 1], n4: [11, 1],
  be2: [-11, 12], coord2: [0, 12], embed2: [11, 12], n2: [-9, 24], n5: [11, 24],
  embed3: [-2, 34], n3: [-9, 45], n6: [11, 45],
}

// The shared services form a spine between the two application servers.
// Keep the storage read and embedding call in separate lanes below it.
function desktopTurns(edge: Link): [number, number][] {
  const [x, y] = hosts[edge.from], [tx, ty] = hosts[edge.to]
  if (edge.to === 'vault' && edge.from === 'n5') return [[x, ty]]
  if (edge.to === 'vault' && edge.from === 'n6') return [[x, 39], [tx, 39]]
  if (edge.to === 'internal-lb' || edge.to === 'appdb') return [[x, ty]]
  if (edge.from === 'internal-lb') return [[x, 7], [tx, 7]]
  if (edge.to === 'grpc-lb') return x < tx
    ? [[x - 8, y], [x - 8, 23], [tx, 23]]
    : [[x, 23], [tx, 23]]
  if (edge.to === 'n1') return [[tx, y]]
  if (edge.to === 'n2') return [[tx, y]]
  if (edge.to === 'n3') return x < 0 ? [[x, 20], [45, 20], [45, ty]] : [[45, y], [45, ty]]
  if (edge.to === 'n5' || edge.to === 'n6') return x < 0
    ? [[x, 20], [tx, 20]]
    : [[tx, y]]
  return []
}

function stackedTurns(edge: Link): [number, number][] {
  const [x, y] = stackedHosts[edge.from], [tx, ty] = stackedHosts[edge.to]
  if (edge.to === 'vault' && edge.from === 'n5') return [[15, y], [15, -18], [tx, -18]]
  if (edge.to === 'vault' && edge.from === 'n6') return [[x, 50], [-15, 50], [-15, -28], [tx, -28]]
  if (edge.from === 'api-lb') return [[-14, y], [-14, ty]]
  if (edge.to === 'appdb') return [[-7, y], [-7, ty]]
  if (edge.to === 'internal-lb') return [[-5, y], [-5, ty]]
  if (edge.from === 'internal-lb') return [[x, y + 5], [-2.5, y + 5], [-2.5, ty]]
  if (edge.to === 'laws') return [[x, y - 5], [tx, y - 5]]
  if (edge.to === 'grpc-lb') return [[8, y], [8, ty]]
  if (edge.from === 'grpc-lb') return [[14, y], [14, ty]]
  if (/^n\d$/.test(edge.to)) return [[x, y + 6], [5, y + 6], [5, ty]]
  return []
}

export function deploymentDepth(scene: Scene, narrow: boolean): Scene {
  const shared = ['api-lb', 'internal-lb', 'grpc-lb', 'appdb', 'laws', 'vault']
  const floor = narrow ? stackedHosts : hosts
  const route = narrow ? stackedTurns : desktopTurns
  function area(left: number, right: number, title: number, top = -25, bottom = 39) {
    if (narrow) return
    return {
      corners: [floorPoint([left, top]), floorPoint([right, top]), floorPoint([right, bottom]), floorPoint([left, bottom])],
      label: floorPoint([title, top]),
    }
  }
  return {
    nodes: place(scene.nodes, floor),
    edges: scene.edges.filter(e => e.kind !== 'idle').map(edge => ({
      ...edge, path: [floor[edge.from], ...route(edge), floor[edge.to]].map(floorPoint),
    })),
    zones: [
      {label: 'VPC · Singapore', ids: [...shared, ...machinesByHost.flat()], tone: 'slate',
        fixedLabel: true, labelAt: 'internal-lb', area: area(-65, 65, -54, -29, 42)},
      {label: tr('Dịch vụ chung', 'Shared services'), ids: shared, tone: 'teal',
        fixedLabel: true, labelAt: 'grpc-lb', area: area(-18, 7, 0)},
      {label: 'EC2 1 · AZ A', ids: machinesByHost[0], tone: 'blue',
        fixedLabel: true, labelAt: 'be1', area: area(-62, -21, -42)},
      {label: 'EC2 2 · AZ B', ids: machinesByHost[1], tone: 'purple',
        fixedLabel: true, labelAt: 'be2', area: area(10, 41, 25)},
      {label: 'EC2 3 · AZ C', ids: machinesByHost[2], tone: 'orange',
        fixedLabel: true, labelAt: 'embed3', area: area(44, 62, 53)},
    ],
  }
}

function floorPoint([column, row]: [number, number]) {
  const c = Math.cos(home.yaw), s = Math.sin(home.yaw)
  return {x: c * column + s * row, y: c * row - s * column}
}

function place(nodes: Unit[], floor: Floor): Unit[] {
  return nodes.map(unit => {
    const point = floorPoint(floor[unit.id])
    // Invert floorPlan's scale and the camera's initial yaw, not its pitch.
    const x = 50 + point.x / .24
    const y = 50 + point.y / .2
    return {...unit, x, y}
  })
}
