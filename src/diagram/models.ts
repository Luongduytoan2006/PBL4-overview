// Miniatures adapted from the user's gdgoc-dev-roadmap/src/models.js.
// All shapes are built here. The diagram can run without an asset server.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Unit } from '../schema'
import { tones } from './palette'

type Color = T.ColorRepresentation
const ink = 0x1f2c44
const led = 0x67ffbc
const shade = (c: Color, amount: number) => new T.Color(c)
  .lerp(new T.Color(amount > 0 ? 0xffffff : 0x11182b), Math.abs(amount))

function mesh(g: T.Group, shape: T.BufferGeometry, color: Color, x: number, y: number, z: number, lit = false) {
  const material = lit ? new T.MeshBasicMaterial({ color })
    : new T.MeshStandardMaterial({ color, roughness: .54, metalness: .08 })
  const part = new T.Mesh(shape, material)
  part.position.set(x, y, z)
  g.add(part)
  return part
}

function box(g: T.Group, w: number, h: number, d: number, color: Color, x: number, y: number, z: number, bevel = .04, lit = false) {
  return mesh(g, bevel ? new RoundedBoxGeometry(w, h, d, 2, bevel) : new T.BoxGeometry(w, h, d), color, x, y, z, lit)
}

function disc(g: T.Group, radius: number, height: number, color: Color, y: number, x = 0, z = 0) {
  return mesh(g, new T.CylinderGeometry(radius, radius, height, 48), color, x, y, z)
}

function foot(g: T.Group, w: number, d: number, color: Color) {
  box(g, w, .23, d, 0x35445c, 0, -.10, 0, .105)
  box(g, w - .02, .105, d - .02, color, 0, -.016, 0, .05)
  box(g, w - .035, .135, d - .035, 0x899dbb, 0, .045, 0, .065)
  box(g, w - .09, .055, d - .09, 0xd4e1f1, 0, .105, 0, .026)
}

// The laptop and display show the two sides of one browser interaction.
function computer(g: T.Group, color: Color, laptop: boolean) {
  foot(g, 2.43, laptop ? 1.94 : 1.73, color)
  const lid = new T.Group()
  if (laptop) {
    box(g, 2.04, .145, 1.38, 0x50647f, 0, .203, 0)
    box(g, 2.055, .08, 1.39, 0xe3ecfb, 0, .26, 0)
    box(g, 1.78, .024, .7, ink, 0, .303, -.125, .009)
    const keys = new T.InstancedMesh(new T.BoxGeometry(.124, .022, .124),
      new T.MeshStandardMaterial({ color: 0x8697b3 }), 48)
    for (let i = 0; i < 48; i++) keys.setMatrixAt(i, new T.Matrix4().makeTranslation(
      (i % 12 - 5.5) * .146, .32, Math.floor(i / 12) * .155 - .36))
    g.add(keys)
    box(g, .63, .01, .285, 0xacc0dc, 0, .303, .433, .005)
    lid.position.set(0, .285, -.587)
    lid.rotation.x = -.15
  } else {
    box(g, 1.21, .13, .83, ink, 0, .198, 0)
    box(g, .49, .52, .35, 0x8daedb, 0, .45, 0)
    lid.position.set(0, .51, -.024)
  }
  g.add(lid)
  box(lid, 2.14, 1.39, laptop ? .157 : .35, laptop ? 0x93a8c6 : color, 0, .69, laptop ? 0 : -.08, .075)
  box(lid, 2.07, 1.32, .085, 0x19243b, 0, .69, .08, .037)
  const page = document.createElement('canvas')
  page.width = 512
  page.height = 320
  const ctx = page.getContext('2d')!
  function rect(x: number, y: number, w: number, h: number, fill: string, r = 7) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fillStyle = fill
    ctx.fill()
  }
  rect(0, 0, 512, 320, '#f0f6ff', 0)
  rect(0, 0, 512, 46, '#304567', 0)
  ;['#ff8b7d','#ffcc76','#67fbbc'].forEach((c, i) => rect(17 + i * 24, 15, 15, 15, c, 8))
  rect(110, 11, 309, 23, '#6b83ac')
  if (laptop) {
    rect(0, 46, 95, 284, '#466bb1', 0)
    for (let i = 0; i < 5; i++) rect(18, 80 + 40 * i, 56, 10, '#b9d8ff')
    rect(120, 75, 211, 20, '#536f9f')
    rect(373, 69, 111, 31, '#2db995')
    for (let i = 0; i < 3; i++) {
      rect(120, 132 + i * 62, 38, 36, ['#6ea7ff','#ad80ee','#ffad5e'][i])
      rect(176, 138 + i * 62, 118 + i * 18, 19, '#90a8cc')
      rect(383, 138 + i * 62, 89, 19, '#b3c7e7')
    }
  } else {
    for (let i = 0; i < 3; i++) rect(205 + i * 32, 110 - [0, 27, 11][i], 23, 37 + [0, 27, 11][i], ['#32bd99','#517fff','#ae81e7'][i])
    rect(58, 176, 396, 63, '#adc8f6', 30)
    rect(65, 183, 382, 49, '#ffffff', 25)
    rect(103, 200, 207, 15, '#728dbb')
    rect(375, 182, 70, 51, '#487df1', 25)
    rect(130, 258, 250, 12, '#bfd0ea')
  }
  const screen = mesh(lid, new T.PlaneGeometry(1.93, 1.176), 0xffffff, 0, .694, .126, true)
  screen.material.map = new T.CanvasTexture(page)
  screen.material.map.colorSpace = T.SRGBColorSpace
}

