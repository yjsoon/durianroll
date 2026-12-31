// Film the ordinary game, then enlarge the birds from the same pixels.
// It imports nothing from src/swarm/birdwatch, so the same command films the
// unpatched game: node --import tsx tools/swarm/birdwatch/evidence.ts <dir>
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as T from 'three'
import { floorAt } from '../../../src/actors'
import { heading, world } from '../../../src/market'
import { mynah, pigeon } from '../../../src/neighbours'
import { play, type Frame, type Route } from '../../play-route/route'

const dir = process.argv[2]
if (!dir) throw new Error('Pass an output directory')
mkdirSync(dir, { recursive: true })
const point = new T.Vector3()
const bird = (k: number) => k === mynah || k === pigeon

function sightings({ game, view }: Frame) {
  const seen: { x: number; y: number; px: number; k: number }[] = []
  const add = (k: number, at: T.Vector3, span: number) => {
    const depth = at.distanceTo(view.camera.position)
    at.project(view.camera)
    const px = (span * 720) / (2 * Math.tan((view.camera.fov * Math.PI) / 360) * depth)
    if (at.z < 1 && Math.abs(at.x) < 0.97 && Math.abs(at.y) < 0.95 && px > 9)
      seen.push({ x: (at.x + 1) * 640, y: (1 - at.y) * 360, px, k })
  }
  for (const t of game.actors)
    if (bird(t.k) && !game.taken.has(t.id)) add(t.k, point.set(t.x, floorAt(t) + (t.lift ?? 0) + t.s * 0.35, t.z), t.s)
  for (const p of view.stickers)
    if (p.userData.rider && bird(p.userData.rider.k)) add(p.userData.rider.k, p.getWorldPosition(point), p.userData.item.s)
  return seen.sort((a, b) => b.px - a.px).slice(0, 4)
}

async function film(name: string, route: Omit<Route, 'png' | 'size' | 'capture'>, frames: number[]) {
  const shots: { frame: number; png: Buffer; seen: ReturnType<typeof sightings> }[] = []
  await play({
    ...route, size: [1280, 720],
    capture: ({ frame }) => frames.includes(frame),
    png: (f, png) => shots.push({ frame: f.frame, png, seen: sightings(f) }),
  })
  for (const { frame, png, seen } of shots) {
    const image = await loadImage(png), c = createCanvas(1280, 960), ctx = c.getContext('2d')
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(image, 0, 0, 1280, 720)
    // Lite draws fewer pixels than the viewport. Enlarge those it really drew.
    const n = image.width / 1280
    for (const [i, b] of seen.entries()) {
      const r = Math.max(14, b.px * 0.85)
      ctx.drawImage(image, (b.x - r * 4 / 3) * n, (b.y - r) * n, r * n * 8 / 3, r * n * 2, i * 320, 720, 318, 240)
      ctx.strokeStyle = '#e8443a'
      ctx.lineWidth = 2
      ctx.strokeRect(b.x - r * 4 / 3, b.y - r, r * 8 / 3, r * 2)
    }
    writeFileSync(join(dir, `${name}-${String(frame).padStart(3, '0')}.png`), c.toBuffer('image/png'))
    console.log(name, frame, seen.map((b) => `${b.k === mynah ? 'myna' : 'pigeon'} ${b.px.toFixed(0)} px`).join(', '))
  }
}

// A 72 cm durian waits for the market pair to flush, land and forage.
await film('market', {
  start: { ...world(26.6, 7.65), yaw: heading, d: 0.72, pitch: 0.16 }, hz: 20, seconds: 5,
  controls: ({ time }) => (time < 1.2 || time > 2.2 ? {} : { forward: 1 }),
}, [16, 22, 34, 46, 60, 80])
// The ordinary Birdwatching walk, holding forward.
await film('walk', { start: 'birds', hz: 30, seconds: 10, controls: () => ({ forward: 1 }) }, [150, 225, 255, 285])
