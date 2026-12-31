// Candidate roof bays from LTA's covered linkway outlines, as streamed in
// public/map/streets/<tile>.bin under `link`.
export const pitch = 4.8

export type Bay = { ring: number; edge: number; n: number; x: number; z: number; yaw: number }

// One row of bays along each long side whose inward normal meets the far
// side 2 to 6 m away. The opposite side proposes the same centreline, so
// a bay within 3.6 m of an earlier one is dropped. The order is stable,
// so build.ts packs the same rows every time.
export function bays(link: readonly number[][]): Bay[] {
  const out: Bay[] = []
  const seen = new Map<number, number[]>()
  const slot = (x: number, z: number) => Math.floor(x / 4) * 8192 + Math.floor(z / 4)
  for (const [ring, p] of link.entries()) {
    const count = p.length >> 1
    if (count < 3) continue
    let area = 0
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      area += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]
    }
    const turn = area > 0 ? 1 : -1
    for (let edge = 0; edge < count; edge++) {
      const next = (edge + 1) % count
      const ax = p[2 * edge],
        az = p[2 * edge + 1]
      const dx = p[2 * next] - ax,
        dz = p[2 * next + 1] - az
      const length = Math.hypot(dx, dz)
      const rows = Math.floor(length / pitch)
      if (!rows) continue
      const ux = dx / length,
        uz = dz / length
      const nx = -uz * turn,
        nz = ux * turn
      // Width at the middle of the side, by a ray to the nearest other side.
      const mx = ax + dx * 0.5,
        mz = az + dz * 0.5
      let width = Infinity
      for (let i = 0; i < count; i++) {
        if (i === edge) continue
        const j = (i + 1) % count
        const sx = p[2 * j] - p[2 * i],
          sz = p[2 * j + 1] - p[2 * i + 1]
        const det = sx * nz - sz * nx
        if (Math.abs(det) < 1e-9) continue
        const qx = p[2 * i] - mx,
          qz = p[2 * i + 1] - mz
        const t = (sx * qz - sz * qx) / det,
          s = (nx * qz - nz * qx) / det
        if (t > 0.05 && s >= 0 && s <= 1 && t < width) width = t
      }
      if (width < 2 || width > 6) continue
      const first = (length - rows * pitch) * 0.5
      const yaw = Math.atan2(-dz, dx)
      for (let n = 0; n < rows; n++) {
        const f = first + (n + 0.5) * pitch
        const x = Math.round((ax + ux * f + nx * width * 0.5) * 100) / 100,
          z = Math.round((az + uz * f + nz * width * 0.5) * 100) / 100
        let free = true
        for (let i = -1; i <= 1 && free; i++)
          for (let j = -1; j <= 1 && free; j++)
            for (const b of seen.get(slot(x + i * 4, z + j * 4)) ?? [])
              if (Math.hypot(out[b].x - x, out[b].z - z) < 3.6) {
                free = false
                break
              }
        if (!free) continue
        const k = slot(x, z)
        if (!seen.has(k)) seen.set(k, [])
        seen.get(k)!.push(out.length)
        out.push({ ring, edge, n, x, z, yaw })
      }
    }
  }
  return out
}

