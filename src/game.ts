import { mulberry, clamp, segDist, inPoly, type Pt } from './geo'
import { specs } from './props'
import { heading, start, world, local, theta } from './market'
export type Sky = [number, number, number, number, number, number, number, number]
export type Overview = {
  land: number[][]
  green: number[][]
  water: number[][]
  islands: string[]
  chunks: string[]
}
export type Chunk = {
  b: [number, string, string, number[], number][]
  r: [number, string, number[]][]
  l: [number, number][]
  t: [number, number, number][]
}
export type Item = {
  id: string
  k: number
  x: number
  z: number
  s: number
  yaw: number
  name: string
  r: number
  points?: Pt[]
  idx?: number
}
export type Goal = { title: string; time: number; target: number }
export const trials: Goal[] = [
  { title: 'Market rush', time: 90, target: 3 },
  { title: 'Catch the bus', time: 210, target: 48 },
  { title: 'Skyline sprint', time: 360, target: 1200 },
]
export const format = (d: number) =>
  d < 1
    ? Math.round(d * 100) + ' cm'
    : d < 10
      ? d.toFixed(2) + ' m'
      : d < 1000
        ? Math.floor(d) + ' m'
        : (d / 1000).toFixed(2) + ' km'
export const spots: [string, number, number][] = [
  ['Tiong Bahru', start.x, start.z],
  ['Chinatown', -1370, 228],
  ['Marina Bay', -189, 128],
  ['Orchard', -2710, -2157],
  ['Sentosa', -3961, 3781],
  ['Little India', -712, -2425],
  ['Toa Payoh', -963, -5306],
  ['Queenstown', -8984, -1102],
  ['Bukit Timah', -8720, -6240],
  ['Kallang', 2004, -2189],
  ['Geylang', 3430, -3700],
  ['East Coast', 6672, -2389],
  ['Bedok', 8192, -4392],
  ['Changi', 15226, -8157],
  ['Tampines', 9872, -7664],
  ['Pasir Ris', 10309, -9776],
  ['Punggol', 5261, -13342],
  ['Ang Mo Kio', -593, -9476],
  ['Bishan', -895, -7322],
  ['Woodlands', -7742, -16945],
  ['Sembawang', -4179, -18204],
  ['Yishun', -2343, -15994],
  ['Bukit Batok', -11852, -7087],
  ['Jurong East', -12647, -5371],
  ['Jurong West', -17724, -6255],
  ['Tuas', -23650, -4144],
  ['Jurong Island', -17809, 2316],
  ['Pulau Ubin', 11344, -14287],
  ['Pulau Tekong', 21674, -13045],
  ['Southern Islands', -185, 7147],
  ['Bukit Merah', -4578, 725],
  ['Hougang', 3992, -9450],
  ['Serangoon', 1920, -7284],
  ['Clementi', -10170, -3415],
  ['Choa Chu Kang', -12350, -11333],
  ['Mandai', -6550, -13388],
  ['Central Catchment', -5200, -9550],
]
export const ring = (a: number[]) =>
  Array.from({ length: a.length / 2 }, (_, i): Pt => [a[2 * i], a[2 * i + 1]])
