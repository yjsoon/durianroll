// Film the reviewed Bishan street through the game's own view, before and
// after the patch, and enlarge a far dog and bird on the same frames.
// node --import tsx tools/swarm/range-pets/evidence.ts <folder>
import { createCanvas, loadImage, type Image } from '@napi-rs/canvas'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import * as T from 'three'
import type { Frame } from '../../play-route/route'
import { source } from './source'

const out = resolve(process.argv[2] ?? '.amp/in/orb-backup/range-pets')
mkdirSync(out, { recursive: true })
const size: [number, number] = [1920, 1080]
const frames = [30, 34, 38, 42, 46, 50]
const yaw = +(process.argv[3] ?? 1.57)
type Shot = { image: Image; at: Map<string, [number, number, number, number]> }
async function film(patched: boolean) {
  const { dir, load } = source(patched)
  // The software renderer stops at 440,000 pixels, too few to judge a pet at
  // 20 m. Raise that in the disposable copy only.
  const lite = join(dir, 'src/lite.ts'), code = readFileSync(lite, 'utf8')
  if (!code.includes('440000')) throw new Error('The raster cap has moved')
  writeFileSync(lite, code.replace('440000', '2100000'))
  const { play } = (await load('tools/play-route/route.ts')) as typeof import('../../play-route/route')
  const shots: Promise<Shot>[] = []
  await play({
    start: { x: -891.27, z: -8534.58, d: 1.6, yaw, pitch: 0 },
    hz: 30,
    seconds: 2,
    size,
    controls: () => ({}),
    enter: ({ game }) => void (game.streetTime = 4.8),
    capture: ({ frame }) => frames.includes(frame),
    png: ({ game, view }: Frame, data) => {
      const at: Shot['at'] = new Map(), v = new T.Vector3()
      for (const it of game.actors) {
        const r = Math.hypot(it.x - game.x, it.z - game.z)
        if (it.k < 104 || it.k > 113 || r < 12 || r > 43) continue
        v.set(it.x, it.s * 0.4, it.z).project(view.camera)
        if (Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.9 && v.z < 1) at.set(it.id, [((v.x + 1) * size[0]) / 2, ((1 - v.y) * size[1]) / 2, r, it.k])
      }
      shots.push(loadImage(data).then((image) => ({ image, at })))
      writeFileSync(join(out, `${patched ? 'after' : 'before'}-${shots.length}.png`), data)
    },
  })
  return Promise.all(shots)
}
const [before, after] = [await film(false), await film(true)]
const ids = [...before[0].at.keys()].filter((id) => before.every((s) => s.at.has(id))).sort((a, b) => before[0].at.get(a)![2] - before[0].at.get(b)![2])
console.log(ids.map((id) => [id, ...before[0].at.get(id)!.map(Math.round)].join(' ')).join('\n'))
const picks = (process.argv[4]?.split(',').map(Number) ?? [0, 6, 5, 8]).map((i) => ids[i]).filter(Boolean)
const cell = 190, crop = 64, label = 74
const sheet = createCanvas(label + cell * frames.length, cell * picks.length * 2), c = sheet.getContext('2d')
c.fillStyle = '#233c50'
c.fillRect(0, 0, sheet.width, sheet.height)
c.imageSmoothingEnabled = false
c.font = 'bold 17px sans-serif'
picks.forEach((id, row) =>
  [before, after].forEach((shots, k) => {
    const y = (row * 2 + k) * cell
    c.fillStyle = '#fff2d6'
    c.fillText(k ? 'After' : 'Before', 8, y + 90)
    c.fillText(Math.round(shots[0].at.get(id)![2]) + ' m', 8, y + 114)
    shots.forEach(({ image, at }, i) => {
      const [u, v] = at.get(id)!
      c.drawImage(image, Math.round(u) - crop / 2, Math.round(v) - crop / 2, crop, crop, label + i * cell, y, cell - 3, cell - 3)
    })
  }),
)
writeFileSync(join(out, 'strip.png'), await sheet.encode('png'))
writeFileSync(join(out, 'strip.webp'), await sheet.encode('webp', 88))
