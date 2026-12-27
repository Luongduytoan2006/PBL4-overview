import type { Scenario } from './schema.ts'
import { hops } from './question.ts'

export type Section = 'toan-canh' | 'tinh-huong'
export type Catalog = Record<Section, Scenario[]>
export type Location = { section: Section; id: string; step: number; hop?: number }

export function parseRoute(hash: string, catalog: Catalog): Location {
  const [path, query] = hash.replace(/^#\/?/, '').split('?')
  const [section, id, index] = path.split('/')
  const key = section === 'tinh-huong' ? section : 'toan-canh'
  const scenario = catalog[key].find(item => item.id === id)
  if (!scenario) return { section: 'toan-canh', id: 'overview', step: 0 }
  const n = Number(index)
  const hop = Number(new URLSearchParams(query).get('chang'))
  return {
    section: key,
    id: scenario.id,
    step: Number.isSafeInteger(n) && n > 0 ? Math.min(n, scenario.steps.length) - 1 : 0,
    ...(key === 'toan-canh' && Number.isInteger(hop) && hop > 0 && hop <= hops.length ? { hop } : {}),
  }
}

export function href(section: Section, id: string, step = 0, hop?: number) {
  return `#/${section}/${id}/${step + 1}` + (section === 'toan-canh' && hop ? '?chang=' + hop : '')
}

export const mapHref = (hop?: number, area = 0) => href('toan-canh', 'overview', area, hop)
