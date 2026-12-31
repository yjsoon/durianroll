import * as T from 'three'
import { Foam } from '../../foam'
import { clamp, mulberry, smooth } from '../../geo'
import { ship } from '../../harbour'
import type { Game } from '../../game'
import type { Item } from '../../items'

const stain = new T.Color(0x245e63),
  ice = new T.Color(0xa7faff)
const stamp = () => ({ x: 0, y: 0, z: 0, r: 0, at: -10 })
const contact = () => ({ low: 0, immersed: false, until: -10, drip: -10, seen: -10 })

// A bounded second layer over the ordinary wake. All lengths are world metres;
// keep old splashes in place even when the fruit turns, grows or rolls ashore.
export class WetWheels {
  private foam = new Foam()
  readonly mesh = this.foam.mesh
  private pose = new T.Matrix4()
  private history = new WeakMap<T.Object3D, ReturnType<typeof contact>>()
  private rings = Array.from({ length: 6 }, stamp)
  private prints = Array.from({ length: 16 }, stamp)
  private beads = Array.from({ length: 64 }, () => ({ ...stamp(), dx: 0, dz: 0, fall: 0, arc: 0, life: 0 }))
  private ring = 0
  private print = 0
  private bead = 0
  private random = mulberry(737)
  private time = -10
  private soaked = -10
  private hit = -10
  private budget = 0

  constructor(
    scene: T.Object3D,
    private lite: boolean,
  ) {
    this.mesh.name = 'Wet wheels'
    this.mesh.renderOrder = 4
    scene.add(this.mesh)
  }

  clear() {
    this.mesh.visible = false
    this.mesh.geometry.setDrawRange(0, 0)
    this.time = this.soaked = this.hit = -10
    this.history = new WeakMap()
    this.random = mulberry(737)
    this.ring = this.print = this.bead = 0
    for (const pool of [this.beads, this.rings, this.prints]) for (const p of pool) p.at = -10
  }

  // Use the settled object's axes, including the shell's lean and squash.
  // The seat is at the foot of a miniature. Project a short oriented box
  // rather than traversing limbs, individual spokes or GPU pile batches.
  private sample(g: Game, obj: T.Object3D, d: number, level: number, floor: number, dt: number) {
    const it = obj.userData.item as Item
    // Old keepsakes are deliberately enlarged on the peel. A coffee cup
    // cannot displace a bay full of water. Skip physically tiny loads before
    // querying the shoreline so the newest islands get the splash budget.
    const span = Math.min(0.25, it.s / d)
    if (span < 0.009) return 0
    const hull = it.k === ship
    const panel = it.k === 28 || it.k === 139 || it.k === 151 || it.sign !== undefined
    const m = this.pose.elements
    const size = d * obj.scale.x
    const half = panel ? 0.07 : hull ? 0.11 : 0.29
    const x = m[12] + half * m[4],
      z = m[14] + half * m[6]
    const low =
      m[13] +
      half * m[5] -
      level -
      half * Math.abs(m[5]) -
      0.46 * Math.abs(m[1]) -
      (hull ? 0.1 : 0.32) * Math.abs(m[9])
    let p = this.history.get(obj)
    if (!p) this.history.set(obj, (p = contact()))
    const t = g.streetTime
    const down = p.seen === this.time && this.time >= 0 ? (p.low - low) / (dt * d) : 0
    p.low = low
    p.seen = t
    const immersed =
      g.waterContact && low < (p.immersed ? 0.013 : -0.007) * d && g.buoyancy!.shore.contactAt(g, x, z)
    // Physical volume is based on the original span, not the minimum
    // display size of a souvenir. Broadside slap adds a swept sheet.
    const face = clamp(Math.abs(m[5]) / size, 0, 1)
    const volume = (4 * span) ** 3 * (hull ? 1.5 : it.k === 13 ? 0.42 : panel ? 0.22 : 0.72)
    const slap = panel ? (4 * span * face) ** 2 : 0
    const force = clamp((volume + slap) * (0.34 * g.waterSpeed + Math.max(0, down)), 0, 1)
    const dx = (x - g.x) / d,
      dz = (z - g.z) / d
    if (immersed) {
      p.until = t + (hull ? 1.1 : 0.59)
      if (!p.immersed && (down > 0.14 || g.waterSpeed > 0.12) && this.budget > 0) {
        this.splash(t, x, level, z, d, dx, dz, force, slap, hull)
      }
    } else if (t < p.until && t >= p.drip && this.budget > 0 && low > 0.025 * d) {
      // A rising wheel sheds a few beads; a gunwale drains along its length.
      const n = hull ? (this.lite ? 4 : 8) : 1
      for (let i = 0; i < n && this.budget > 0; i++) {
        const u = (i + this.random()) / n - 0.5
        const y = g.waterContact ? level : floor
        const fall = level + low + u * m[1] - y
        if (fall > 0) this.drop(t, x + u * m[0], y, z + u * m[2], d, dx, dz, 0, fall)
      }
      p.drip = t + (hull ? 0.13 : 0.21)
    }
    p.immersed = immersed
    return immersed ? volume : 0
  }

