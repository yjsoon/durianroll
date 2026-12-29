import * as T from 'three'
import { Game } from './src/game.ts'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const read = (key: string) => JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
class DiskWorker {
  onmessage: any
  postMessage(name: string) {
    this.onmessage({ data: { name, data: read(name) } })
  }
}
Object.assign(globalThis, {
  Worker: DiskWorker,
  document: { createElement: () => ({ getContext: () => ({ fillRect() {}, fillText() {} }) }) },
})
const { IslandMap } = await import('./src/map.ts')
const game = new Game(),
  scene = new T.Scene()
const start = performance.now()
const map = new IslandMap(scene, game, read('overview'), read('sky').sky)
await map.init()
console.log('Booted scene', Math.round(performance.now() - start), 'ms')
function stats() {
  let count = 0,
    faces = 0
  const types = new Map<string, number>()
  scene.updateMatrixWorld()
  scene.traverseVisible((o: any) => {
    if (!o.geometry) return
    count++
    const a = o.geometry.attributes.position
    if (!a.count) return
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
    assert(Number.isFinite(o.geometry.boundingSphere.radius))
    const k = ((o.count ?? 1) * (o.geometry.index?.count ?? a.count)) / 3
    faces += k
    if (o.isInstancedMesh)
      types.set('prop' + [...map.props.entries()].find(([, mesh]) => mesh === o)?.[0], k)
  })
  console.log(
    'Diameter',
    game.d,
    'draws',
    count,
    'tris',
    Math.round(faces),
    'largest',
    Array.from(types.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4),
  )
}
stats()
for (const d of [1, 4, 8, 22, 45, 128, 310, 700, 1500, 2000]) {
  game.d = d
  if (d >= 2000) game.sea = true
  const a = performance.now()
  map.update(d * 10)
  console.log('Refresh', Math.round(performance.now() - a), 'ms')
  stats()
}
