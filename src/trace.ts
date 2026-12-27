import type { Scene } from './schema.ts'

export function phases(scene: Scene) {
  return [...new Set(scene.edges.filter(e => e.kind !== 'idle').map(e => e.at))].sort((a,b) => a-b)
}

export function tracePhase(scene: Scene, at: number) {
  const selected = scene.edges.filter(e => e.at === at && e.kind !== 'idle')
  const labels = (field: 'from' | 'to') => {
    const ids = new Set(selected.map(e => e[field]))
    return scene.nodes.filter(n => ids.has(n.id)).map(n => n.label).join(', ')
  }
  const allEdges = scene.edges.map(edge => edge.at === at ? { ...edge, at: 0 } :
    { ...edge, label: undefined, kind: 'idle' as const, at: 0 })
  return {
    from: labels('from'), to: labels('to'), parallel: selected.length,
    scene: { ...scene, edges: allEdges },
  }
}
