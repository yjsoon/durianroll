import * as T from 'three'
import { cream, gold, orb, red, teal } from '../../art'
import { mulberry } from '../../geo'

export const loop = 8
const volleys = 6,
  rise = 1.4,
  drag = 1.45
const coral = 0xff7a5c,
  pink = 0xff6fb5,
  violet = 0xa184ff,
  azure = 0x58b8ff,
  mint = 0x6df0c2
const pairs = [
  [coral, gold],
  [azure, cream],
  [pink, mint],
  [gold, red],
  [violet, azure],
  [teal, pink],
]
type Shell = {
  launch: number
  x: number
  y: number
  z: number
  life: number
  // How far back in time a trail reaches, and how fast its spark sinks.
  trail: number
  fall: number
  width: number
  // Halo radius. The small companions have none.
  halo: number
  first: number
  stars: number
  // Age shown when motion is reduced, or -1 to leave the shell out.
  still: number
}
type Show = {
  shells: Shell[]
  // Per star: reach along x, y and z, then linear red, green and blue.
  stars: Float32Array
  ribbons: T.BufferGeometry
  halos: T.BufferGeometry
  shown: number
}
const shows = new WeakMap<T.Object3D, Show>()

// Lite reads the same position, RGBA and draw range, without the additive glow.
const paint = (side: T.Side) =>
  new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side,
    // Three otherwise draws a two-sided transparent mesh twice.
    forceSinglePass: true,
    fog: false,
    toneMapped: false,
  })
const ribbonPaint = paint(T.DoubleSide),
  haloPaint = paint(T.FrontSide)

// Two crossed ribbons share a tail and a tip, so a streak has width from every
// side. Lite colours a face from its first corner, so the brighter end leads.
const corners = 10
const faces = [2, 0, 1, 5, 1, 2, 5, 6, 1, 9, 5, 6, 4, 0, 3, 7, 3, 4, 7, 8, 3, 9, 7, 8]
// Stepped halos suit the cel shading. Each is one front-facing low sphere.
const steps = [0.2, 0.4, 0.6, 0.8, 1]

function geometry(vertices: number, index: number[]) {
  const g = new T.BufferGeometry()
  for (const [name, size] of [
    ['position', 3],
    ['color', 4],
  ] as const) {
    const a = new T.BufferAttribute(new Float32Array(vertices * size), size)
    g.setAttribute(name, a.setUsage(T.DynamicDrawUsage))
  }
  g.setIndex(index)
  // Covers the whole display, so culling never needs the moving vertices.
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 58, 0), 118)
  return g
}
function repeat(face: ArrayLike<number>, vertices: number, count: number) {
  const out: number[] = []
  for (let i = 0; i < count; i++) for (let j = 0; j < face.length; j++) out.push(face[j] + i * vertices)
  return out
}

