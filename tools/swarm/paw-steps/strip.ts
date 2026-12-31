// node --import tsx tools/swarm/paw-steps/strip.ts <file.webp>
// Side views of one leg cycle over a ruler fixed to the ground (ticks every
// 10 cm), before and after. A line marks where each near-side paw landed, red
// fore and blue rear, and a dot where that paw is now. No browser.
import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { breeds, measure, padsOf, sources } from './slip'

const { before, after } = await sources()
const tau = 2 * Math.PI, px = 200, rows = 6, W = 330, H = 190
const c = createCanvas(W * 4, H * rows + 28), g = c.getContext('2d')
g.fillStyle = '#f3ead8'
g.fillRect(0, 0, c.width, c.height)
Object.entries(breeds).forEach(([name, k], breed) =>
  [before, after].forEach((src, side) => {
    if (!src) return
    const s = k === breeds.corgi ? 0.69 : 0.96, n = src.frames(k), pace = measure(src, 60, 1)[name].strideCm / 100
    const ox = (breed * 2 + side) * W
    g.fillStyle = '#333'
    g.font = '14px sans-serif'
    g.fillText(`${name} ${side ? 'after' : 'before'}: ${(pace * 100).toFixed(0)} cm a cycle`, ox + 8, 19)
    const still = src.pet(k).attributes.position, pads = padsOf(still), landed: (number | undefined)[] = []
    for (let r = 0; r < rows; r++) {
      const f = Math.round((r * n) / rows), geo = src.pet(k, (f * tau) / n), oy = 28 + (r + 1) * H - 20
      const p = geo.attributes.position, hue = geo.attributes.color, normal = geo.attributes.normal, index = geo.index!
      const X = (v: number) => ox + (0.52 + (f / n) * pace + s * p.getX(v)) * px, Y = (v: number) => oy - s * p.getY(v) * px
      g.strokeStyle = '#a89a7d'
      g.lineWidth = 1
      g.beginPath()
      g.moveTo(ox, oy)
      g.lineTo(ox + W - 6, oy)
      for (let m = 0; m < 16; m++) (g.moveTo(ox + m * 0.1 * px, oy), g.lineTo(ox + m * 0.1 * px, oy + (m % 5 ? 4 : 9)))
      g.stroke()
      // Paint far triangles first, with a little light from above.
      const faces = Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map((j) => index.getX(i * 3 + j)))
      const mean = (t: number[], of: (v: number) => number) => (of(t[0]) + of(t[1]) + of(t[2])) / 3
      faces.sort((a, b) => mean(a, (v) => p.getZ(v)) - mean(b, (v) => p.getZ(v)))
      for (const t of faces) {
        const lit = 0.62 + 0.42 * Math.max(0, mean(t, (v) => normal.getX(v) * 0.3 + normal.getY(v) * 0.7 + normal.getZ(v) * 0.64))
        const rgb = [0, 1, 2].map((j) => Math.round(255 * Math.min(1, mean(t, (v) => hue.getComponent(v, j)) ** (1 / 2.2) * lit)))
        g.fillStyle = g.strokeStyle = `rgb(${rgb})`
        g.beginPath()
        g.moveTo(X(t[0]), Y(t[0]))
        g.lineTo(X(t[1]), Y(t[1]))
        g.lineTo(X(t[2]), Y(t[2]))
        g.closePath()
        g.fill()
        g.stroke()
      }
      ;[pads[0], pads[2]].forEach((v, j) => {
        if (p.getY(v) - still.getY(v) >= 0.001) return (landed[j] = undefined)
        landed[j] ??= X(v)
        g.fillStyle = j ? '#1d6fd6' : '#e0312a'
        g.fillRect(landed[j]! - 1, oy + 1, 2, 17)
        g.beginPath()
        g.arc(X(v), oy + 10, 3.5, 0, tau)
        g.fill()
      })
    }
  }),
)
writeFileSync(process.argv[2], c.toBuffer('image/webp', 82))