export function bounds(a: number[]) {
  let l = Infinity,
    b = Infinity,
    r = -Infinity,
    t = -Infinity
  for (let i = 0; i < a.length; i += 2) {
    l = Math.min(l, a[i])
    r = Math.max(r, a[i])
    b = Math.min(b, a[i + 1])
    t = Math.max(t, a[i + 1])
  }
  return { x: (l + r) / 2, z: (b + t) / 2, w: r - l, d: t - b }
}
export function makeProp(
  id: string,
  k: number,
  x: number,
  z: number,
  yaw = 0,
  s: number = specs[k][1],
): Item {
  return { id, k, x, z, s, yaw, name: specs[k][0], r: s * ([17, 18, 20, 14].includes(k) ? 0.094 : 0.37) }
}
export function opening() {
  const p: Item[] = []
  const put = (k: number, f: number, r: number, yaw = 0) => {
    const { x, z } = world(f, r)
    p.push(makeProp('a' + p.length, k, x, z, theta + yaw))
  }
  const rand = mulberry(249)
  // A trail of edible-sized pickups heading towards the market.
  for (const [k, x, z, a] of [
    [1, -5, -1.96, 0.7],
    [2, -4.5, -0.46, 0],
    [3, -4.8, -2.51, 0],
    [0, -4.67, -1.24, 0.3],
    [1, -4.17, -1.36, -0.32],
    [2, -3.46, -1.1, 0],
    [4, -3.26, -2.38, 0],
    [1, -3.69, 0.21, 0.3],
    [6, -3.12, -0.147, 0],
    [6, -2.48, -2.81, 0],
    [2, -2.84, -1.5, 0],
    [3, -2.36, -1.27, -0.48],
    [1, -2.09, -1.04, 0.35],
    [9, -0.28, 0.31, 3.5],
    [8, -0.2, -3.6, 1],
    [11, 2, -4.36, 1],
    [13, 4, -3.77, 0.35],
    [7, 2, 0.73, 0],
    [13, -1, 2.98, -0.49],
  ])
    put(k, x, z, a)
  put(2, -6.19, -2.48)
  put(1, -6.62, -0.16, 0.5)
  put(6, -6.46, 0.046)
  put(3, -6.41, -2.28, 0.2)
  put(4, -5.8, 0.59)
  put(1, -6.87, -2.24, 0.81)
  put(8, -4.49, -3.75)
  put(13, -2.82, -4.25, 1.58)
  put(9, -3.64, 1.057, 2.15)
  for (let i = 0; i < 165; i++) {
    const f = i * 0.61 - 1.48
    put(i < 10 ? i % 5 : Math.floor(rand() * 7), f, -1.24 + Math.sin(i * 0.76) * 0.27, rand() * 6)
    if (i % 3 === 0) put(i < 15 ? 5 : Math.min(13, 6 + Math.floor(i / 14)), f, -1.25 + rand() - 0.5, 1)
    for (let j = 0; j < 2; j++) put(Math.floor(rand() * 7), f + rand(), rand() * 7 - 6, rand() * 6)
  }
  for (let i = 0; i < 15; i++) {
    const f = i * 6.67 + 4
    put(14, f, 9.1)
    put(12, f, 9.1)
    put(8, f - 0.86, 9.1)
    put(8, f + 0.86, 9.1)
    put([9, 11, 13, 10, 8][i % 5], f + 1.9, -4.93)
    put(i % 2 ? 6 : 8, f + 0.53, -3.95)
    put(7, f + 1.25, -3.52)
    if (i > 1) put([11, 12, 13, 14][i % 4], f + 0.5, -0.56)
  }
  for (const f of [2.4, 29.6, 54.8, 81.8]) put(20, f, 2.24)
  for (const f of [6.6, 13.8, 27.2, 42, 47, 58, 68, 75, 87, 95])
    put(f === 13.8 || f === 42 ? 17 : 18, f, 2.28)
  for (let i = 0; i < 10; i++) put(i % 2 ? 18 : 17, i * 12 - 7, 8.45)
  for (const [k, f, r] of [
    [15, 7, 5.15],
    [19, 27, 5.23],
    [16, 18, 6.6],
    [16, 16, 5],
    [21, 36, 5],
    [15, 46, 5],
    [19, 61, -0.8],
    [19, 75, 5],
    [15, 92, -0.76],
    [16, 54, 5.7],
    [16, 83, -1.4],
  ])
    put(k, f, r, r > 0 ? Math.PI : 0)
  return p
}
export const canTake = (d: number, size: number) => size * 4 <= d + 1e-7
export const growth = (d: number, size: number) => 0.202 * size * Math.min(1, (4 * size) / d) ** 1.08
const gridKey = (x: number, z: number) => Math.floor(x / 256) * 1e5 + Math.floor(z / 256)
export class Game {
  passages = new PassageIndex()
  bank = 0
  x = start.x
  z = start.z
  vx = 0
  vz = 0
  yaw = heading
  d = 0.6
  count = 0
  elapsed = 0
  moving = false
  taken = new Set<string>()
  book = new Map<string, number>()
  islands: Item[] = []
  special: Item[] = []
  items = opening()
  blocks = new Map<number, number[]>()
  sky: Sky[] = []
  footprints = new Map<number, Pt[]>()
  names = new Map<number, string>()
  winTime = 0
  trial?: Goal
  result = ''
  won = false
  sea = false
  collectedIslands = 0
  landmarks = 0
  pickup = (item: Item) => {}
  message = (s: string) => {}
  get visual() {
    return Math.min(this.d, 2800)
  }
  configure(data: Overview, sky: Sky[], special: Item[]) {
    this.sky = sky
    this.special = special
    sky.forEach(([x, z], i) => {
      if (i === 57235 || i === 57247) return
      const k = gridKey(x, z)
      if (!this.blocks.has(k)) this.blocks.set(k, [])
      this.blocks.get(k)!.push(i)
    })
    // Order every named offshore island by size, then finish on the mainland.
    for (let i = 0; i < data.islands.length; i++) {
      if (!data.islands[i]) continue
      const b = bounds(data.land[i]),
        s = Math.max(b.w, b.d)
      this.islands.push({
        id: 'i' + i,
        k: -3,
        name: data.islands[i],
        x: i ? b.x : -5281,
        z: i ? b.z : -7693,
        r: i ? Math.min(b.w, b.d) * 0.37 : 1750,
        s,
        yaw: 0,
        idx: i,
      })
    }
    this.islands.sort((a, b) => a.s - b.s)
  }
  nearby(x: number, z: number, range: number, fn: (i: number) => void) {
    for (let i = Math.floor((x - range) / 256); i <= Math.floor((x + range) / 256); i++)
      for (let j = Math.floor((z - range) / 256); j <= Math.floor((z + range) / 256); j++) {
        const list = this.blocks.get(i * 1e5 + j)
        if (list) for (let n = 0; n < list.length; n++) fn(list[n])
      }
  }
  take(t: Item) {
    if (this.taken.has(t.id) || !canTake(this.d, t.s)) return
    this.taken.add(t.id)
    this.count++
    this.book.set(t.name, (this.book.get(t.name) || 0) + 1)
    if (t.k === -2) this.landmarks++
    if (!this.sea) {
      const add = growth(this.d, t.s)
      if (this.d < 22) this.d += add
      else this.bank = Math.min(this.bank + add, this.d * 0.26)
    }
    if (t.k === -3) {
      this.collectedIslands++
      const next = this.islands.find((i) => !this.taken.has(i.id))
      if (next) {
        this.d = Math.max(this.d * 1.08, next.s * 4)
        this.message(t.name + '! Next up, ' + next.name)
      } else {
        this.d = 200000
        this.won = true
        this.vx = this.vz = 0
      }
    }
    this.pickup(t)
  }
  // Resolve only the inward velocity, preserving lateral slide down walls.
  collide(x: number, z: number, distance: number) {
    const dx = this.x - x,
      dz = this.z - z,
      l = Math.hypot(dx, dz) || 0.0001
    if (l >= distance) return
    const nx = dx / l,
      nz = dz / l,
      f = Math.min(this.vx * nx + this.vz * nz, 0)
    this.x += nx * (distance - l)
    this.z += nz * (distance - l)
    this.vx -= nx * f
    this.vz -= nz * f
  }
  contact(t: Item) {
    const d = this.visual,
      dist = Math.hypot(t.x - this.x, t.z - this.z)
    if (dist > t.r + d * 0.67 || this.taken.has(t.id)) return
    if (canTake(this.d, t.s)) {
      this.take(t)
      return
    }
    if (d > 9 || t.k === -3) return
    if (t.points) {
      if (this.passages.has(this.x, this.z)) return
      // Adapted from Fly Around SG World.resolve, with a rolling radius.
      for (let iteration = 0; iteration < 4; iteration++) {
        const startX = this.x,
          startZ = this.z
        for (let i = 0; i < t.points.length; i++) {
          const [x, z] = t.points[i],
            [u, v] = t.points[(i + 1) % t.points.length],
            a = u - x,
            b = v - z
          const p = clamp(((this.x - x) * a + (this.z - z) * b) / (a * a + b * b || 1), 0, 1)
          this.collide(x + a * p, z + b * p, Math.min(1.7, d * 0.47))
        }
        if (this.x === startX && this.z === startZ) break
      }
    } else if (t.k === -2) {
      this.collide(t.x, t.z, t.r + d * 0.46)
    } else if (t.k >= 0 && t.s > 1.6 * d) {
      const long = [15, 16, 19, 21].includes(t.k)
      if (long) {
        const c = Math.cos(t.yaw),
          s = Math.sin(t.yaw),
          f = clamp((this.x - t.x) * c - (this.z - t.z) * s, -t.s * 0.34, t.s * 0.34)
        this.collide(t.x + c * f, t.z - s * f, d * 0.43 + t.s * (t.k === 19 ? 0.1 : 0.18))
      } else this.collide(t.x, t.z, d * 0.41 + t.r * 0.78)
    }
  }
  step(dt: number, side: number, forward: number, boost = false) {
    if (this.won) {
      this.winTime += dt
      if (this.winTime > 2.1) this.result = 'Win liao lor!'
      return
    }
    if (this.result) return
    if (side || forward) this.moving = true
    if (!this.moving) return
    this.elapsed += dt
    if (this.trial && this.elapsed > this.trial.time) {
      this.result = 'Time’s up!'
      return
    }
    const d = this.visual,
      sp =
        ((this.sea ? 2500 : Math.max(1.85, Math.pow(d, 0.77) * 2.1)) * (boost ? 1.8 : 1)) /
        Math.max(1, Math.hypot(side, forward))
    const f = 1 - Math.exp(-dt * 8),
      c = Math.cos(this.yaw),
      s = Math.sin(this.yaw)
    this.vx += ((side * c + forward * s) * sp - this.vx) * f
    this.vz += ((side * s - forward * c) * sp - this.vz) * f
    this.x = clamp(this.x + this.vx * dt, -29800, 27500)
    this.z = clamp(this.z + this.vz * dt, -21900, 15000)
    if (this.sea) {
      for (const t of this.islands)
        if (
          !this.taken.has(t.id) &&
          Math.hypot(this.x - t.x, this.z - t.z) < t.r + Math.min(930, d * 0.44)
        ) {
          this.take(t)
          break
        }
      return
    }
    if (d < 230) for (const t of this.items) this.contact(t)
    for (const t of this.special) this.contact(t)
    this.nearby(this.x, this.z, d * 0.7 + 110, (i) => {
      const [x, z, w, b, h] = this.sky[i],
        r = Math.hypot(w, b) * 0.5
      if (
        Math.abs(x - this.x) > r + d * 0.67 ||
        Math.abs(z - this.z) > r + d * 0.67 ||
        this.taken.has('b' + i)
      )
        return
      const pts = this.footprints.get(i),
        size = Math.max(w, b, h, 3)
      if (d >= 9 && !canTake(this.d, size)) return
      if (d < 9 && !pts) return
      this.contact({
        x,
        z,
        r,
        s: size,
        k: -1,
        id: 'b' + i,
        idx: i,
        points: pts,
        yaw: 0,
        name: this.names.get(i) || (h > 35 ? 'Tower block' : 'Building'),
      })
    })
    if (this.bank > 0) {
      const growthStep = Math.min(this.bank, this.d * 0.048 * dt)
      this.d = Math.min(1600, this.d + growthStep)
      this.bank -= growthStep
    }
    if (this.d >= 1600 && this.taken.has('LMarina Bay Sands')) {
      this.sea = true
      this.d = Math.max(this.d, this.islands[0].s * 4)
      this.message('Island time! Follow the gold compass.')
    }
    if (this.trial && this.d >= this.trial.target) this.result = 'Steady lah!'
  }
}
export function extras(x: number, z: number, diam: number, chunks: Chunk[]) {
  const p: Item[] = [],
    range = Math.min(550, Math.max(35, diam * 9))
  const outskirts = (x: number, z: number) => {
    const { f, r } = local(x, z)
    return f < -14 || f > 100 || r < -7 || r > 11
  }
  const near = (u: number, v: number, d = range) => Math.abs(x - u) < d && Math.abs(z - v) < d
  // Food stalls and bike parking provide the bridge from street furniture to cars.
  if (diam >= 3 && diam < 38) {
    const step = 16,
      reach = Math.min(155, range)
    for (let i = Math.floor((x - reach) / step); i < (x + reach) / step; i++)
      for (let j = Math.floor((z - reach) / step); j < (z + reach) / step; j++) {
        const rand = mulberry(i * 48271 + j * 7229)
        const u = (i + rand()) * step,
          v = (j + rand()) * step
        if (!outskirts(u, v)) continue
        for (let n = 0; n < 3; n++)
          p.push(makeProp('stall' + i + '/' + j + '/' + n, [12, 13, 14][n], u + n * 1.47, v, rand() * 6))
      }
  }
  if (diam < 9) {
    const step = 6,
      reach = Math.min(42, range)
    for (let i = Math.floor((x - reach) / step); i < (x + reach) / step; i++)
      for (let j = Math.floor((z - reach) / step); j < (z + reach) / step; j++) {
        const rand = mulberry(i * 7829 + j * 573)
        for (let n = 0; n < 17; n++) {
          const a = (i + rand()) * step,
            b = (j + rand()) * step
          if (!outskirts(a, b)) continue
          const k = Math.floor(rand() * (n < 12 ? 7 : n < 16 ? 10 : 15))
          p.push(makeProp('p' + i + '/' + j + '/' + n, k, a, b, rand() * 6))
        }
      }
  }
  for (const chunk of chunks) {
    for (const [u, v, h] of chunk.t || [])
      if (near(u, v, Math.max(range, 120)) && outskirts(u, v))
        p.push(makeProp('t' + u + '/' + v, h < 8 ? 17 : 18, u, v, 0, clamp(h, 5, 21)))
    for (const [u, v] of chunk.l || [])
      if (near(u, v, Math.max(range, 100)) && outskirts(u, v)) p.push(makeProp('l' + u + '/' + v, 20, u, v))
    for (const [w, , line] of chunk.r) {
      if (w < 3) continue
      for (let j = 2; j < line.length; j += 2) {
        const a = line[j - 2],
          b = line[j - 1],
          dx = line[j] - a,
          dz = line[j + 1] - b,
          len = Math.hypot(dx, dz)
        if (!near(a, b, Math.max(130, range) + len)) continue
        const rand = mulberry((a * 31 + b * 97) | 0)
        for (let f = 7 + rand() * 8; f < len; f += 21) {
          const u = a + (dx * f) / len,
            v = b + (dz * f) / len
          const k = [15, 16, 16, 21, 19, 13][Math.floor(rand() * 6)]
          if (outskirts(u, v) && near(u, v, Math.max(130, range)))
            p.push(makeProp('v' + u + '/' + v, k, u, v, Math.atan2(-dz, dx)))
        }
      }
    }
  }
  return p
}

