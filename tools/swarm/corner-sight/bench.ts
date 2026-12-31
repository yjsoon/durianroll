// node --import tsx tools/swarm/corner-sight/bench.ts
// What the camera arm costs per frame. The first part runs on any
// checkout (it times whatever View.boom is). The second part needs the
// patch and loads the solver's worst case: a full set of triangles, all of
// them within reach, on a fruit that turns and rolls on every frame.
import * as T from 'three'
import { corners } from './corners'
import { drive, spread } from './drive'
import { phone } from './budget'

const all: number[] = []
for (const name of ['eng-watt', 'chinatown', 'little-india', 'kampong-glam']) {
  const lane = corners.find((c) => c.name === name)!
  for (const reverse of [false, true]) {
    let boom: { stats?: { rays: number; calls: number; triangles: number; gathers: number } } = {}
    const { arm, run } = await drive(lane, { reverse, prepare: ({ view }) => (boom = (view as unknown as { boom: typeof boom }).boom) })
    all.push(...arm)
    const s = boom.stats
    console.log(
      (name + (reverse ? ' back' : '')).padEnd(20),
      'arm ms',
      JSON.stringify(spread(arm)),
      'whole view ms p50/p95',
      run.viewMs.p50,
      run.viewMs.p95,
      s ? `rays/frame ${(s.rays / s.calls).toFixed(1)} triangles ${s.triangles} gathers ${s.gathers}` : '(street boom)',
    )
  }
}
const lanes = spread(all)
console.log('eight drives', JSON.stringify(lanes))

const { CornerSight } = await import('../../../src/swarm/corner-sight').catch(() => ({ CornerSight: undefined }))
if (CornerSight) {
  const { Boom } = await import('../../../src/boom')
  const { Game } = await import('../../../src/game')
  // 342 pillars, ten triangles each above the paving, in a spiral the
  // lens cannot leave: 3,420 triangles offered, the cap keeps 2,048.
  const models = new Map<number, T.Object3D>()
  const material = new T.MeshLambertMaterial()
  for (let i = 0; i < 342; i++) {
    const a = (i / 342) * Math.PI * 2 * 3,
      r = 1.2 + (i / 342) * 1.6
    const group = new T.Group()
    group.position.set(Math.cos(a) * r, 0, Math.sin(a) * r)
    const m = new T.Mesh(new T.BoxGeometry(0.12, 2.4, 0.12), material)
    m.position.y = 1.5
    group.add(m)
    group.updateMatrixWorld(true)
    models.set(i, group)
  }
  const g = new Game()
  Object.assign(g, { x: 0, z: 0, d: 0.6, onDeck: false })
  const sight = new CornerSight(new Boom(), new Boom())
  const times: number[] = []
  for (let i = 0; i < 3000; i++) {
    g.yaw = Math.sin(i * 0.05) * 2
    g.vx = Math.cos(i * 0.03) * 1.6
    g.vz = Math.sin(i * 0.03) * 1.6
    g.x = Math.sin(i * 0.011) * 0.5
    g.z = Math.cos(i * 0.013) * 0.5
    const before = performance.now()
    sight.measure(g, 0.6, 2.29, 0.079, 0, 1 / 60, 0, models)
    if (i >= 300) times.push(performance.now() - before)
  }
  const worst = spread(times)
  console.log(
    'worst case',
    JSON.stringify(worst),
    `rays/frame ${(sight.stats.rays / sight.stats.calls).toFixed(1)} triangles ${sight.stats.triangles} gathers ${sight.stats.gathers}`,
  )
  console.log(
    `budget on this host: whole arm p95 ${phone.armMsOnThisHost} ms. Lanes ${lanes.p95 <= phone.armMsOnThisHost ? 'within' : 'OVER'}, worst case ${worst.p95 <= phone.armMsOnThisHost ? 'within' : 'OVER'}.`,
  )
}
process.exit(0)
