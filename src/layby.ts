import { Art, gem } from './art'
import { mulberry } from './geo'

// Stop-local metres, +x along the route, +z towards the bus. The ends
// of these four shelters meet a kerb, another pavement or a building.
// Add paving between the surveyed edges rather than across the road.
// The colour, joint pattern, flowers and drain covers are illustrative.
const landings = [
  ['10141', -2628.7, -92.9, -3.1225054],
  ['10149', -2560.725, -112.453, -0.0999299],
  ['03509', 449.6, 204.6, -2.1274746],
  ['03501', 513.1, 0, 1.2768164],
] as const

export function shelterCenter(code: string, u: number, v: number, cx: number, cz: number, yaw: number) {
  // Where we have a hand-fitted forecourt, the floor and the columns
  // must use the same reference point.
  const placed = landings.find((entry) => entry[0] === code)
  if (placed) return { x: placed[1], z: placed[2] }
  const s = Math.sin(yaw),
    c = Math.cos(yaw)
  const gap = Math.max(3.31, Math.min(4.8, (cx - u) * s + (cz - v) * c))
  return { x: cx - s * gap, z: cz - c * gap }
}
export function forecourts(key: string, group: (x: number, z: number, f: (a: Art) => void) => void) {
  for (const [id, x, z, turn] of landings) {
    if (Math.floor(x / 2048) + '_' + Math.floor(z / 2048) !== key) continue
    group(x, z, (a) => {
      const rng = mulberry(Number(id))
      const c = Math.cos(turn),
        s = Math.sin(turn)
      const p = (u: number, v: number) => x + c * u + s * v
      const q = (u: number, v: number) => z - s * u + c * v
      function flat(col: number, u: number, v: number, w: number, d: number, y: number, angle = 0) {
        a.ground(col, p(u, v), y, q(u, v), w, d, turn + angle)
      }
      const plaza = id.startsWith('03')
      const line = plaza
        ? [0xddd9ce, 0xe2ddd5, 0xdfd9d1, 0xdcd6c7]
        : [0xdcc7ae, 0xe7d5bf, 0xe2ceb2, 0xdfcdb5]
      function pavement(u0: number, u1: number, v: number, width: number, slope = 0) {
        const angle = -Math.atan(slope)
        const center = (u0 + u1) * 0.5,
          len = (u1 - u0) / Math.cos(angle)
        flat(plaza ? 0xb3b2ad : 0xb6a993, center, v + slope * center, len, width, 0.053, angle)
        const along = Math.ceil(len / (plaza ? 1.038 : 1.54)),
          across = Math.max(2, Math.round(width / (plaza ? 0.635 : 1.272)))
        const step = len / along,
          short = width / across
        for (let i = 0; i < along; i++) {
          const u = u0 + ((i + 0.5) * (u1 - u0)) / along
          for (let j = 0; j < across; j++) {
            const offset = (j + 0.5) * short - 0.5 * width
            flat(
              line[Math.floor(rng() * 4)],
              u + offset * Math.sin(angle),
              v + slope * u + offset * Math.cos(angle),
              step - 0.021,
              short - 0.022,
              0.058,
              angle,
            )
          }
        }
      }
      function grate(u: number, v: number, angle = 0) {
        flat(0x766f65, u, v, 0.75, 0.504, 0.062, angle)
        flat(0x99a49d, u, v, 0.693, 0.462, 0.065, angle)
        for (let i = -4; i <= 4; i++) {
          const f = i * 0.068
          flat(0x536369, u + Math.cos(angle) * f, v - Math.sin(angle) * f, 0.038, 0.32, 0.069, angle)
        }
      }
      function hedge(u0: number, u1: number, v: number, slope = 0) {
        const m = (u1 + u0) * 0.5,
          y = v + slope * m
        a.box(0xbaa98c, p(m, y), 0.107, q(m, y), u1 - u0, 0.166, 0.671, turn - Math.atan(slope))
        a.box(0x6e8e39, p(m, y), 0.207, q(m, y), u1 - u0 - 0.09, 0.14, 0.561, turn - Math.atan(slope))
        for (let u = u0 + 0.23; u < u1 - 0.081; u += 0.335) {
          const height = 0.31 + rng() * 0.14,
            w = v + slope * u + (rng() - 0.5) * 0.169
          a.add(
            gem,
            [0x639d39, 0x61953a, 0x85b444, 0x479458][Math.floor(rng() * 4)],
            p(u, w),
            0.312,
            q(u, w),
            0.733,
            height + 0.185,
            0.698,
            u * 4,
          )
          if (rng() < 0.72)
            for (let j = 0; j < 3; j++) {
              const t = u + rng() * 0.24,
                r = w + (rng() - 0.5) * 0.39
              a.add(
                gem,
                j === 0 ? 0xff85aa : 0xef4f77,
                p(t, r),
                0.303 + height * 0.5 + rng() * 0.068,
                q(t, r),
                0.133,
                0.147,
                0.126,
                t,
              )
            }
        }
      }
      switch (id) {
        case '10141': {
          pavement(-19, 22.24, -0.7, 3.015)
          pavement(-4.95, 4.86, -2.69, 1.164)
          hedge(7.55, 18.65, -2.639)
          hedge(-19.3, 1.84, -3.721)
          for (const u of [6.72, 13.22, -9.3, -16.39]) grate(u, 0.358)
          break
        }
        case '10149': {
          pavement(5.68, 25.18, -0.16, 3.707, -0.091)
          pavement(1.01, 5.8, -1.485, 2.123)
          hedge(5.23, 21.4, -4.514, 0.077)
          grate(9, -0.162)
          break
        }
        case '03509': {
          pavement(-8.81, 11.516, -0.886, 4.614)
          pavement(11.512, 20.194, -0.172, 3.068, 0.005)
          hedge(13.607, 21.05, -2.331)
          hedge(-3.621, 7.798, -4.454)
          for (const u of [-6.04, 5.68, 10.053, 16.44]) grate(u, 1.042)
          break
        }
        case '03501': {
          pavement(-5.74, 8.01, -2.416, 3.846, -0.123)
          pavement(7.86, 24, -2.635, 3.876, -0.108)
          hedge(7.7, 21.371, -5.223, -0.124)
          for (const u of [7.594, 12.352, 18.031]) grate(u, -1.365 - 0.09 * u, 0.11)
          break
        }
      }
    })
  }
}
