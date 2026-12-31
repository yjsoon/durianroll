/** Paired cost of the fittings: same process, same roll, alternating order. */
import { play } from '../../play-route/route'
import { rowVisit } from '../../../src/row-visits'
import { ShopLife } from '../../../src/swarm/shop-life'

const rows: { on: boolean; run: Awaited<ReturnType<typeof play>>; build: number; hook: number[] }[] = []
for (const [i, on] of [true, false, true, false, false, true, true, false].entries()) {
  let build = 0
  const hook: number[] = []
  const run = await play({
    start: rowVisit('Yong Siak Street')!,
    hz: 30,
    seconds: 10,
    size: [360, 640],
    controls: ({ time }) => (time < 0.4 ? {} : { forward: 1 }),
    enter({ map }) {
      const life = (map as unknown as { shopLife: ShopLife }).shopLife
      if (!on) return void (life.update = () => {})
      const update = life.update.bind(life)
      life.update = (...args) => {
        const n = life.built.size,
          t = performance.now()
        update(...args)
        const ms = performance.now() - t
        if (life.built.size > n) build = ms
        else hook.push(ms)
      }
    },
    capture: ({ frame }) => frame % 15 === 0,
  })
  if (i > 1) rows.push({ on, run, build, hook }) // the first pair warms caches
}
const mean = (a: number[]) => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(3)
for (const on of [false, true]) {
  const set = rows.filter((r) => r.on === on)
  const last = set[0].run
  const at = (a: number[], f: number) => a.sort((x, y) => x - y)[Math.ceil(a.length * f) - 1].toFixed(3)
  console.log(
    JSON.stringify({
      fittings: on,
      runs: set.length,
      load: mean(set.map((r) => r.run.loadMs)),
      update: [mean(set.map((r) => r.run.updateMs.p50!)), mean(set.map((r) => r.run.updateMs.p95!))],
      view: [mean(set.map((r) => r.run.viewMs.p50!)), mean(set.map((r) => r.run.viewMs.p95!))],
      raster: [mean(set.map((r) => r.run.rasterMs.p50!)), mean(set.map((r) => r.run.rasterMs.p95!))],
      calls: mean(last.captures.map((c) => c.calls)),
      triangles: mean(last.captures.map((c) => c.triangles)),
      mapBytes: last.mapBytes,
      ...(on && {
        build: set.map((r) => +r.build.toFixed(2)),
        hook: [0.5, 0.95].map((f) =>
          at(
            set.flatMap((r) => r.hook),
            f,
          ),
        ),
      }),
    }),
  )
}
