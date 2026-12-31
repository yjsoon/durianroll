import { mkdirSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { play } from '../../play-route/route'

const dir = process.argv[2]
if (dir) mkdirSync(dir, { recursive: true })
for (const [name, x, z, yaw] of [
  ['paragon', -2315.59, -2033.43, -1.09],
  ['estate', -2709, -24, 0.91],
  ['trail', -2163.7, -6714.75, -0.88],
] as const) {
  await play({
    start: { x, z, yaw, d: 1.35, pitch: 0.09 }, size: [800, 450], hz: 30, seconds: 1.1,
    controls: ({ frame, game, map, view }) => {
      if (frame !== 30) return {}
      const camera = view.camera, visible: T.Vector3[] = []
      for (const [key, mesh] of map.actors.groups) {
        if (!/^(farP|p|lunch)\d/.test(key) || !mesh.visible) continue
        for (let i = 0; i < mesh.count; i++) {
          const m = new T.Matrix4()
          mesh.getMatrixAt(i, m)
          const point = new T.Vector3(0, 0.5, 0).applyMatrix4(m)
          const q = point.clone().project(camera)
          if (Math.max(Math.abs(q.x), Math.abs(q.y), Math.abs(q.z)) < 1 &&
              Math.hypot(point.x - game.x, point.z - game.z) < 33) visible.push(point)
        }
      }
      // Connected clusters within conversation distance, before depth occlusion.
      const remaining = new Set(visible)
      let groups = 0
      for (const p of remaining) {
        const group = [p]
        remaining.delete(p)
        for (const q of group) for (const r of remaining) if (q.distanceTo(r) < 1.6) {
          remaining.delete(r)
          group.push(r)
        }
        if (group.length >= 2) groups++
      }
      console.log(name, visible.length, 'walkers', groups, 'groups',
        Math.hypot(camera.position.x - game.x, camera.position.z - game.z).toFixed(3), 'm camera setback')
      return {}
    },
    capture: ({ frame }) => !!dir && frame === 30,
    png: (_, data) => writeFileSync(`${dir}/${name}.png`, data),
  })
}