function server(g: T.Group, color: Color, storage: boolean, power: Color) {
  foot(g, 2.055, 1.91, color)
  box(g, 1.54, 1.415, 1.315, ink, 0, .86, 0, .095)
  for (let i = 0; i < 3; i++) {
    const y = .382 + .5 * i
    box(g, 1.79, .47, 1.576, color, 0, y, 0, .076)
    box(g, 1.795, .126, 1.582, shade(color, .38), 0, y + .173, 0, .056)
    box(g, 1.53, .247, .06, ink, 0, y - .02, .79, .028)
    for (let j = 0; j < 2; j++)
      box(g, .078, .078, .021, j ? 0xffc663 : power, -.617 + j * .15, y - .022, .828, .01, true)
    const count = storage ? 2 : 5
    for (let j = 0; j < count; j++)
      box(g, storage ? .39 : .056, .118, .021, shade(color, .33), -.175 + j * (.87 / count), y - .02, .829, .008)
    for (let j = 0; j < 4; j++)
      box(g, .012, .142, .058, shade(color, -.65), .899, y - .03, .07 + j * .127, 0)
  }
  if (storage) {
    for (let i = -1; i <= 1; i++) {
      box(g, .79, .031, .152, shade(color, -.75), 0, 1.63, i * .224, .014)
      box(g, .084, .016, .079, color, -.275, 1.654, i * .224, .007)
    }
  } else {
    const mark = shade(color, -.72)
    for (const sign of [-1, 1]) box(g, .39, .026, .094, mark, -.175, 1.63, sign * .111, .011).rotation.y = sign * .668
    box(g, .345, .026, .091, mark, .27, 1.63, .19, .011)
  }
}

function database(g: T.Group, color: Color, power: Color) {
  disc(g, 1.092, .16, ink, -.096)
  disc(g, 1.078, .06, color, .012)
  disc(g, 1.045, .093, 0xc9d3e9, .082)
  disc(g, .78, 1.225, shade(color, -.58), .797)
  for (let i = 0; i < 3; i++) {
    const h = .364 + i * .451
    disc(g, .886, .334, color, h)
    disc(g, .886, .056, shade(color, .47), h + .162)
    disc(g, .872, .05, shade(color, -.26), h - .174)
    mesh(g, new T.SphereGeometry(.055, 12, 8), power, 0, h, .872, true)
  }
  disc(g, .823, .024, shade(color, .38), 1.47)
  mesh(g, new T.TorusGeometry(.626, .018, 8, 48), color, 0, 1.494, 0).rotation.x = Math.PI / 2
}

function processor(g: T.Group, color: Color, model: Unit['model']) {
  foot(g, 2.14, 2, color)
  if (model === 'ram') {
    for (let i = 0; i < 3; i++) {
      const y = .34 + i * .344
      box(g, 1.76, .226, 1.41, shade(color, -.39), 0, y, 0)
      for (let j = -2; j <= 2; j++) box(g, .175, .099, .032, 0xffd88a, j * .279, y, .709, .009)
    }
    for (let i = -1; i <= 1; i++) box(g, .365, .113, .855, ink, i * .493, 1.193, 0, .027)
  } else if (model === 'disk') {
    box(g, 1.715, .586, 1.49, shade(color, -.27), 0, .438, 0, .11)
    box(g, 1.73, .14, 1.525, shade(color, .4), 0, .739, 0)
    box(g, 1.31, .115, .032, ink, 0, .4, .75)
    disc(g, .603, .059, ink, .82)
    disc(g, .552, .046, color, .852)
    disc(g, .185, .077, ink, .89)
  } else {
    box(g, 1.659, .406, 1.443, ink, 0, .379, 0)
    for (let k = -3; k <= 3; k++) for (const s of [-1, 1]) {
      box(g, .075, .14, .202, 0xfed071, k * .188, .291, s * .781, .02)
      box(g, .185, .14, .076, 0xfed071, s * .889, .291, k * .175, .02)
    }
    box(g, 1.397, .212, 1.184, color, 0, .689, 0, .077)
    box(g, .98, .115, .823, shade(color, .28), 0, .838, 0)
    for (const sign of [-1, 1]) for (const x of [-.3, .3])
      box(g, .3, .023, .073, ink, x, .908, sign * .086, .01).rotation.y = Math.sign(x) * sign * .7
  }
}

