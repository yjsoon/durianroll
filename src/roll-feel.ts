import * as T from 'three'
import { clamp, smooth } from './geo'
import type { Game } from './game'

interface ContactLoad {
  spring: number
  tilt: number
}
const shape = new T.Matrix4()
const n = new T.Vector3()
// Rise very slightly over bulky objects as each one rolls under the shell.
// The world-space direction comes from the actual attached object's place
// on the rotating husk. Opposing loads cancel the sideways tilt.
export class Ride {
  private lift = 0
  private bank = 0
  private impact = -10
  private span = 0
  private x = 0
  private y = 0
  private z = 0
  private load: ContactLoad = { spring: 0, tilt: 0 }
  readonly burst = new T.Group()
  constructor() {
    // A handful of radial wedges, with a coloured edge rather than an
    // expensive glow pass. One transient draw. No flashing of the camera.
    const pos: number[] = [],
      rgb: number[] = []
    const ink = new T.Color(0xce5021),
      gold = new T.Color(0xffcd32),
      white = new T.Color(0xfffbdb)
    for (let i = 0; i < 11; i++) {
      const a = (i * Math.PI * 2) / 11
      const c = Math.cos(a),
        s = Math.sin(a),
        length = 0.84 + 0.26 * Math.sin(i * 5.12)
      for (let j = 0; j < 2; j++) {
        const tint = j ? (i % 2 ? gold : white) : ink
        const r = j ? 0.38 : 0.285,
          w = j ? 0.065 : 0.102
        for (const [dx, dy] of [
          [r, -w],
          [length * (j ? 0.902 : 1), 0],
          [r, w],
        ]) {
          pos.push(dx * c - dy * s, dx * s + dy * c, j * 0.008)
          rgb.push(tint.r, tint.g, tint.b)
        }
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geo.computeVertexNormals()
    const model = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
    model.name = 'Bump'
    this.burst.add(model)
    this.burst.visible = false
  }
  reset() {
    this.lift = this.bank = 0
    this.impact = -10
    this.burst.visible = false
  }
  sample(g: Game, shell: T.Group, objects: T.Object3D[], d: number, dt: number, wet: boolean) {
    let high = 0,
      tilt = 0
    const roll = g.moving ? g.traction.speed : Math.hypot(g.vx, g.vz) / d
    const speed =
      wet || g.sea || g.won || g.showcase > 0 || g.underBlock || g.underLink || g.carriage
        ? 0
        : smooth(0.02, 0.57, roll)
    const c = Math.cos(g.yaw),
      s = Math.sin(g.yaw)
    if (speed > 0)
      for (const o of objects) {
        const a = o.userData
        if (a.flying || !a.direction || a.original < 0.147) continue
        n.copy(a.direction).applyQuaternion(shell.quaternion)
        if (n.y > -0.801) continue
        const force =
          smooth(-0.801, -0.994, n.y) * Math.min(1, a.d / d) ** 0.61 * clamp((a.original - 0.115) * 5, 0, 1)
        high = Math.max(high, force)
        tilt += force * (c * n.x + s * n.z)
      }
    // Frame-rate independent compliance. Gently settle when reversing
    // or stopping, including the tall end of a car or a lamp post.
    const f = dt > 0 ? 1 - Math.exp(-dt * 22) : 0
    this.lift += (high * speed - this.lift) * f
    this.bank += (clamp(tilt * speed, -0.23, 0.23) - this.bank) * f
    this.load.spring = this.lift * 0.042
    this.load.tilt = this.bank * 0.24
    return this.load
  }
  shape(g: Game, shell: T.Group, d: number, pop: number, cam: T.Camera) {
    const age = g.elapsed - g.lastHit
    const hit = age >= 0 && age < 0.425 && g.hitPower > 0.18 && !!g.lastImpact
    const shock = hit ? Math.sin(22 * age) * Math.exp(-age * 7.8) * Math.min(1.18, g.hitPower) : 0
    shell.scale.setScalar(d * (1 + pop))
    const landing = g.traction.compress(g.elapsed)
    const charge = g.flick.fill,
      release = g.elapsed - g.flick.fired
    const anticipation =
      charge * 0.148 - (release >= 0 ? 0.123 * smooth(0.18, 0.027, release) * g.flick.power : 0)
    const load = clamp(
      anticipation + landing * 0.235 + g.traction.brake * 0.058 - g.traction.falling * 0.038,
      -0.105,
      0.19,
    )
    const squash = Math.abs(load) > 0.002 && !g.sea
    shell.matrixAutoUpdate = !hit && !squash
    shell.position.y += d * (this.load.spring + shock * 0.026)
    // The first column is always parallel to the ACTUAL contact, even
    // when the camera or the fruit turns. Do not scale in spinning axes.
    if (squash) {
      // Use world vertical even while the husk rotates. Compensate the
      // centre height so the contact patch never pops off the floor.
      shell.position.y -= load * d * 0.47
      shell.updateMatrix()
      const side = 1 / Math.sqrt(1 - load)
      shell.matrix
        .setPosition(0, 0, 0)
        .premultiply(shape.makeScale(side, 1 - load, side))
        .setPosition(shell.position)
      shell.matrixWorldNeedsUpdate = true
    }
    if (hit) {
      const { hitX: x, hitZ: z } = g
      const compress = -0.23 * shock,
        expand = 0.089 * shock
      const diag = compress - expand
      const co = diag * x * z
      shape.set(
        1 + expand + diag * x * x,
        0,
        co,
        0,
        0,
        1 + expand,
        0,
        0,
        co,
        0,
        1 + expand + diag * z * z,
        0,
        0,
        0,
        0,
        1,
      )
      if (!squash) shell.updateMatrix()
      shell.matrix.setPosition(0, 0, 0).premultiply(shape).setPosition(shell.position)
      shell.matrixWorldNeedsUpdate = true
      if (this.impact !== g.lastHit) {
        this.impact = g.lastHit
        this.span = d
        this.x = g.x - x * d * 0.482
        this.y = shell.position.y
        this.z = g.z - z * d * 0.482
      }
    }
    this.burst.visible = hit && age < 0.304 && g.hitPower >= 0.38 && !g.sea
    if (this.burst.visible) {
      const t = age / 0.304
      // Lift the ray tips above the contacting edge, on the shoulder
      // nearest the impact. Never render through a wall.
      const r = this.span
      this.burst.position.set(
        this.x + g.hitX * r * 0.15,
        this.y + r * (0.382 + 0.27 * t),
        this.z + g.hitZ * r * 0.15,
      )
      this.burst.quaternion.copy(cam.quaternion)
      this.burst.rotateZ(t * 0.42 + g.hitSide * 0.24)
      this.burst.scale.setScalar(r * (0.34 + 0.12 * g.hitPower) * Math.sin(Math.PI * Math.sqrt(t)))
    }
  }
}
