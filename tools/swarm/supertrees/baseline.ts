// Run from the base checkout with the directory produced by frames.ts.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import type { Route } from '../../play-route/route'
const dir = process.argv[2]
const [eye, rotation, fov, near, far] = JSON.parse(readFileSync(`${dir}/camera.json`, 'utf8'))
const { play } = await import(pathToFileURL(process.cwd() + '/tools/play-route/route.ts').href)
for (let trial = 0; trial < 2; trial++) {
  const route: Route = {
    start: { x: 830.8, z: 370.3, yaw: Math.atan2(23.4, -4.2), d: 0.6 },
    hz: 30,
    seconds: 8,
    controls: () => ({ forward: 1, boost: true }),
    enter({ view }) {
      const renderer = view.renderer,
        camera = view.camera.clone()
      Object.assign(camera, { fov, near, far })
      camera.position.fromArray(eye)
      camera.quaternion.fromArray(rotation)
      camera.updateProjectionMatrix()
      const present = renderer.render.bind(renderer)
      renderer.render = (scene) => present(scene, camera)
    },
    capture: ({ frame }) => frame <= 20,
    png: ({ frame }, data) => {
      if (frame === 1) writeFileSync(`${dir}/base.png`, data)
    },
  }
  const { loadMs, mapBytes, updateMs, rasterMs, captures, trace, pickups, stalls } = await play(route)
  console.log({
    loadMs,
    mapBytes,
    updateMs,
    rasterMs,
    first: captures[0],
    start: trace[0],
    end: trace.at(-1),
    count: pickups.length,
    stalls,
  })
}
