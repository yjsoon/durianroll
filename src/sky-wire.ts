// The source remains public/map/sky.bin. The production worker reads an
// additional, fingerprinted lossless representation emitted by tools/pack-sky.
export const magic = 0x31594b53 // SKY1, little-endian
export const header = 8
export const stride = 16

// Integer projections predict the axis-aligned width and depth from the
// oriented sides. Rounding the coefficients first makes the prediction
// deterministic on either side. The payload stores the exact residuals.
export function projections() {
  const sin = new Uint16Array(270)
  for (let i = 0; i < sin.length; i++) sin[i] = Math.round(Math.abs(Math.sin((i * Math.PI) / 180)) * 256)
  return sin
}

export function unpackSky(raw: ArrayBuffer) {
  const prefix = new DataView(raw)
  const n = prefix.getUint32(4, true)
  if (prefix.getUint32(0, true) !== magic || !n || raw.byteLength !== header + n * stride)
    throw new Error('Invalid skyline')
  const bytes = new Uint8Array(raw, header)
  const sin = projections()
  const rows = new Int16Array(9 * n)
  let x = 0,
    z = 0
  for (let i = 0, j = 0; i < n; i++, j += 9) {
    const dx = bytes[i] | (bytes[i + n] << 8)
    const dz = bytes[i + 2 * n] | (bytes[i + 3 * n] << 8)
    const dw = bytes[i + 4 * n] | (bytes[i + 5 * n] << 8)
    const db = bytes[i + 6 * n] | (bytes[i + 7 * n] << 8)
    const l = bytes[i + 10 * n] | (bytes[i + 11 * n] << 8)
    const d = bytes[i + 12 * n] | (bytes[i + 13 * n] << 8)
    const angle = bytes[i + 14 * n]
    if (angle >= 180) throw new Error('Invalid skyline angle')
    const s = sin[angle],
      c = sin[angle + 90]
    rows[j] = x += (dx >>> 1) ^ -(dx & 1)
    rows[j + 1] = z += (dz >>> 1) ^ -(dz & 1)
    rows[j + 2] = ((c * l + s * d + 128) >> 8) + ((dw >>> 1) ^ -(dw & 1))
    rows[j + 3] = ((s * l + c * d + 128) >> 8) + ((db >>> 1) ^ -(db & 1))
    rows[j + 4] = bytes[i + 8 * n] | (bytes[i + 9 * n] << 8)
    rows[j + 5] = l
    rows[j + 6] = d
    rows[j + 7] = angle
    rows[j + 8] = bytes[i + 15 * n]
  }
  return rows
}

// Restore the same shape as the original JSON. Local height corrections
// require independently writable tuples, including identical footprints.
export function reviveSky(rows: Int16Array) {
  const sky = new Array(rows.length / 9)
  for (let i = 0, j = 0; i < sky.length; i++, j += 9)
    sky[i] = [
      rows[j],
      rows[j + 1],
      rows[j + 2],
      rows[j + 3],
      rows[j + 4] / 10,
      rows[j + 5],
      rows[j + 6],
      rows[j + 7],
      rows[j + 8],
    ]
  return { sky }
}