function worldItem(name: string, f: number, r: number, w: number, h: number, id: string) {
  const points = [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ].map(([a, b]) => {
    const { x, z } = world(f + a * w * 0.5, r + b * h * 0.5)
    return [x, z] as [number, number]
  })
  return { id, name, k: -2, ...world(f, r), s: Math.max(w, h), r: Math.hypot(w, h) * 0.51, yaw: 0, points }
}
export const marketSites = (): Item[] => [
  worldItem('Tiong Bahru Market', 35, -35, 95, 55, 'market'),
  worldItem('Block 71', 17.85, 24.3, 57, 25, '71'),
  worldItem('Block 58', 84.2, 24.3, 57, 25, '58'),
]

// OSM roads can run through concourses, car parks, checkpoints and void decks.
// Preserve a navigable corridor under the roof instead of sealing the road.
export class PassageIndex {
  cells = new Map<number, [number, Pt, Pt][]>()
  add(roads: Chunk['r']) {
    for (const [width, , line] of roads) {
      const w = Math.max(0.45, width * 0.5 - 0.1)
      for (let i = 2; i < line.length; i += 2) {
        const a: Pt = [line[i - 2], line[i - 1]],
          b: Pt = [line[i], line[i + 1]]
        const seg: [number, Pt, Pt] = [w, a, b]
        for (
          let c = Math.floor((Math.min(a[0], b[0]) - w) / 16);
          c <= Math.floor((Math.max(a[0], b[0]) + w) / 16);
          c++
        )
          for (
            let r = Math.floor((Math.min(a[1], b[1]) - w) / 16);
            r <= Math.floor((Math.max(a[1], b[1]) + w) / 16);
            r++
          ) {
            const key = c * 1e4 + r
            if (!this.cells.has(key)) this.cells.set(key, [])
            this.cells.get(key)!.push(seg)
          }
      }
    }
  }
  has(x: number, z: number) {
    const list = this.cells.get(Math.floor(x / 16) * 1e4 + Math.floor(z / 16))
    return !!list?.some(([w, a, b]) => segDist(x, z, a, b) < w)
  }
}
