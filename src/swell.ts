// Local response to the fruit and the prevailing swell. Only the view
// samples these waves. The chart, contacts and shipping lanes stay fixed.
import { clamp, smooth } from './geo'
import { buoy, type PortItem } from './harbour'
import type { Game } from './game'
import { Foam } from './foam'

const interval = 0.1,
  life = 1.8
const sample = () => ({ x: 0, z: 0, d: 0, speed: 0, at: -10 })

export class Swell {
  private history = Array.from({ length: Math.ceil(life / interval) + 1 }, sample)
  private last = sample()
  private cursor = 0
  private next = 0
  private count = 0
  private clock = 0
  private mark = new Foam()
  mesh = this.mark.mesh
  // Scratch values for one local X-forward hull, reused by the draw batch.
  pitch = 0
  roll = 0
  heave = 0
  surge = 0

  constructor() {
    this.mesh.name = 'Harbour wash'
    this.mesh.renderOrder = 2
  }

  begin(g: Game, clock: number) {
    this.mark.begin()
    this.clock = clock
    const { x, z, visual: d, streetTime: t } = g
    const last = this.last
    const dt = t - last.at
    // A mooring keeps rocking for a little while after the player passes.
    // Sample in game seconds, including when the renderer skips a frame.
    const speed = g.waterContact && !g.cableRide && !g.sea ? g.waterSpeed : 0
    if (
      dt < 0 ||
      dt > 0.5 ||
      (x - last.x) ** 2 + (z - last.z) ** 2 > Math.max(5, 3 * d + 1.5 * dt * Math.hypot(g.vx, g.vz)) ** 2
    ) {
      this.count = 0
      this.next = t
      last.speed = 0
    }
    while (t >= this.next) {
      if (speed > 0.03) {
        const q = this.history[this.cursor]
        const f = dt > 0 && last.speed ? (t - this.next) / dt : 0
        q.x = x + f * (last.x - x)
        q.z = z + f * (last.z - z)
        q.d = d + f * (last.d - d)
        q.speed = speed + f * (last.speed - speed)
        q.at = this.next
        this.cursor = (this.cursor + 1) % this.history.length
        this.count = Math.min(this.history.length, this.count + 1)
      }
      this.next += interval
    }
    last.x = x
    last.z = z
    last.d = d
    last.speed = speed
    last.at = t
  }

  pose(it: PortItem, g: Game, ratio: number) {
    const { length: l, width: w, yaw } = it
    const mark = it.k === buoy,
      ferry = it.idx === 8,
      mobility = mark ? 1 : clamp(36 / l, 0.13, 1)
    const t = this.clock
    const slow = t * (0.89 + 1.04 * mobility) + it.x * 0.031 + it.z * 0.023
    const short = t * (1.56 + 1.2 * mobility) + it.paint * 1.172 - it.x * 0.033
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    let heave = 0,
      roll = 0,
      pitch = 0,
      energy = 0
    // A pressure pulse travels out from each recent wet sample. Use the
    // closest point along the keel, not the vessel's distant centre.
    for (let j = 0; j < this.count; j++) {
      const q = this.history[(this.cursor + this.history.length - 1 - j) % this.history.length]
      const age = g.streetTime - q.at
      if (age > life) break
      const dx = q.x - it.x,
        dz = q.z - it.z
      const along = c * dx - s * dz,
        across = s * dx + c * dz
      const distance = Math.max(0, Math.hypot(Math.max(0, Math.abs(along) - 0.38 * l), across) - 0.48 * w)
      const reach = 3.7 * q.d
      if (distance >= reach) continue
      const phase = age - Math.max(0, distance - 0.48 * q.d) / (3 * q.d)
      if (phase <= 0) continue
      const strength =
        (q.speed * smooth(reach, 0, distance) * smooth(life, 0, age) * Math.min(1, q.d / (0.55 * w))) / 5
      const pulse = Math.sin(phase * (6.4 + 2.6 * mobility)) * strength
      const side = clamp(across / (0.5 * w), -1, 1)
      energy += strength
      heave += pulse
      roll -= side * pulse
      pitch += clamp(along / (0.42 * l), -1, 1) * pulse
    }
    const hit = g.elapsed - g.lastHit
    if (g.lastImpact?.id === it.id && hit >= 0 && hit < life) {
      const impulse = g.hitPower * Math.sin(hit * 9) * Math.exp(-hit * 2.3)
      roll -= (s * g.hitX + c * g.hitZ) * impulse
      pitch += (c * g.hitX - s * g.hitZ) * impulse
      heave -= impulse * 0.5
      energy += Math.abs(impulse)
    }

    const gain = mark || it.moving ? 1 : smooth(5.4, 3.8, ratio)
    this.surge = Math.min(1, energy) * gain
    this.heave =
      gain *
      ((mark ? 0.11 : 0.14) * Math.sin(slow) +
        0.047 * Math.sin(short) +
        (mark ? 0.22 : 0.32) * clamp(heave, -1, 1))
    this.roll =
      gain *
      (mark ? 0.095 : 0.047 * mobility) *
      (Math.cos(slow) + 0.32 * Math.sin(short) + 2 * clamp(roll, -1, 1))
    this.pitch =
      gain *
      (mark ? 0.066 : (ferry ? 0.019 : 0.015) * mobility) *
      (Math.sin(short) + 0.31 * Math.cos(slow) + 1.85 * clamp(pitch, -1, 1))
  }

