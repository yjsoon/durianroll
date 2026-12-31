import assert from 'node:assert/strict'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { createHawkerSigns, menu } from './index.ts'

globalThis.Path2D = Path2D
assert.equal(new Set(menu.map(([name]) => name)).size, 12)
const canvas = createCanvas(1, 1)
const atlas = createHawkerSigns(canvas)
assert.ok(atlas.material.map.isCanvasTexture)
assert.equal(atlas.material.map.image, canvas)
assert.equal(atlas.boards.length, 12)
for (const [i, board] of atlas.boards.entries()) {
  const uv = board.getAttribute('uv')
  const col = i % 2, row = Math.floor(i / 2)
  assert.ok(col / 2 < uv.getX(0) && uv.getX(0) < uv.getX(1) && uv.getX(1) < (col + 1) / 2)
  assert.ok(row / 6 < 1 - uv.getY(0) && uv.getY(0) > uv.getY(2) && 1 - uv.getY(2) < (row + 1) / 6)
  const pixels = canvas.getContext('2d').getImageData(col * canvas.width / 2, row * canvas.height / 6,
    canvas.width / 2, canvas.height / 6)
  assert.ok(new Set(new Uint32Array(pixels.data.buffer)).size > 100, menu[i][0])
}
atlas.dispose()