export function fireworks(seed: number): T.Group {
  const rand = mulberry(seed)
  const shells: Shell[] = [],
    stars: number[] = []
  const color = new T.Color(),
    dir = new T.Vector3(),
    tilt = new T.Euler()
  const add = (hex: number, count: number, reach: number, ring: boolean) => {
    color.set(hex)
    tilt.set(0.5 + rand() * 0.6, rand() * 6.28, 0)
    const spin = rand() * 6.28
    for (let i = 0; i < count; i++) {
      if (ring) {
        const a = spin + (i / count) * Math.PI * 2
        dir.set(Math.cos(a), 0, Math.sin(a)).applyEuler(tilt)
      } else {
        const y = 1 - (2 * i + 1) / count,
          r = Math.sqrt(1 - y * y),
          a = spin + i * 2.39996 + rand() * 0.25
        dir.set(Math.cos(a) * r, y, Math.sin(a) * r)
      }
      dir.multiplyScalar(reach * (ring ? 1 : 0.9 + rand() * 0.14))
      stars.push(dir.x, dir.y, dir.z, color.r, color.g, color.b)
    }
  }
  const hue = Math.floor(rand() * pairs.length)
  // Consecutive volleys alternate across the bay instead of piling up.
  const slots = [-12, 44, -60, 18, 64, -38]
  const flip = rand() < 0.5 ? -1 : 1
  for (let v = 0; v < volleys; v++) {
    const [outer, inner] = pairs[(v + hue) % pairs.length]
    const kind = v % 3
    const x = flip * slots[v] + (rand() - 0.5) * 6,
      y = [80, 66, 74, 84, 68, 76][v] + (rand() - 0.5) * 8,
      z = (rand() - 0.5) * 30
    const launch = (v * loop) / volleys + rand() * 0.15
    const first = stars.length / 6
    const willow = kind === 2
    const reach = willow ? 25 : 27 + rand() * 3
    if (kind === 1) {
      add(outer, 44, reach, true)
      add(inner, 48, reach * 0.6, false)
    } else {
      add(willow ? gold : outer, willow ? 76 : 88, reach, false)
      add(willow ? outer : inner, 28, reach * 0.5, false)
    }
    shells.push({
      launch,
      x,
      y,
      z,
      life: willow ? 4 : 3.4,
      trail: willow ? 1.3 : 0.8,
      fall: willow ? 7 : 3.5,
      width: 0.46,
      halo: 24,
      first,
      stars: stars.length / 6 - first,
      still: v < 4 ? [0.95, 1.1, 1.5][kind] : -1,
    })
    for (const side of [-1, 1]) {
      const first = stars.length / 6
      add(side < 0 ? inner : outer, 22, 11 + rand() * 2, false)
      shells.push({
        launch: launch + (side < 0 ? 0.45 : 0.9),
        x: x + side * (27 + rand() * 5),
        y: Math.max(53, y - 6 - rand() * 12),
        z: z + (rand() - 0.5) * 14,
        life: 2.6,
        trail: 0.6,
        fall: 3,
        width: 0.4,
        halo: 0,
        first,
        stars: 22,
        still: v < 4 && side === (v % 2 ? 1 : -1) ? 0.8 : -1,
      })
    }
  }
  const streaks = stars.length / 6 + shells.length
  const root = new T.Group()
  root.name = 'Bay fireworks'
  const ball = orb.index!.array,
    round = orb.attributes.position.count
  const halos = geometry(round * steps.length * volleys, repeat(ball, round, steps.length * volleys))
  const ribbons = geometry(corners * streaks, repeat(faces, corners, streaks))
  root.add(new T.Mesh(halos, haloPaint), new T.Mesh(ribbons, ribbonPaint))
  root.children[0].name = 'Firework halos'
  root.children[1].name = 'Firework ribbons'
  shows.set(root, { shells, stars: new Float32Array(stars), ribbons, halos, shown: NaN })
  burst(root, 0, false)
  return root
}

// One tapered streak from its tail (a) through the middle (b) to its head (c).
function streak(
  P: Float32Array,
  C: Float32Array,
  at: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
  width: number,
  r: number,
  g: number,
  b: number,
  alpha: number,
  white: number,
) {
  let dx = cx - ax,
    dy = cy - ay,
    dz = cz - az
  const d = Math.hypot(dx, dy, dz)
  if (d > 1e-4) {
    dx /= d
    dy /= d
    dz /= d
  } else {
    dx = dz = 0
    dy = 1
  }
  // The first ribbon lies flat across the direction of travel, unless the
  // spark moves vertically. The second is square to both.
  let ux = 1,
    uz = 0
  const flat = Math.hypot(dx, dz)
  if (flat > 1e-3) {
    ux = dz / flat
    uz = -dx / flat
  }
  const vx = dy * uz,
    vy = dz * ux - dx * uz,
    vz = -dy * ux
  let p = at * corners * 3,
    c = at * corners * 4
  const put = (x: number, y: number, z: number, a: number, w: number) => {
    P[p++] = x
    P[p++] = y
    P[p++] = z
    C[c++] = r + (1 - r) * w
    C[c++] = g + (1 - g) * w
    C[c++] = b + (1 - b) * w
    C[c++] = a
  }
  const m = width * 0.6
  put(ax, ay, az, 0, 0)
  put(bx - ux * m, by, bz - uz * m, alpha * 0.45, 0)
  put(bx + ux * m, by, bz + uz * m, alpha * 0.45, 0)
  put(bx - vx * m, by - vy * m, bz - vz * m, alpha * 0.45, 0)
  put(bx + vx * m, by + vy * m, bz + vz * m, alpha * 0.45, 0)
  put(cx - ux * width, cy, cz - uz * width, alpha, white)
  put(cx + ux * width, cy, cz + uz * width, alpha, white)
  put(cx - vx * width, cy - vy * width, cz - vz * width, alpha, white)
  put(cx + vx * width, cy + vy * width, cz + vz * width, alpha, white)
  const tip = width * 1.6
  put(cx + dx * tip, cy + dy * tip, cz + dz * tip, alpha, Math.min(1, white + 0.3))
}

