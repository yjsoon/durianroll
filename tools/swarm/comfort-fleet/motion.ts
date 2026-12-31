// Digest of every road vehicle's pose around both ranks and Tiong Bahru.
// Run here and on the starting commit. The two outputs must be identical.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { roadVehicle } from '../../../src/fleet'
import { Game } from '../../../src/game'
import { Traffic } from '../../../src/traffic'

const read = (name: string) => JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
for (const [name, x, z] of [
  ['Shenton Way', -688, 704],
  ['Orchard Road', -1786, -1781],
  ['Tiong Bahru', -2640, 60],
] as const) {
  const g = new Game(),
    sum = createHash('sha256')
  g.traffic = new Traffic(read('life'), read('turns'))
  g.onDeck = false
  Object.assign(g, { x, z })
  g.refresh([])
  let poses = 0
  for (let i = 0; i < 1800; i++) {
    g.streetTime += 1 / 30
    g.moveActors(1 / 30)
    if (i % 60 === 0) g.refresh([])
    for (const t of g.actors) {
      if (!roadVehicle(t.k)) continue
      sum.update([t.id, t.k, t.cabTrim, t.s, t.height, t.x, t.z, t.yaw, t.motion!.fade].join())
      poses++
    }
  }
  console.log(name, poses, 'poses', sum.digest('hex').slice(0, 24))
}
