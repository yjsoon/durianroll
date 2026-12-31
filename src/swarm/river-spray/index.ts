import * as T from 'three'
import type { Game } from '../../game'
import { clamp, mulberry } from '../../geo'

export const maxBeads = 48
const up = new T.Vector3(0, 1, 0)
const bead = () => ({ x: 0, y: 0, z: 0, dx: 0, dz: 0, rise: 0, r: 0, at: -10, life: 0, joined: 0 })

// Short flicks of water over the ordinary wake. Water leaves opposite to the
// durian's acceleration: outwards in a turn, off both front shoulders under
// braking. It reads the game after a tick and never writes to it.
export class RiverSpray {
  readonly mesh = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), maxBeads)
  flicks = { turn: 0, brake: 0, boat: 0, wave: 0 }
  private beads = Array.from({ length: maxBeads }, bead)
  private next = 0
  private random = mulberry(1819)
  private pose = new T.Object3D()
  private here = new T.Vector3()
  private there = new T.Vector3()
  private time = -10
  private x = 0
  private z = 0
  // The start of the current sample, and its speed over the size's top speed.
  private since = -10
  private vx = 0
  private vz = 0
  private last = -10
  private hit = -10
  private onWave = false
  // Side of the turn, or 2 for a brake, that the last flick belonged to.
  private held = 0

  constructor(
    scene: T.Object3D,
    private lite: boolean,
  ) {
    this.mesh.name = 'River spray'
    this.mesh.frustumCulled = false
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const shades = [0xffffff, 0xd8fdff, 0xa9f2fb].map((v) => new T.Color(v))
    for (let i = 0; i < maxBeads; i++) this.mesh.setColorAt(i, shades[i % 3])
    this.mesh.count = 0
    this.mesh.visible = false
    scene.add(this.mesh)
  }

  clear() {
    this.time = this.since = this.last = -10
    this.onWave = false
    this.held = 0
    this.mesh.count = 0
    this.mesh.visible = false
    for (const p of this.beads) p.at = -10
  }

  /** Call after the wake. River Run passes the height of the boat wave under
   * the durian. The main game leaves it out: its boat hits already splash. */
  update(g: Game, d: number, level: number, wave?: number) {
    const t = g.streetTime,
      dt = t - this.time
    if (g.steady || g.sea || g.won || g.indoors || g.carriage || g.showcase > 0) {
      if (this.time >= 0) this.clear()
      return
    }
    if (dt === 0) return
    if (this.time >= 0 && (dt < 0 || dt > 0.42 || Math.hypot(g.x - this.x, g.z - this.z) > Math.max(3.3, 2.4 * d)))
      this.clear()
    const fresh = this.time < 0
    this.time = t
    this.x = g.x
    this.z = g.z
    if (g.waterContact) this.sample(g, d, level, wave, fresh)
    else this.since = -10
    if (fresh || !g.waterContact) this.hit = g.lastHit
    this.draw(t)
  }

  private sample(g: Game, d: number, level: number, wave: number | undefined, fresh: boolean) {
    const t = g.streetTime
    const top = 1.29 * Math.max(1.85, 2.1 * d ** 0.77)
    const vx = g.vx / top,
      vz = g.vz / top,
      speed = Math.hypot(vx, vz)
    if (wave !== undefined) {
      if (!fresh && g.lastHit > this.hit && g.lastImpact?.id === 'river-run/Bumboat') {
        // Off the hull at the contact, to either side of the durian.
        const a = Math.atan2(-g.hitZ, -g.hitX)
        this.flick(g, d, level, a, 1.35, 0.7, 'boat')
      }
      if (wave > 0.4 && !this.onWave && speed > 0.2) this.flick(g, d, level, Math.atan2(vz, vx), 1.35, wave, 'wave')
      this.onWave = wave > (this.onWave ? 0.2 : 0.4)
    }
    this.hit = g.lastHit
    // Average over 50 ms so 20 and 60 frames a second see the same turn.
    const span = t - this.since
    if (span < 0.049) return
    const was = Math.hypot(this.vx, this.vz)
    let held = 0
    if (span < 0.42 && was > 0.35) {
      const ax = (vx - this.vx) / span,
        az = (vz - this.vz) / span
      const brake = Math.max(0, -(ax * this.vx + az * this.vz) / was),
        side = (az * this.vx - ax * this.vz) / was
      const turning = Math.abs(side) / 1.3,
        braking = brake / 5.5
      const force = Math.hypot(turning, braking)
      const kind = braking > turning ? 2 : Math.sign(side)
      if (force > 0.7 && kind === this.held) held = kind
      // One flick as a manoeuvre starts, then an occasional one to sustain it.
      if (force > 1 && (!held || t - this.last > 0.6)) {
        const heading = Math.atan2(this.vz, this.vx)
        const power = clamp(0.35 + 0.22 * force, 0, 1)
        const flew =
          kind === 2
            ? this.flick(g, d, level, heading, 1.35, power, 'brake')
            : this.flick(g, d, level, heading - (kind * Math.PI) / 2, 0, power, 'turn')
        if (flew) held = kind
      }
    }
    this.held = held
    this.since = t
    this.vx = vx
    this.vz = vz
  }

  // `fork` parts the flick into two horns, where the durian would hide it.
  private flick(
    g: Game,
    d: number,
    y: number,
    angle: number,
    fork: number,
    power: number,
    kind: keyof RiverSpray['flicks'],
  ) {
    const t = g.streetTime
    // An original splash has the moment to itself. So does a main-game hit.
    if (t - this.last < 0.2 || t - g.lastSplash < 0.35 || (kind !== 'boat' && g.elapsed - g.lastHit < 0.7))
      return false
    this.last = t
    this.flicks[kind]++
    const n = this.lite ? 8 : 12,
      rnd = this.random
    const sides = fork ? 2 : 1,
      each = n / sides
    for (let i = 0; i < n; i++) {
      // A fan from low and wide to high and close, opening towards a camera
      // behind the durian. The high beads leave last and curl over.
      const f = Math.floor(i / sides) / (each - 1),
        a = angle + (i % sides ? -fork : fork) + 0.12 * (rnd() - 0.5)
      const c = Math.cos(a),
        q = Math.sin(a)
      const p = this.beads[this.next++ % maxBeads]
      const out = d * (0.45 + 0.45 * power) * (1.2 - 0.8 * f) * (0.94 + 0.12 * rnd())
      p.at = t + 0.05 * f
      p.life = 0.36 + 0.14 * power + 0.1 * f
      p.x = g.x + 0.46 * d * c
      p.y = y
      p.z = g.z + 0.46 * d * q
      // Keep most of the way on, or a fast durian outruns its own water.
      p.dx = out * c + g.vx * p.life * 0.92
      p.dz = out * q + g.vz * p.life * 0.92
      p.rise = d * (0.3 + 0.35 * power) * (0.35 + 0.75 * f)
      p.r = d * (0.031 + 0.017 * power) * (1.25 - 0.7 * f)
      p.joined = i + sides < n ? sides : 0
    }
    return true
  }

  // Where a bead is now, or false when it is not in the air.
  private place(p: ReturnType<typeof bead>, t: number, to: T.Vector3) {
    const f = (t - p.at) / p.life
    if (f < 0 || f >= 1) return false
    to.set(p.x + f * p.dx, p.y + 4 * f * (1 - f) * p.rise, p.z + f * p.dz)
    return true
  }

  // Each bead stretches to its neighbour, so a flick starts as one tapering
  // curl. The links shorten with age and leave droplets.
  private draw(t: number) {
    const ob = this.pose,
      { here, there } = this
    let n = 0
    for (const [i, p] of this.beads.entries()) {
      if (!this.place(p, t, here)) continue
      const f = (t - p.at) / p.life
      const radius = p.r * (1 - 0.6 * f * f)
      let half = radius * 1.7
      ob.position.copy(here)
      if (p.joined && this.place(this.beads[(i + p.joined) % maxBeads], t, there)) {
        there.sub(here)
        half = Math.max(half, there.length() * 0.68 * (1 - 0.75 * f * f))
        ob.position.addScaledVector(there, 0.5)
      } else there.set(p.dx, p.rise * (4 - 8 * f), p.dz)
      ob.quaternion.setFromUnitVectors(up, there.normalize())
      ob.scale.set(radius, half, radius)
      ob.updateMatrix()
      this.mesh.setMatrixAt(n++, ob.matrix)
    }
    this.mesh.count = n
    this.mesh.visible = n > 0
    if (!n) return
    const attr = this.mesh.instanceMatrix
    attr.clearUpdateRanges()
    attr.addUpdateRange(0, 16 * n)
    attr.needsUpdate = true
  }
}
