// Render a link preview from the actual game and the replay's licensed type.
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const dir = mkdtempSync(join(tmpdir(), 'durian-cover-'))
try {
  execFileSync(
    process.execPath,
    ['--import', 'tsx', 'capture.ts', '--frames', '0', '--width', '1440', '--out', dir],
    { stdio: 'inherit' },
  )
  const family = 'node_modules/@fontsource/fredoka/files/fredoka-latin-700-normal.woff'
  if (!GlobalFonts.registerFromPath(family, 'Fredoka')) throw new Error('Missing Fredoka')
  const canvas = createCanvas(1200, 630)
  const p = canvas.getContext('2d')
  const frame = await loadImage(join(dir, '0.00.png'))
  p.drawImage(frame, 0, 0, 1200, 675)
  const navy = '#11374a',
    yellow = '#ffce38',
    cream = '#fffbee'
  p.translate(600, 296)
  p.rotate(-0.057)
  p.transform(1, 0, -0.045, 1, 0, 0)
  p.font = '700 115px Fredoka'
  p.lineJoin = 'round'
  p.lineCap = 'round'
  const spacing = 20
  const length = (s) => p.measureText(s).width
  const x = -(length('Durian') + spacing + length('Roll')) / 2
  for (const layer of [12, 0, -1]) {
    for (const [word, at, fill] of [
      ['Durian', x, yellow],
      ['Roll', x + length('Durian') + spacing, cream],
    ]) {
      if (layer >= 0) {
        p.lineWidth = 23
        p.strokeStyle = navy
        p.strokeText(word, at, layer)
      } else {
        p.fillStyle = fill
        p.fillText(word, at, 0)
      }
    }
  }
  function glint(x, y, s) {
    p.fillStyle = yellow
    p.strokeStyle = navy
    p.lineWidth = 6
    p.beginPath()
    for (let i = 0; i < 8; i++) {
      const r = (i % 2 ? 0.32 : 1) * s,
        a = (i * Math.PI) / 4
      p.lineTo(x + Math.sin(a) * r * 0.88, y - Math.cos(a) * r)
    }
    p.closePath()
    p.stroke()
    p.fill()
  }
  glint(x - 17, -94, 26)
  glint(-x + 25, -8, 22)
  glint(-x + 53, -43, 13)
  writeFileSync('public/cover.jpg', canvas.toBuffer('image/jpeg', 92))
} finally {
  rmSync(dir, { recursive: true, force: true })
}
