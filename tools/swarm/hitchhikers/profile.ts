// This file also runs against the unpatched base (copy it to the same path).
import * as T from 'three'
import { play } from '../../play-route/route'
import { Game } from '../../../src/game'
import { firstRider, corgi, mynah, macaque } from '../../../src/neighbours'
import { joinRide, animateRiders } from '../../../src/riders'

for (const pass of ['cold', 'warm']) {
  let rgbaBytes = 0
  const r = await play({
    start: 'orchard', hz: 30, seconds: 6, size: [640, 360],
    controls: () => ({ forward: 1 }),
    capture: ({ frame }) => frame === 120,
    done: ({ frame, view }) => {
      if (frame === 120) {
        const maps = new Set<T.Texture>()
        view.scene.traverseVisible(o => {
          if (o instanceof T.Mesh && o.material.map) maps.add(o.material.map)
        })
        for (const map of maps) rgbaBytes += map.image.width * map.image.height * 4
      }
      return false
    },
  })
  const { loadMs, updateMs, viewMs, mapBytes, captures, trace } = r
  console.log(pass, { loadMs, updateMs, viewMs, mapBytes, rgbaBytes, captures, scene: trace.at(-1)!.scene })
}

const g = new Game(), shell = new T.Group()
const kinds = [firstRider, 9, corgi, mynah, macaque]
const material = new T.MeshBasicMaterial(), placeholder = new T.BufferGeometry()
for (const n of [1, 50]) {
  const poses = new Set<T.BufferGeometry>(), samples: number[] = []
  const group = Array.from({ length: n }, (_, i) => {
    const p = new T.Group()
    p.add(new T.Mesh(placeholder, material))
    p.rotation.z = i * 2.4
    joinRide(p, 'test/' + i, kinds[i % kinds.length])
    shell.add(p)
    return p
  })
  g.traction.speed = 1.3
  for (let i = 0; i < 4200; i++) {
    shell.rotation.x = -i * 0.043
    g.elapsed = g.streetTime = i / 60
    const start = performance.now()
    animateRiders(group, g.elapsed, g)
    if (i >= 1200) samples.push((performance.now() - start) * 1000)
    for (const p of group) poses.add((p.children[0] as T.Mesh).geometry)
  }
  samples.sort((a, b) => a - b)
  shell.clear()
  console.log({ riders: n, samples: samples.length, p50us: samples[1499], p95us: samples[2849],
    poses: poses.size, remainingChildren: shell.children.length })
}

// Optional full route lifetime probe. Don't retain a game, view or actor
// just to check it. Weak targets survive through the current JS job.
if (global.gc) {
  const refs: WeakRef<object>[] = []
  for (let i = 1; i <= 20; i++) {
    const r = await play({
      start: 'orchard', hz: 20, seconds: 4,
      controls: () => ({ forward: 1 }),
      done: ({ frame, game, view }) => {
        if (frame !== 80) return false
        refs.push(new WeakRef(game), new WeakRef(view))
        for (const p of view.stickers) if (p.userData.rider) refs.push(new WeakRef(p))
        return false
      },
    })
    await new Promise(resolve => setImmediate(resolve))
    global.gc()
    console.log({ cycle: i, tracked: refs.length, alive: refs.filter(ref => ref.deref()).length,
      heapMB: Math.round(process.memoryUsage().heapUsed / 1e6), scene: r.trace.at(-1)!.scene })
  }
}
