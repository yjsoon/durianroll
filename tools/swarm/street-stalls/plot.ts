// Top-down picture of one pocket: building footprints from the map tiles and
// the paths recorded by pocket.ts on the base and with the patch.
//
//   node --import tsx tools/swarm/street-stalls/plot.ts <pocket> <base dir> <patched dir> <out.png>
import { createCanvas } from '@napi-rs/canvas'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { join } from 'node:path'
import type { Chunk } from '../../../src/game'

const [name, baseDir, headDir, out] = process.argv.slice(2)
type Run = { path: [number, number, number][]; stop: { x: number; z: number; d: number } }
const base: Run = JSON.parse(readFileSync(join(baseDir, name + '.json'), 'utf8'))
const head: Run = JSON.parse(readFileSync(join(headDir, name + '.json'), 'utf8'))
const lock = base.path.at(-1)!
const size = 720,
  span = 300,
  scale = size / span
const cx = lock[0],
  cz = lock[1]
const px = (x: number) => (x - cx) * scale + size / 2,
  pz = (z: number) => (z - cz) * scale + size / 2
const canvas = createCanvas(size, size)
const c = canvas.getContext('2d')
c.fillStyle = '#f1ecdd'
c.fillRect(0, 0, size, size)
const keys = new Set<string>()
for (const dx of [-span, span])
  for (const dz of [-span, span]) keys.add(Math.floor((cx + dx) / 2048) + '_' + Math.floor((cz + dz) / 2048))
for (const key of keys) {
  const chunk: Chunk = JSON.parse(gunzipSync(readFileSync('public/map/' + key + '.bin')).toString())
  for (const [width, , line] of chunk.r) {
    c.strokeStyle = '#ffffff'
    c.lineWidth = width * scale
    c.lineCap = 'round'
    c.beginPath()
    for (let i = 0; i < line.length; i += 2) c.lineTo(px(line[i]), pz(line[i + 1]))
    c.stroke()
  }
  for (const [height, , label, ring] of chunk.b as unknown as [number, string, string, number[]][]) {
    // At the lock a wall is climbable up to 0.81 of the diameter.
    const tall = height > lock[2] * 0.81
    c.fillStyle = tall ? '#244352' : '#c9bfa4'
    c.beginPath()
    let mx = 0,
      mz = 0
    for (let i = 0; i < ring.length; i += 2) {
      c.lineTo(px(ring[i]), pz(ring[i + 1]))
      mx += ring[i]
      mz += ring[i + 1]
    }
    c.closePath()
    c.fill()
    if (tall && label) {
      c.fillStyle = '#ffffff'
      c.font = '11px sans-serif'
      c.textAlign = 'center'
      c.fillText(
        label.replace(' at Tiong Bahru', '') + ' · ' + height + ' m',
        px(mx / (ring.length / 2)),
        pz(mz / (ring.length / 2)) + 4,
      )
    }
  }
}
function trail(run: Run, colour: string) {
  c.strokeStyle = colour
  c.lineWidth = 3
  c.beginPath()
  for (const [x, z] of run.path) c.lineTo(px(x), pz(z))
  c.stroke()
}
function body(p: [number, number, number], colour: string, fill?: string) {
  c.beginPath()
  c.arc(px(p[0]), pz(p[1]), p[2] * 0.49 * scale, 0, 2 * Math.PI)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  c.strokeStyle = colour
  c.lineWidth = 2
  c.stroke()
}
body(base.path[0], '#7a7466')
trail(head, '#1f8a4c')
trail(base, '#d8402b')
body(lock, '#d8402b', 'rgba(216, 64, 43, 0.28)')
for (let i = 0; i < head.path.length; i += 40) body(head.path[i], 'rgba(31, 138, 76, 0.55)')
c.fillStyle = '#1b1b1b'
c.font = 'bold 15px sans-serif'
c.textAlign = 'left'
c.fillText(name + ' · north up · ' + span + ' m across', 12, 22)
c.font = '13px sans-serif'
c.fillStyle = '#d8402b'
c.fillText('Base: pinned at ' + lock[2].toFixed(1) + ' m, no input moves it', 12, 42)
c.fillStyle = '#1f8a4c'
c.fillText('Patched: wades out and rolls on (circle every 4 s)', 12, 60)
c.fillStyle = '#244352'
c.fillText('Dark: too tall to climb at this size', 12, 78)
writeFileSync(out, canvas.toBuffer('image/png'))
