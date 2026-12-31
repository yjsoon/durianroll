// Compare the moving crowds and fleet with and without the actor frustum.
// Fixtures use the ordinary game camera and a full stick sweep at 30 Hz.
import assert from 'node:assert/strict'
import { play } from '../../play-route/route'

const baseline = process.argv.includes('--baseline')
for (const [tag, x, z, yaw, d, pitch] of [
  ['Paragon', -2315.59, -2033.43, -1.09, 1.35, 0.09],
  ['Shenton', -703.2, 718.4, -0.94, 1.3, -0.1],
  ['Blk 18', -2641.94, -92.5, 1.30191, 1.15, 0.05],
] as const) {
  for (const [width, height] of [[800, 450], [390, 844]]) {
    const expected = new Map<number, Buffer>()
    let uncropped = Infinity
    for (const clip of baseline ? [false] : [false, true]) {
      let meshes = 0,
        triangles = 0,
        n = 0
      const cpu: number[] = []
      const result = await play({
        start: { x, z, d, yaw, pitch },
        hz: 30,
        seconds: 5,
        size: [width, height],
        controls: ({ time }) => ({ turn: time < 0.5 ? 0 : 0.68 }),
        enter: ({ map, game }) => {
          if (tag === 'Blk 18') game.streetTime = 42.85
          const actors = map.actors
          const update = actors.update.bind(actors)
          actors.update = (...args) => {
            // The fourth argument enables the frustum in the normal view.
            const start = performance.now()
            if (clip) update(...args)
            else update(args[0], args[1], args[2])
            if (n++ < 30) return
            cpu.push(performance.now() - start)
            for (const mesh of actors.active) {
              if (!mesh.visible) continue
              meshes++
              triangles += mesh.count * (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3
            }
          }
        },
        capture: ({ frame }) => [14, 35, 55, 85, 115, 144].includes(frame),
        png: ({ frame }, data) => {
          if (!clip) expected.set(frame, data)
          else assert(expected.get(frame)!.equals(data), `${tag} ${width} changed at frame ${frame}`)
        },
      })
      assert.equal(result.captures.length, 6)
      if (clip) assert(triangles < uncropped, `${tag} ${width} no culling benefit`)
      else uncropped = triangles
      cpu.sort((a, b) => a - b)
      console.log(tag, width, clip ? 'culled' : 'all', {
        frames: cpu.length,
        meshes: +(meshes / cpu.length).toFixed(1),
        triangles: Math.round(triangles / cpu.length),
        mapBytes: result.mapBytes,
        actorMs: [0.5, 0.95].map((p) => +cpu[Math.floor(cpu.length * p)].toFixed(4)),
      })
    }
  }
}
