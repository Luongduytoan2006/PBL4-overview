import { tr } from '../language.ts'
import * as T from 'three'
import type { Scene, Unit } from '../schema'
import { base } from './geometry'
import type { Frame } from './geometry'
import { drawUsers, model } from './models'

type Actor = ReturnType<typeof model> & {
  signature: string
  previousCount: number
  count: number
  entering: boolean
}

function dispose(group: T.Group) {
  group.removeFromParent()
  group.traverse(mesh => {
    if (!(mesh instanceof T.Mesh)) return
    if (mesh instanceof T.InstancedMesh) mesh.dispose()
    mesh.geometry.dispose()
    mesh.material.map?.dispose()
    mesh.material.dispose()
  })
}

function signature(node: Unit) {
  const off = node.status === 'down' || node.status === 'muted'
  return [node.model, node.tone, off].join('/')
}

export function createWorld(host: HTMLElement, lost: () => void) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', {alpha: true, antialias: true})
  if (!context) throw new Error(tr('Trình duyệt không hỗ trợ WebGL 2.', 'This browser does not support WebGL 2.'))
  const gl = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  gl.setPixelRatio(Math.min(Math.max(1.5, window.devicePixelRatio), 2))
  canvas.addEventListener('webglcontextlost', lost)
  host.append(canvas)
  const scene = new T.Scene()
  const floor = new T.Group()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 12000)
  const key = new T.DirectionalLight(0xfff5dd, 2.08)
  key.position.set(-3.5, 8, 5)
  const rim = new T.DirectionalLight(0xb7ccff, 1.19)
  rim.position.set(3, 6, -6)
  scene.add(new T.HemisphereLight(0xfffeff, 0x99aacf, 1.58), key, rim, floor)

  const actors = new Map<string, Actor>()
  let prevWidth = 0, prevHeight = 0
  function sync(next: Scene) {
    for (const [id, actor] of actors) {
      const node = next.nodes.find(n => n.id === id)
      if (node && signature(node) === actor.signature) continue
      dispose(actor.group)
      actors.delete(id)
    }
    for (const node of next.nodes) {
      const count = node.count ?? 1
      const actor = actors.get(node.id)
      if (actor) {
        actor.previousCount = actor.count
        actor.count = count
        actor.entering = false
        continue
      }
      const built = model(node)
      floor.add(built.group)
      actors.set(node.id, { ...built, signature: signature(node), count, previousCount: 0, entering: true })
    }
  }

  function draw(frame: Frame, ms: number, transition: number) {
    const { width, height, scale, sprites, view } = frame
    if (width !== prevWidth || height !== prevHeight) {
      gl.setSize(width, height, false)
      prevWidth = width
      prevHeight = height
    }
    camera.left = -width / 2
    camera.right = width / 2
    camera.top = height / 2
    camera.bottom = -height / 2
    camera.zoom = view.zoom
    camera.position.set((width / 2 - frame.origin.x) / view.zoom, (frame.origin.y - height / 2) / view.zoom, 6000)
    camera.updateProjectionMatrix()
    floor.rotation.set(view.pitch, -view.yaw, 0)
    for (const s of sprites) {
      const actor = actors.get(s.node.id)!
      const incoming = actor.entering ? 1 - T.MathUtils.smootherstep(ms, 0, 430) : 0
      const reveal = actor.entering && transition ? T.MathUtils.smoothstep(ms, transition * .58, transition) : 1
      actor.group.position.set(s.worldX, scale * (.45 * incoming + base), s.worldZ)
      actor.group.visible = reveal > 0
      actor.group.scale.setScalar(scale * (1 - incoming * .14) * reveal)
      if (actor.people) drawUsers(actor.people, actor.previousCount, actor.count, ms)
    }
    gl.render(scene, camera)
  }

  return {
    sync, draw,
    destroy() {
      canvas.removeEventListener('webglcontextlost', lost)
      for (const actor of actors.values()) dispose(actor.group)
      actors.clear()
      gl.dispose()
      canvas.remove()
    },
  }
}
