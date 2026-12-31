// Use the in-game logo for mobile launchers. Keep the full outline in the
// 80% safe circle of the maskable icon, even after a round launcher crop.
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { readFileSync, writeFileSync } from 'node:fs'

const svg = readFileSync('public/durian.svg', 'utf8').replace('<svg ', '<svg width="640" height="640" ')
const fruit = await loadImage(Buffer.from(svg))
for (const [name, size, fraction] of [
  ['apple-touch-icon', 180, 0.9],
  ['icon-192', 192, 0.9],
  ['icon-512', 512, 0.9],
  ['masked-512', 512, 0.79],
]) {
  const canvas = createCanvas(size, size)
  const p = canvas.getContext('2d')
  const sky = p.createLinearGradient(0, 0, 0, size)
  sky.addColorStop(0, '#5bc5f6')
  sky.addColorStop(0.66, '#a8edfb')
  sky.addColorStop(1, '#fff0b5')
  p.fillStyle = sky
  p.fillRect(0, 0, size, size)
  const side = size * fraction,
    gap = (size - side) / 2
  p.fillStyle = '#17425f36'
  p.beginPath()
  p.ellipse(size / 2, gap + side * 0.93, side * 0.33, side * 0.061, 0, 0, Math.PI * 2)
  p.fill()
  p.drawImage(fruit, gap, gap, side, side)
  writeFileSync('public/' + name + '.png', canvas.toBuffer('image/png'))
}
