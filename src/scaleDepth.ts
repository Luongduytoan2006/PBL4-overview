import { tr } from './language.ts'
import { home } from './diagram/geometry.ts'
import type { Link, Scene, Unit } from './schema.ts'

// Columns and rows seen from the home camera. One point per service keeps
// every layer in place as the active route changes.
type Floor = Record<string, [number, number]>
const desktop: Floor = {
  vault: [33, 4],
  cdn: [-13, -17], client: [0, -17],
  'api-lb': [0, -10],
  llm: [-25, -11], be1: [-9, -4], be2: [9, -4], appdb: [25, -11],
  'internal-lb': [0, 1],
  coord1: [-9, 6], coord2: [9, 6], laws: [25, 16],
  'grpc-lb': [-19, 14],
  embed1: [-30, 24], embed2: [-19, 24], embed3: [-8, 24],
  n1: [0, 24], n2: [6, 24], n3: [12, 24], n4: [18, 24], n5: [24, 24], n6: [30, 24],
}
const mobile: Floor = {
  vault: [10, -32],
  cdn: [-8, -32], client: [1, -32],
  'api-lb': [1, -22],
  be1: [-5, -15], be2: [5, -15],
  llm: [-10, -7], 'internal-lb': [0, -7], appdb: [10, -7],
  coord1: [-5, 2], coord2: [5, 2], laws: [10, 12],
  'grpc-lb': [-6, 12],
  embed1: [-10, 23], embed2: [-4, 30], embed3: [-8, 40],
  n5: [2, 23], n6: [9, 23], n1: [2, 32], n2: [9, 32], n3: [2, 41], n4: [9, 41],
}

export function scaleDepth(nodes: Unit[], narrow: boolean): Unit[] {
  return place(nodes, narrow ? mobile : desktop)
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
  if (edge.to === 'internal-lb') return [[x, ty]]
  if (edge.from === 'internal-lb') return [[x, 7], [tx, 7]]
  if (edge.to === 'grpc-lb') return x < tx
    ? [[x - 8, y], [x - 8, 23], [tx, 23]]
    : [[x, 23], [tx, 23]]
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
  if (edge.to === 'internal-lb') return [[-5, y], [-5, ty]]
  if (edge.from === 'internal-lb') return [[x, y + 5], [-2.5, y + 5], [-2.5, ty]]
  if (edge.to === 'laws') return [[x, y - 5], [tx, y - 5]]
  if (edge.to === 'grpc-lb') return [[8, y], [8, ty]]
  if (edge.from === 'grpc-lb') return [[14, y], [14, ty]]
  if (edge.to === 'n5' || edge.to === 'n6') return [[x, y + 6], [5, y + 6], [5, ty]]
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