  private splash(
    t: number,
    x: number,
    y: number,
    z: number,
    d: number,
    dx: number,
    dz: number,
    force: number,
    slap: number,
    hull: boolean,
  ) {
    const r = this.rings[this.ring++ % this.rings.length]
    r.x = x
    r.y = y + 0.012 * d
    r.z = z
    r.r = d * (0.058 + 0.48 * Math.sqrt(force))
    r.at = t
    this.budget--
    const n = Math.round(force * (this.lite ? 8 : 16))
    for (let i = 0; i < n && this.budget > 0; i++) {
      const a = ((i + this.random()) * 2 * Math.PI) / n
      const out = (0.45 + 0.55 * this.random()) * (1 + 0.65 * slap)
      const rise = ((0.17 + 0.45 * this.random()) * (hull ? 1.25 : 1)) / (1 + slap)
      this.drop(t, x, y, z, d, dx + out * Math.cos(a), dz + out * Math.sin(a), force * rise, 0)
    }
  }

  private drop(
    t: number,
    x: number,
    y: number,
    z: number,
    d: number,
    dx: number,
    dz: number,
    rise: number,
    fall: number,
  ) {
    this.budget--
    const p = this.beads[this.bead++ % this.beads.length]
    p.x = x
    p.y = y
    p.z = z
    p.at = t
    p.life = 0.25 + 0.26 * this.random() + rise * 0.4
    p.r = (0.012 + 0.014 * this.random()) * d
    p.arc = rise * d
    p.fall = fall
    const reach = d * (fall ? 0.31 : 0.29 + 0.79 * rise)
    p.dx = reach * dx
    p.dz = reach * dz
  }

  update(g: Game, shell: T.Group, list: T.Object3D[], d: number, level: number, floor: number) {
    const t = g.streetTime
    if (
      g.indoors ||
      g.won ||
      g.carriage ||
      g.showcase > 0 ||
      !g.buoyancy ||
      t < this.time ||
      (this.time >= 0 && t - this.time > 0.42)
    ) {
      if (this.time >= 0) this.clear()
      return
    }
    if (t === this.time) return
    const wet = g.waterContact
    if (wet) this.soaked = t
    const dry = t - this.soaked
    if (dry > 2.8) {
      if (this.time >= 0) this.clear()
      return
    }
    const dt = t - this.time
    this.budget = this.lite ? 12 : 24
    if (
      wet &&
      g.lastImpact &&
      g.lastImpact.k !== ship &&
      g.lastHit > this.hit &&
      g.elapsed - g.lastHit < dt &&
      g.hitPower > 0.3 &&
      this.time >= 0
    ) {
      this.splash(
        t,
        g.x - g.hitX * d * 0.42,
        level,
        g.z - g.hitZ * d * 0.42,
        d,
        g.hitX,
        g.hitZ,
        Math.min(1, g.hitPower),
        0,
        false,
      )
    }
    this.hit = g.lastHit
    let load = 0
    if (dry < 1.1) {
      if (shell.matrixAutoUpdate) shell.updateMatrix()
      for (const obj of list) {
        if (!obj.visible || obj.userData.flying || !obj.scale.x) continue
        if (obj.matrixAutoUpdate) obj.updateMatrix()
        this.pose.multiplyMatrices(shell.matrix, obj.matrix)
        load += this.sample(g, obj, d, level, floor, dt)
      }
    }
    this.time = t
    this.foam.begin()
    if (wet && g.waterSpeed > 0.08) this.crest(g, d, level, Math.min(1, load))
    if (!wet && dry < 1.1 && d < 68 && g.roof < 0.055 * d) {
      const last = this.prints[(this.print + this.prints.length - 1) % this.prints.length]
      if (t - last.at > 1.1 || Math.hypot(g.x - last.x, g.z - last.z) > 0.24 * d) {
        // Check the full footprint against the bank, not just the centre.
        // A stamp on the first dry centimetre otherwise paints the water too.
        const r = d * (0.205 - 0.13 * dry)
        const drift = Math.sin(t * 32) * 0.05 * d
        const x = g.x + drift,
          z = g.z + 0.5 * drift
        const shore = g.buoyancy.shore
        const edge = 1.76 * r // Include the satellite droplet.
        if (
          !shore.contactAt(g, x - edge, z - edge) &&
          !shore.contactAt(g, x + edge, z + edge) &&
          !shore.contactAt(g, x - edge, z + edge) &&
          !shore.contactAt(g, x + edge, z - edge)
        ) {
          const p = this.prints[this.print++ % this.prints.length]
          p.x = x
          p.z = z
          p.y = floor + 0.006
          p.r = r
          p.at = t
        }
      }
    }
    for (const p of this.prints) {
      const fade = smooth(1.65, 0.22, t - p.at)
      if (fade) {
        this.printAt(p.x, p.y, p.z, p.r, p.at, fade)
        const a = p.at * 29
        this.printAt(
          p.x + Math.cos(a) * 1.54 * p.r,
          p.y,
          p.z + Math.sin(a) * 1.54 * p.r,
          p.r * 0.22,
          p.at,
          fade,
        )
      }
    }
    for (const p of this.rings) {
      const f = (t - p.at) / 0.74
      if (f < 1) this.foam.ring(p.x, p.y, p.z, p.r * (0.34 + f), p.r * 0.093, 0.88 * (1 - f), p.at, true)
    }
    const c = Math.cos(g.yaw),
      s = Math.sin(g.yaw)
    for (const p of this.beads) {
      const f = (t - p.at) / p.life
      if (f >= 1) continue
      const x = p.x + f * p.dx,
        z = p.z + f * p.dz
      const y = p.y + p.fall * (1 - f * f) + p.arc * 4 * f * (1 - f)
      const r = p.r * (1 - f * f),
        u = c * r,
        v = s * r
      this.foam.band(x, y - r, z, 0, 0, 0, 0, x, y, z, -u, -v, 2 * u, 2 * v, 0.95, true, ice)
      this.foam.band(x, y, z, -u, -v, 2 * u, 2 * v, x, y + 2 * r, z, 0, 0, 0, 0, 0.97, true)
    }
    this.foam.end()
    this.mesh.geometry.userData.positionLength = this.mesh.geometry.drawRange.count * 2
  }

