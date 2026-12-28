import type { Scenario, Step } from '../schema.ts'
import { repairGuide } from './repairGuide.ts'
import { queryGuide } from './queryGuide.ts'

export type Guide = {
  problem: string
  stages: [name: string, detail: string][]
  recap: string
}

export function describeCase(scenario: Scenario, index: number, step: Step): Guide {
  return scenario.lab === 'backup' || scenario.lab === 'recovery' || scenario.lab === 'scan'
    ? repairGuide(scenario, index, step)
    : queryGuide(scenario, index, step)
}
