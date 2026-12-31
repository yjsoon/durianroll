import { communityCats } from './neighbours'
import { box, type Contact } from './contact'
import { inPoly, mulberry, type Pt } from './geo'
import type { Flat } from './housing'
import { type Item, makeProp } from './items'
import { motor, pathFor, patrol } from './motion'

// Metres. Leave room for the cargo and the exit lintel. The diameter can
// bank further growth while the durian rolls out of the last bay.
export const soffit = 3.08
export const deckLimit = 2.5
export type Pier = { x: number; z: number; w: number; d: number; a: number; lift: boolean }
export type VoidDeck = {
  home: Flat
  distance: number
  point: (u: number, v: number) => Pt
  piers: Pier[]
  bays: number[]
  goods: Item[]
}

// Keep at most one layout per in-memory footprint. A map chunk releases
// its floor plan and actors along with the ring when it leaves the cache.
const cache = new WeakMap<Pt[], VoidDeck>()
export function planDeck(home: Flat | undefined, points?: Pt[]) {
  if (!home?.[11] || !points) return
  const saved = cache.get(points)
  if (saved) return saved
  const [id, , , , , , x, z, , , a, length] = home
  const c = Math.cos(a),
    s = Math.sin(a)
  const point = (u: number, v: number): Pt => [x + c * u - s * v, z - s * u - c * v]
  const position = (u: number, v: number) => {
    const [x, z] = point(u, v)
    return { x, z }
  }
  const piers: Pier[] = []
  const goods: Item[] = []
  const random = mulberry(90016 + id)
  const wide = id % 2 ? 1 : -1
  const lift = position(wide * 2.7, 4.2)
  piers.push({ ...lift, w: 1.79, d: 2.24, a, lift: true })
  const column = (px: number, pz: number, yaw: number) => {
    const u = (px - x) * c - (pz - z) * s,
      v = -(px - x) * s - (pz - z) * c
    if (v > -3.1 && v < length + 3.1 && Math.abs(u) < 1.97) return
    if (Math.hypot(px - lift.x, pz - lift.z) < 1.98) return
    if (piers.some((p) => Math.abs(p.x - px) < 1.48 && Math.abs(p.z - pz) < 1.48)) return
    piers.push({ x: px, z: pz, w: 0.49, d: 0.49, a: yaw, lift: false })
  }
  const n = Math.max(2, Math.round((length - 1.5) / 5.55))
  const bays = Array.from({ length: n + 1 }, (_, k) => 0.75 + (k * (length - 1.5)) / n)
  for (const v of bays) for (const side of [-1, 1]) column(...point(side * 2.52, v), a)
  // Follow the mapped outer walls, including the stepped ends of new
  // blocks. Leave the full walking lane clear, even at a re-entrant corner.
  for (let i = 0; i < points.length; i++) {
    const [u, v] = points[i],
      [bx, bz] = points[(i + 1) % points.length]
    const dx = bx - u,
      dz = bz - v,
      len = Math.hypot(dx, dz)
    if (len < 2) continue
    const count = Math.ceil(len / 5.7)
    for (let j = 0; j < count; j++) {
      const f = (j + 0.5) / count
      const px = u + dx * f,
        pz = v + dz * f
      // The virtual column sits just inside the building line.
      const h = inPoly(px + (dz / len) * 0.36, pz - (dx / len) * 0.36, points) ? 0.35 : -0.35
      const qx = px + (dz / len) * h,
        qz = pz - (dx / len) * h
      if (inPoly(qx, qz, points)) column(qx, qz, Math.atan2(-dz, dx))
    }
  }
  const base = 'vd' + id + '/'
  const prop = (k: number, u: number, v: number, yaw = 0) => {
    const t = makeProp(base + goods.length, k, ...point(u, v), a + yaw)
    goods.push(t)
    return t
  }
  const first = bays[0],
    mid = (first + bays[1]) * 0.5
  // The next bite is visible from the street. Large pieces live in
  // side bays, off the path from the sign to the opposite entrance.
  // Different estates offer different drinks and snacks. These are
  // all accessible at 60 cm, even on a new Free Play outing.
  const drinks = [2, 4, 24, 27],
    small = [1, 3, 0, 4]
  prop(small[id % 4], 0.05, 0.75)
  prop(drinks[id % drinks.length], -0.21 * wide, 2.04)
  prop(drinks[(id + 1) % drinks.length], 0.29 * wide, 3.58)
  prop(small[(id + 1) % small.length], 0, 5.34)
  prop(46, wide * 2.53, first + 0.76)
  prop(50, -wide * 2.65, mid, Math.PI * 0.5 * wide)
  for (let j = 1; j < bays.length - 1; j++) {
    const v = (bays[j] + bays[j + 1]) * 0.5
    const side = j % 2 ? -wide : wide
    if (j === 1 || j % 4 === 0) {
      prop(49, side * 2.47, v)
      prop(8, side * 2.47, v - 1)
      prop(8, side * 2.47, v + 1)
      prop(45, side * 1.99, v + 0.71)
    } else {
      prop(53, side * 2.61, v, Math.PI / 2)
      prop(11, side * 2.17, v + 1.39, -side * 0.15)
    }
    if (j === 1 || random() < 0.55) prop(46, -side * 2.43, v + 0.52)
    if (j < 5 || j % 2) {
      prop([25, 37, 29, 45][(id + j) % 4], side * 0.6, v - 0.88)
      prop([2, 24, 4, 1, 3][(id + j) % 5], -0.1 * side, v + 0.16)
    }
  }
  const cat = prop(communityCats[id % communityCats.length], -wide * 1.34, 2.55)
  cat.motion = motor(
    pathFor([position(-wide * 1.33, 1.45), position(-wide * 1.33, Math.min(12, length - 1.5))]),
    0.57,
    random() * 5,
    0.28,
    true,
  )
  goods.push(
    patrol(
      base + 'resident',
      position(wide * 1.01, 0.14),
      position(wide * 1.01, length - 0.2),
      id % 6,
      0.85 + random() * 0.33,
      3 + random() * (length - 5),
      false,
    ),
  )
  const plan = { home, distance: length, point, piers, bays, goods }
  cache.set(points, plan)
  return plan
}

export function deckContacts(
  plan: VoidDeck,
  x: number,
  z: number,
  margin: number,
  visit: (hit: Contact) => void,
) {
  for (const p of plan.piers) {
    if (Math.abs(x - p.x) > margin + 1.6 || Math.abs(z - p.z) > margin + 1.6) continue
    const h = box(x, z, p.x, p.z, p.a, p.w, p.d, soffit)
    if (h.distance < margin) visit(h)
  }
}