function publish(g: T.BufferGeometry, vertices: number, indices: number) {
  g.setDrawRange(0, indices)
  // Lite projects only this much of the position buffer.
  g.userData.positionLength = vertices * 3
  for (const name of ['position', 'color']) {
    const a = g.attributes[name] as T.BufferAttribute
    a.clearUpdateRanges()
    a.addUpdateRange(0, vertices * a.itemSize)
    a.needsUpdate = true
  }
}

const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}

// A pure function of the clock, so a pause, replay or seek needs no state.
// Reduced motion holds one composed frame and never writes it again.
export function burst(root: T.Group, seconds: number, steady: boolean): void {
  const show = shows.get(root)
  if (!show) return
  const now = steady ? -1 : ((seconds % loop) + loop) % loop
  if (show.shown === now) return
  show.shown = now
  const { shells, stars, ribbons, halos } = show
  const P = ribbons.attributes.position.array as Float32Array,
    C = ribbons.attributes.color.array as Float32Array,
    HP = halos.attributes.position.array as Float32Array,
    HC = halos.attributes.color.array as Float32Array
  const ball = orb.attributes.position.array
  let live = 0,
    lamps = 0
  for (const s of shells) {
    if (steady && s.still < 0) continue
    // Shells may cross the end of the loop, which keeps the wrap seamless.
    const age = steady ? s.still + rise : (now - s.launch + loop) % loop
    const k = s.first * 6
    if (age < rise) {
      const u = age / rise,
        v = Math.max(0, u - 0.09),
        w = Math.max(0, u - 0.18)
      // The mortars sit close together near the origin and fan outwards.
      const px = (t: number) => s.x * (0.35 + 0.65 * t),
        py = (t: number) => s.y * t * (2 - t),
        pz = (t: number) => s.z * (0.35 + 0.65 * t)
      const alpha = 0.7 * smooth(u * 6) * smooth((1 - u) * 5)
      streak(
        P, C, live++,
        px(w), py(w), pz(w), px(v), py(v), pz(v), px(u), py(u), pz(u),
        s.width * 0.85, 1, 0.62, 0.28, alpha, 0.3,
      )
      continue
    }
    const t = age - rise
    if (t >= s.life) continue
    const mid = Math.max(0, t - s.trail * 0.45),
      end = Math.max(0, t - s.trail)
    const f = 1 - Math.exp(-drag * t),
      fm = 1 - Math.exp(-drag * mid),
      fe = 1 - Math.exp(-drag * end)
    const h = s.y - s.fall * (t - f / drag),
      hm = s.y - s.fall * (mid - fm / drag),
      he = s.y - s.fall * (end - fe / drag)
    const fade = smooth((s.life - t) / (s.life * 0.65))
    const alpha = smooth(t / 0.3) * fade,
      width = s.width * (0.75 + 0.25 * fade) * (0.3 + 0.7 * smooth(t / 0.7)),
      white = 0.12 + 0.4 * (1 - smooth(t / 0.8))
    for (let i = 0, j = k; i < s.stars; i++, j += 6) {
      const x = stars[j],
        y = stars[j + 1],
        z = stars[j + 2]
      streak(
        P, C, live++,
        s.x + x * fe, he + y * fe, s.z + z * fe,
        s.x + x * fm, hm + y * fm, s.z + z * fm,
        s.x + x * f, h + y * f, s.z + z * f,
        width, stars[j + 3], stars[j + 4], stars[j + 5], alpha, white,
      )
    }
    if (!s.halo) continue
    // A slow swell of light, never a flash.
    const glow = 0.065 * smooth(t / 0.6) * smooth((s.life * 0.75 - t) / (s.life * 0.6))
    if (glow <= 0) continue
    for (const step of steps) {
      // Fainter towards the rim, so its few sides never show.
      const soft = glow * (1.12 - step)
      const r = s.halo * step * (0.65 + 0.35 * f) * 2
      let p = lamps * ball.length,
        c = (lamps++ * ball.length * 4) / 3
      for (let i = 0; i < ball.length; i += 3) {
        HP[p++] = s.x + ball[i] * r
        HP[p++] = h + ball[i + 1] * r
        HP[p++] = s.z + ball[i + 2] * r
        HC[c++] = stars[k + 3]
        HC[c++] = stars[k + 4]
        HC[c++] = stars[k + 5]
        HC[c++] = soft
      }
    }
  }
  publish(ribbons, live * corners, live * faces.length)
  publish(halos, (lamps * ball.length) / 3, lamps * orb.index!.count)
}
