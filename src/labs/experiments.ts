import type { Scenario } from '../schema.ts'
import { backup } from './backup.ts'
import { cache } from './cache.ts'
import { empty } from './empty.ts'
import { scan } from './scan.ts'
import { load } from './load.ts'
import { recovery } from './recovery.ts'
import { offline, routing } from './routing.ts'

export const experiments: Scenario[] = [offline, empty, scan, recovery, backup, routing, cache, load]
