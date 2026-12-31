import { gzipSync, gunzipSync } from 'node:zlib'
import { header, magic, projections, stride, unpackSky } from '../src/sky-wire'

// Nine values per footprint in survey order. Keep low and high bytes
// together across rows, so gzip can see the repeated zero high bytes.
// Coordinates are deltas. Width and breadth use predicted residuals.
// Height is an exact number of decimetres. Angle and style fit a byte.
export function packSky(source: Uint8Array) {
  const original = JSON.parse(gunzipSync(source).toString())
  const rows: number[][] = original.sky
  const n = rows.length
  const raw = new ArrayBuffer(header + n * stride)
  const prefix = new DataView(raw)
  prefix.setUint32(0, magic, true)
  prefix.setUint32(4, n, true)
  const bytes = new Uint8Array(raw, header)
  const sin = projections()
  const put = (column: number, i: number, delta: number) => {
    const v = (delta << 1) ^ (delta >> 31)
    bytes[i + column * n] = v
    bytes[i + (column + 1) * n] = v >> 8
  }
  let lastX = 0,
    lastZ = 0
  for (let i = 0; i < n; i++) {
    const [x, z, w, b, h, l, d, angle, style] = rows[i]
    const s = sin[angle],
      c = sin[angle + 90]
    put(0, i, x - lastX)
    put(2, i, z - lastZ)
    put(4, i, w - ((c * l + s * d + 128) >> 8))
    put(6, i, b - ((s * l + c * d + 128) >> 8))
    lastX = x
    lastZ = z
    bytes[i + 8 * n] = h * 10
    bytes[i + 9 * n] = (h * 10) >> 8
    bytes[i + 10 * n] = l
    bytes[i + 11 * n] = l >> 8
    bytes[i + 12 * n] = d
    bytes[i + 13 * n] = d >> 8
    bytes[i + 14 * n] = angle
    bytes[i + 15 * n] = style
  }
  // A changed source schema or precision must never ship approximate rows.
  const result = unpackSky(raw)
  if (Object.keys(original).length !== 1) throw new Error('Unexpected skyline fields')
  for (let i = 0; i < n; i++) {
    if (rows[i].length !== 9) throw new Error('Unexpected skyline row ' + i)
    for (let j = 0; j < 9; j++) {
      const value = result[i * 9 + j] / (j === 4 ? 10 : 1)
      if (!Object.is(value, rows[i][j])) throw new Error('Inexact skyline value at ' + i + ',' + j)
    }
  }
  return gzipSync(new Uint8Array(raw), { level: 9 })
}