  buoy(it: PortItem, y: number, ratio: number) {
    if (ratio > 16) return
    const t = this.clock,
      pulse = (0.56 * t + it.paint * 0.371) % 1
    this.mark.ring(it.x, y, it.z, 1.53 + 0.073 * Math.sin(t * 3 + it.paint), 0.114, 0.65, t, true)
    this.mark.ring(
      it.x,
      y,
      it.z,
      1.61 + pulse * (1.24 + this.surge * 1.72),
      0.084 + this.surge * 0.1,
      (0.42 + 0.39 * this.surge) * (1 - pulse),
      it.paint,
      true,
    )
  }

  hull(it: PortItem, y: number, ratio: number) {
    const moving = !!it.moving
    if (ratio > (moving ? 98 : 3.7)) return
    const t = this.clock,
      l = it.length,
      w = it.width,
      c = Math.cos(it.yaw),
      s = Math.sin(it.yaw)
    // Longitudinal coordinates are in vessel lengths, lateral ones in beams.
    const band = (
      u: number,
      v: number,
      a: number,
      b: number,
      left: number,
      right: number,
      opacity: number,
      rim: boolean,
      crest = 0,
    ) => {
      this.mark.band(
        it.x + c * l * u + s * w * v,
        y + crest,
        it.z - s * l * u + c * w * v,
        0,
        0,
        s * w * left,
        c * w * left,
        it.x + c * l * a + s * w * b,
        y,
        it.z - s * l * a + c * w * b,
        0,
        0,
        s * w * right,
        c * w * right,
        opacity,
        rim,
      )
    }
    const detail = ratio < 6
    const ferry = it.idx === 8
    for (let sign = -1; sign <= 1; sign += 2) {
      if (detail) {
        for (let j = 0; j < 7; j++) {
          const u = 0.33 - j * 0.112
          const phase = 3.2 * t + it.paint + sign * j * 1.52
          const b = sign * (0.486 + 0.023 * Math.cos(phase))
          const f = (0.048 + 0.039 * Math.sin(phase) + 0.096 * this.surge) * sign
          band(u, b, u - 0.113, b - f * 0.15, f, 0, 0.37 + this.surge * 0.47, true)
        }
      }
      if (!moving) continue
      // Allow the bow wash to break as it peels off the hull.
      const tip = (ferry ? 0.39 : 0.16) * sign
      band(0.45, tip, -0.48, 0.88 * sign, sign * 0.043, sign * 0.23, 0.44, false)
      band(-0.43, 0.22 * sign, -1.36, 0.04 * sign, 0.249 * sign, 0.48 * sign, 0.29, false)
      if (!detail) {
        band(-0.47, 0.88 * sign, -1.21, 1.68 * sign, 0.17 * sign, 0, 0.52, true)
        continue
      }
      const chop = Math.sin(t * 4.42 + it.paint + sign)
      const crest = (0.071 + chop * 0.016) * Math.min(13, w)
      band(0.42, tip, 0.27, 0.54 * sign, sign * 0.06, sign * 0.18, 0.95, true, crest)
      band(0.34, 0.52 * sign, 0.03, 0.72 * sign, (0.19 + 0.04 * chop) * sign, 0, 0.81, true, crest * 0.4)
      // Twin propeller churn. Make the foamy crests travel astern at
      // approximately the vessel's speed rather than stretch with the hull.
      const flow = (t * (ferry ? 11.5 : 6.55)) / l + 0.0171 * it.paint
      for (let j = 0; j < 11; j++) {
        const f = (flow + j / 11) % 1
        const pulse = Math.sin(j * 1.86 + t * 1.9 + sign * 2.77)
        const u = -0.42 - 1.11 * f
        const z = (0.24 + 0.083 * pulse + f * 0.12) * sign
        const thickness = (0.19 + 0.047 * pulse) * sign
        const opacity = (1 - f * f) * 0.89
        // Narrow ends keep the churn soft when viewed close to sea level.
        band(u, z + thickness * 0.3, u - 0.074, z, 0, thickness, opacity * 0.89, true)
        band(u - 0.074, z, u - 0.166, z + thickness * 0.32, thickness, 0, opacity * 0.88, true)
        band(u - 0.046, z, u - 0.174, z - thickness * 0.1, -thickness, 0, opacity * 0.53, false)
        const off = (0.79 + f * 0.99 + 0.059 * pulse) * sign
        band(u, off, u - 0.051, off + 0.09 * sign, 0, thickness * 0.73, opacity * 0.89, true)
        band(
          u - 0.051,
          off + 0.09 * sign,
          u - 0.123,
          off + 0.153 * sign,
          thickness * 0.73,
          0,
          opacity * 0.82,
          true,
        )
      }
    }
  }

  end() {
    this.mark.end()
    this.mesh.geometry.userData.positionLength = 2 * this.mesh.geometry.drawRange.count
  }
}
