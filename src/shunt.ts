import type { Game } from './game'
import type { Item } from './items'
import { hallLocal, local } from './market'
import { surfaces } from './contact'
import { clamp } from './geo'

// Things on wheels or loose legs can skid. A bolted canteen seat,
// a rack and a parked car keep their surveyed footprints. Limit travel
// to a clear patch around each original spot so an exit can't be barred.
function loose(t: Item) {
  return t.k === 8 || t.k === 7 || t.k === 11 || t.k === 31 || t.k === 13 || t.k === 32
}
function range(t: Item) {
  if (t.k === 31) return 1.18
  if (t.k === 11 || t.k === 32) return 0.91
  if (t.k === 13) return 0.62
  return t.k === 7 ? 0.7 : 0.52
}
function radius(t: Item) {
  if (t.k === 8) return 0.213
  if (t.k === 13) return 0.82
  if (t.k === 7) return 0.193
  if (t.k === 32) return 0.68
  return t.s * 0.39
}
function room(t: Item, x: number, z: number, r: number) {
  if (t.indoor) {
    const { u, v } = hallLocal(x, z)
    return u >= -6.81 + r && u <= 34.55 - r && v >= -3.31 + r && v <= 6.55 - r
  }
  const { f, r: across } = local(x, z)
  if (f < -8 || f > 99) return false
  // Keep wheels and stools on their own side of Seng Poh Road.
  const from = local(t.x, t.z).r
  if (from > 8.1) return across > 8.1 + r && across < 12.91 - r
  if (from >= -3.6) return false
  return across < -3.51 - r && across > (f > 38 && f < 60 ? -7.31 : -6.99) + r
}
type Shift = { x: number; z: number }
type Skid = Shift & {
  item: Item
  start: number
  dt: number
  dx: number
  dz: number
  lean: number
}
export type ShiftSave = [string, number, number]
export class Shunt {
  revision = 0
  private original = new Map<Item, Shift>()
  private last = new Map<Item, number>()
  private rolling: Skid[] = []
  get moving() {
    return this.rolling.length
  }
  private safe(g: Game, t: Item, x: number, z: number, r: number) {
    if (!room(t, x, z, r)) return false
    for (const b of g.stock) {
      if (
        b === t ||
        b.indoor !== t.indoor ||
        b.s < 0.344 ||
        b.motion ||
        b.toss ||
        b.table ||
        b.k < 0 ||
        g.taken.has(b.id)
      )
        continue
      const gap = r + b.s + 0.22
      if (Math.abs(b.x - x) > gap || Math.abs(b.z - z) > gap) continue
      for (const h of surfaces(b, x, z, t.s)) if (h.distance < r + 0.014) return false
    }
    return true
  }
  private clear(g: Game, t: Item, dx: number, dz: number) {
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.056),
      r = radius(t)
    for (let i = 1; i <= steps; i++) {
      if (!this.safe(g, t, t.x + dx * (i / steps), t.z + dz * (i / steps), r)) return (i - 1) / steps
    }
    return 1
  }
  strike(g: Game, t: Item, nx: number, nz: number, force: number) {
    if (
      !loose(t) ||
      force < 0.48 ||
      (t.k === 13 && g.d > 2.8) ||
      g.d > t.s * 2.62 ||
      t.skid ||
      g.elapsed - (this.last.get(t) ?? -10) < 0.88 ||
      !g.stock.includes(t)
    )
      return
    if (t.indoor && hallLocal(t.x, t.z).u > 34.2) return
    const home = this.original.get(t) ?? { x: t.x, z: t.z }
    const across = t.k === 13 || t.k === 11 || t.k === 31
    const along = across ? Math.abs(nx * Math.cos(t.yaw) - nz * Math.sin(t.yaw)) : 1
    const speed = clamp(force / (0.95 + 1.7 * t.s), 0.22, 1.28)
    const reach = range(t)
    const step = speed * (0.27 + along * 0.73) * reach
    let dx = t.x - home.x - step * nx,
      dz = t.z - home.z - step * nz
    const limit = Math.min(1, reach / Math.max(0.001, Math.hypot(dx, dz)))
    dx = dx * limit + home.x - t.x
    dz = dz * limit + home.z - t.z
    const f = this.clear(g, t, dx, dz)
    const lean = Math.min(0.44, (t.k === 8 ? 0.415 : t.k === 7 ? 0.76 : 0.19) * speed)
    const slide: Skid = {
      item: t,
      x: t.x,
      z: t.z,
      dx: dx * f,
      dz: dz * f,
      lean,
      start: g.elapsed,
      dt: 0.37 + Math.min(0.35, step * 0.41),
    }
    this.last.set(t, g.elapsed)
    this.original.set(t, home)
    t.skid = { x: -nx, z: -nz, angle: 0 }
    this.rolling.push(slide)
    this.revision++
  }
  advance(g: Game) {
    for (let n = this.rolling.length - 1; n >= 0; n--) {
      const o = this.rolling[n],
        t = o.item
      const u = clamp((g.elapsed - o.start) / o.dt, 0, 1)
      const dist = 1 - (1 - u) ** 2.65
      const x = o.x + dist * o.dx,
        z = o.z + dist * o.dz
      if (!g.taken.has(t.id)) {
        if ((x !== t.x || z !== t.z) && this.safe(g, t, x, z, radius(t))) {
          t.x = x
          t.z = z
        }
        t.skid!.angle = o.lean * 1.46 * Math.sin(u * 11.5) * Math.exp(-u * 3.55) * (1 - u * u)
        if (u < 1) continue
      }
      t.skid = undefined
      this.rolling.splice(n, 1)
      this.revision++
    }
  }
  save(g: Game) {
    const poses: ShiftSave[] = []
    for (const [t, home] of this.original) {
      const dx = t.x - home.x,
        dz = t.z - home.z
      if (!g.taken.has(t.id) && Math.hypot(dx, dz) > 1e-6) poses.push([t.id, dx, dz])
    }
    return poses
  }
  restore(g: Game, poses: unknown) {
    if (!Array.isArray(poses)) return
    for (const entry of poses.slice(0, 128)) {
      if (!Array.isArray(entry)) continue
      const [id, x, z] = entry
      if (typeof id !== 'string' || !Number.isFinite(x) || !Number.isFinite(z) || g.taken.has(id)) continue
      const t = g.stock.find((q) => q.id === id)
      if (
        !t ||
        !loose(t) ||
        this.original.has(t) ||
        Math.hypot(x, z) > range(t) + 1e-7 ||
        this.clear(g, t, x, z) < 1
      )
        continue
      this.original.set(t, { x: t.x, z: t.z })
      t.x += x
      t.z += z
      this.revision++
    }
  }
}