  // Hook the tips back behind the shoulders where a chase camera can see them.
  private crest(g: Game, d: number, y: number, load: number) {
    const { vx, vz } = g.buoyancy!
    const angle = Math.atan2(vz, vx),
      speed = g.waterSpeed
    const n = this.lite ? 10 : 16
    for (let side = -1; side <= 1; side += 2) {
      let u = 0,
        v = 0,
        h = 0,
        w = 0
      for (let i = 0; i <= n; i++) {
        const f = i / n,
          a = angle + side * (0.79 + f * 1.83)
        const curl = Math.sin(Math.PI * f) * (0.95 + 0.05 * Math.sin(12 * f + 6 * g.streetTime))
        const radius = d * (0.45 + 0.22 * f + curl * (0.19 * speed + 0.06 * load))
        const x = radius * Math.cos(a),
          z = radius * Math.sin(a)
        const rise = y + curl * d * (0.046 + 0.14 * speed + 0.064 * load)
        // Drop the taper into the water before each trailing tip. Split
        // the outline into foam flecks rather than two solid white arcs.
        const fleck = 0.5 + 0.5 * Math.sin(i * 2.47 + side + 4.2 * g.streetTime)
        const width = curl * (0.042 + 0.077 * speed) * (0.57 + fleck * 0.43)
        if (i) {
          this.foam.band(
            g.x,
            h,
            g.z,
            u,
            v,
            u * w,
            v * w,
            g.x,
            rise,
            g.z,
            x,
            z,
            x * width,
            z * width,
            (0.54 + 0.42 * fleck) * smooth(0, 0.4, curl),
            true,
          )
          this.foam.band(
            g.x,
            h,
            g.z,
            u * 0.78,
            v * 0.78,
            u * 0.22,
            v * 0.22,
            g.x,
            rise,
            g.z,
            x * 0.78,
            z * 0.78,
            x * 0.22,
            z * 0.22,
            0.52 * curl,
          )
        }
        u = x
        v = z
        h = rise
        w = width
      }
    }
  }

  private printAt(x: number, y: number, z: number, r: number, at: number, fade: number) {
    let u = r * (0.87 + 0.13 * Math.sin(at * 5)),
      v = 0
    for (let i = 1; i <= 8; i++) {
      const a = (i * Math.PI) / 4,
        size = r * (0.87 + 0.13 * Math.sin(3 * a + at * 5))
      const dx = size * Math.cos(a),
        dz = size * Math.sin(a)
      this.foam.band(x, y, z, 0, 0, u, v, x, y, z, 0, 0, dx, dz, 0.33 * fade, true, stain)
      u = dx
      v = dz
    }
  }
}
