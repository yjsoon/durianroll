// Record the lens, fruit and tables of chosen frames for webgl.html, with
// the meter's reading of each before and after.
//   node --import tsx tools/swarm/close-focus/pose.ts > tools/swarm/close-focus/poses.json
import { measure } from './measure'
import { build } from './wire'

const wanted: [string, number][] = [
  ['orbit', 4.3],
  ['orbit', 7.4],
  ['wander139', 8.3],
]
const out: unknown[] = []
// Loaded with the scene: the module needs a canvas at import time.
let floorAt: typeof import('../../../src/actors').floorAt
for (const name of new Set(wanted.map(([play]) => play))) {
  const times = wanted.filter(([play]) => play === name).map(([, t]) => t)
  const seconds = Math.max(...times) + 0.1
  const hit = (t: number) => times.find((at) => Math.abs(at - t) < 1 / 60)
  const fixed = new Map<number, number>()
  await measure(name, [320, 180], seconds, {
    wire: build(true),
    each: (s) => {
      const at = hit(s.time)
      if (at !== undefined) fixed.set(at, s.hiddenTotal)
    },
  })
  const actors = await import('../../../src/actors')
  await measure(name, [320, 180], seconds, {
    wire: build(false),
    each: (s, { view, game }) => {
      const at = hit(s.time)
      if (at === undefined) return
      floorAt ??= actors.floorAt
      const cam = view.camera
      out.push({
        play: name,
        time: at,
        camera: { matrix: cam.matrixWorld.toArray(), fov: cam.fov, near: cam.near },
        fruit: view.shell.position.toArray(),
        turn: view.shell.quaternion.toArray(),
        d: view.d,
        // Every pickup still standing in the hall: kind, place, turn, size.
        items: game.items
          .filter(
            (i) =>
              i.indoor &&
              !i.motion &&
              !game.taken.has(i.id) &&
              !(i.table && game.taken.has(i.table)) &&
              Math.hypot(i.x - game.x, i.z - game.z) < 25,
          )
          .map((i) => [i.k, i.x, floorAt(i) + (i.lift || 0), i.z, i.yaw, i.s].map((n) => +n.toFixed(3))),
        meter: { base: +s.hiddenTotal.toFixed(4), fix: +fixed.get(at)!.toFixed(4) },
      })
    },
  })
}
console.log("[\n" + out.map((p) => JSON.stringify(p)).join(",\n") + "\n]")