function graph(g: T.Group, color: Color, coordinator: boolean) {
  foot(g, 2.13, 1.911, color)
  if (coordinator) {
    box(g, 1.85, .902, 1.635, shade(color, -.12), 0, .625, 0, .155)
    box(g, 1.84, .23, 1.642, shade(color, .28), 0, 1.028, 0, .1)
    box(g, 1.55, .399, .044, ink, 0, .592, .82)
    for (let i = 0; i < 4; i++) box(g, .238, .161, .039, led, i * .34 - .514, .609, .85)
  }
  const y = coordinator ? 1.182 : .788
  const core = new T.Vector3(0, y, 0)
  mesh(g, new T.SphereGeometry(.276), coordinator ? ink : color, ...core.toArray())
  for (let i = 0; i < 6; i++) {
    const pos = new T.Vector3(.626 * Math.cos(Math.PI*i/3), coordinator ? y : y + .41 * (i % 2 ? -1 : 1), .626 * Math.sin(Math.PI*i/3))
    const line = pos.clone().sub(core)
    const center = core.clone().lerp(pos, .5)
    const beam = mesh(g, new T.CylinderGeometry(.043, .043, line.length(), 8), coordinator ? ink : shade(color, .41), ...center.toArray())
    beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), line.normalize())
    mesh(g, new T.SphereGeometry(coordinator ? .118 : .187, 16, 12), coordinator ? ink : i % 2 ? led : 0xffc869, ...pos.toArray())
  }
}

function papers(g: T.Group, color: Color, queue: boolean) {
  foot(g, 2.024, 1.87, color)
  for (let i = 2; i >= 0; i--) {
    const z = (.9 - i) * (queue ? .49 : .214)
    const y = .82 + .13 * i
    box(g, 1.298, 1.354, .113, i ? shade(color, -.155 * i) : 0xf2f5fc, 0, y, z, .051)
    for (let j = 0; j < 4; j++) box(g, j ? .908 : .594, .075, .025, j ? 0x92aacc : color, j ? 0 : -.157, y + .396 - j * .234, z + .065, .01)
  }
}

// Fill the platform from the middle. Past 12 people the same group
// spreads into a 6 × 4 grid without rebuilding meshes while dragging.
const regular = [5, 6, 1, 10, 4, 2, 9, 7, 0, 11, 3, 8]
const packed = [8, 15, 2, 21, 6, 4, 19, 17, 0, 23, 5, 18, 9, 14, 1, 22, 7, 16, 3, 20, 10, 13, 11, 12]

function users(g: T.Group) {
  foot(g, 2.6, 1.9, 0x99c1dc)
  return packed.map((_, i) => {
    const avatar = new T.Group()
    g.add(avatar)
    const color = [0xffab61, 0x9d88f8, 0x7ebeff, 0x55deb1, 0xff806d][i % 5]
    mesh(avatar, new T.CapsuleGeometry(.156, .24, 5, 12), color, 0, .269, 0)
    mesh(avatar, new T.SphereGeometry(.149, 16, 12), 0xffdebc, 0, .682, 0)
    return avatar
  })
}

export function drawUsers(people: T.Group[], before: number, after: number, ms: number) {
  const { lerp, smoothstep } = T.MathUtils
  const density = lerp(Number(before > regular.length), Number(after > regular.length), smoothstep(ms, 0, 235))
  // All 24 avatars finish within the WebGL drawing window (850 ms).
  const stagger = Math.min(40, 500 / Math.max(1, Math.abs(after - before)))
  people.forEach((person, i) => {
    const delay = stagger * Math.max(0, i - Math.min(before, after))
    const size = lerp(Number(i < before), Number(i < after), smoothstep(ms, delay, delay + 265))
    person.visible = size > 0
    if (!person.visible) return
    const cell = regular[i], dense = packed[i]
    const x = (dense % 6 - 2.5) * .412
    const z = (Math.floor(dense / 6) - 1.5) * .416
    person.position.set(
      cell === undefined ? x : lerp((cell % 4 - 1.5) * .554, x, density), .13,
      cell === undefined ? z : lerp((Math.floor(cell / 4) - 1) * .532, z, density))
    person.scale.setScalar(size * (1 - density * .29))
  })
}

export function model(node: Unit) {
  const group = new T.Group()
  const off = node.status === 'down' || node.status === 'muted'
  const color = off ? '#77849a' : tones[node.tone ?? 'blue']
  const light = off ? 0x566272 : led
  let people: T.Group[] | undefined
  switch (node.model) {
    case 'people': people = users(group); break
    case 'monitor': case 'laptop': computer(group, color, node.model === 'laptop'); break
    case 'server': case 'storage': server(group, color, node.model === 'storage', light); break
    case 'database': database(group, color, light); break
    case 'gpu': case 'disk': case 'ram': processor(group, color, node.model); break
    case 'queue': case 'document': papers(group, color, node.model === 'queue'); break
    case 'coordinator': case 'index': case 'llm': graph(group, color, node.model === 'coordinator'); break
  }
  return {group, people}
}
