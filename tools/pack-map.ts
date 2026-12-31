import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { packSky } from './pack-sky'
import { packTurns } from './pack-turns'
import { packLife } from './pack-life'

// Never replace or mutate the downloadable gzip JSON under public/map.
// The worker gets the names at build time, without a manifest round trip.
export function packedMap(): Plugin {
  const payloads = new Map<string, Buffer>()
  return {
    name: 'packed-map',
    apply: 'build',
    config(config) {
      payloads.clear()
      const urls: Record<string, string> = {}
      const root = resolve(config.root ?? '.', 'public/map')
      for (const [name, encode] of Object.entries({ sky: packSky, turns: packTurns, life: packLife })) {
        const original = readFileSync(resolve(root, name + '.bin'))
        const source = encode(original)
        if (source.length >= original.length) throw new Error('Map pack larger than source for ' + name)
        const hash = createHash('sha256').update(source).digest('hex').slice(0, 16)
        const fileName = 'assets/' + name + '-' + hash + '.bin'
        payloads.set(fileName, source)
        urls[name] = '/' + fileName
      }
      return { define: { __MAP_PACKS__: JSON.stringify(urls) } }
    },
    buildStart() {
      for (const [fileName, source] of payloads) this.emitFile({ type: 'asset', fileName, source })
    },
  }
}
