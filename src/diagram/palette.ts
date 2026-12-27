import type { Signal, Tone, Unit } from '../schema'

export const tones: Record<Tone, string> = {
  green: '#62e6ab', blue: '#78b5ff', orange: '#ffb169', purple: '#b299ff',
  teal: '#58dccf', red: '#ff7179', slate: '#8f9eb5',
}

export const signals: Record<Signal, string> = {
  request: 'var(--wire-request)', response: 'var(--wire-response)', write: 'var(--wire-write)',
  heartbeat: 'var(--wire-heartbeat)', error: 'var(--wire-error)', idle: 'var(--wire-idle)',
}

export function accent(node: Unit) {
  if (node.status === 'down') return 'var(--tone-red)'
  if (node.status === 'busy') return 'var(--tone-orange)'
  if (node.status === 'repair') return 'var(--tone-blue)'
  if (node.status === 'muted') return 'var(--tone-slate)'
  return 'var(--tone-' + (node.tone ?? 'blue') + ')'
}
