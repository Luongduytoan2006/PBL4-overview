import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

test('the public presentation has no operations pages, API client or local service URLs', () => {
  for (const folder of ['src', 'public']) {
    for (const file of readdirSync(folder, { recursive: true, withFileTypes: true })) {
      if (!file.isFile()) continue
      const path = join(file.parentPath, file.name)
      assert.doesNotMatch(path, /(?:^|[\\/])ops[\\/]|LiveMap|\.env/i)
      if (!/\.(tsx?|css|html|svg)$/.test(path)) continue
      const source = readFileSync(path, 'utf8')
      assert.doesNotMatch(source, /\/ops\/|\/api\/v1\/|\?live=1|\bfetch\(|new (WebSocket|EventSource)\(|https?:\/\/(?:localhost|127\.0\.0\.1)/, path)
    }
  }
})
