// Runs against stock or the patched tree. It imports no feature code, so
// starts, inputs, cameras and capture frames are the same on both.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { play, type Entry } from '../../play-route/route'

const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
type Shot = { start: Entry; seconds: number; frames: number[]; size?: [number, number]; stop?: number }
const shots: Record<string, Shot> = {
  // Swim through the landing point with one held key.
  swim: { start: { x: -143.2, z: -175, yaw: -0.37, d: 2.85 }, seconds: 9, frames: [1, 60, 90, 105, 120, 135, 150, 165, 180, 195, 210, 240] },
  small: { start: { x: -147, z: -188, yaw: -0.37, d: 0.6 }, seconds: 12, frames: [30, 120, 150, 180, 210, 240, 300] },
  phone: { start: { x: -143.2, z: -175, yaw: -0.37, d: 2.85 }, seconds: 3, frames: [60], size: [390, 844] },
  // Big enough at the start. The statue is picked up by rolling into it.
  collect: { start: { x: -90, z: -170, yaw: -1.45, d: 34.6 }, seconds: 7, frames: [1, 45, 60, 70, 75, 80, 90, 105, 150] },
}
for (const [name, shot] of Object.entries(shots)) {
  let collected: number | undefined
  const run = await play({
    start: shot.start,
    hz: 30,
    seconds: shot.seconds,
    size: shot.size,
    controls: () => ({ forward: 1 }),
    capture: ({ frame, game }) => {
      if (game.taken.has('LMerlion')) collected ??= frame
      return !!out && (shot.frames.includes(frame) || frame === collected)
    },
    png: ({ frame }, image) => writeFileSync(join(out, `${name}-${String(frame).padStart(3, '0')}.png`), image),
  })
  console.log(JSON.stringify({ name, collected, updateMs: run.updateMs, viewMs: run.viewMs, rasterMs: run.rasterMs, scene: run.trace.at(-1)!.scene, end: run.trace.at(-1)!.x + ',' + run.trace.at(-1)!.z }))
}
