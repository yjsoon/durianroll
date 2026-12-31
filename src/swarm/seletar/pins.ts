import * as T from 'three'
import { gold, ink, white } from '../../art'
import { Body, type P } from '../../coachwork'
import { clearSeat } from '../../cargo'
import { smooth } from '../../geo'
import { flights, type Trail } from './trail'

// A pin is one mesh, including the short brass post that reaches through
// the spikes to the peel. Keep the wings broad and the liveries bold at
// the scale of a toy. +X runs from tail to nose and +Y faces outwards.
function plane(i: number) {
  const { colour } = flights[i], jet = i === 2, trainer = i === 1
  const a = new Body()
  const ring = (x: number, h: number, r: number, z = 0): P[] => [
    [x, h + r, z], [x, h + r * 0.5, z - r], [x, h - r * 0.5, z - r],
    [x, h - r, z], [x, h - r * 0.5, z + r], [x, h + r * 0.5, z + r],
  ]
  const nose = trainer ? 0.39 : 0.5
  const tail = ring(-0.49, 0.04, 0.026), mid = ring(-0.22, 0, 0.094)
  const cabin = ring(nose - 0.19, 0, 0.099), tip = ring(nose, -0.018, trainer ? 0.05 : 0.028)
  a.connect(tail, mid, colour)
  a.connect(mid, cabin, [white, colour, colour, colour, colour, white])
  a.connect(cabin, tip, trainer ? colour : [ink, white, colour, colour, white, ink])
  a.face(colour, ...tip)
  a.face(colour, ...tail.reverse())
  // Enamel badge back, connecting pin and socket under the fuselage.
  a.tube([0, -0.43, 0], [0, -0.05, 0], 0.047, gold, 6)
  a.tube([0, -0.258, 0], [0, -0.186, 0], 0.116, gold, 8, true)
  // Each pair of wing stations includes leading and trailing edges.
  const section = (x: number, y: number, z: number, chord: number, h: number): P[] => [
    [x - chord, y, z], [x, y + h, z], [x + chord, y, z], [x, y - h, z],
  ]
  for (const s of [-1, 1]) {
    const y = jet || trainer ? -0.047 : 0.056
    const root = section(0.02, y, 0, 0.161, 0.043)
    const edge = section(jet ? -0.175 : 0, y + 0.038, 0.416 * s, jet ? 0.077 : 0.1, 0.035)
    const end = section(jet ? -0.24 : -0.015, y + (jet ? 0.117 : 0.042), 0.54 * s, 0.064, 0.019)
    a.connect(root, edge, trainer ? [white, colour, colour, colour] : [colour, white, white, colour])
    a.connect(edge, end, trainer ? [ink, white, white, ink] : colour)
    a.face(colour, ...end)
    const h = jet ? 0.259 : 0.074
    a.connect(section(-0.39, h, 0, 0.096, 0.025), section(-0.454, h + 0.02, s * 0.206, 0.044, 0.01), trainer ? white : colour)
    if (!trainer) {
      for (let j = 0; j < 4; j++)
        a.rect((x, v) => [x, v, s * 0.101], ink, 0.207 - j * 0.094, 0.014, 0.052, 0.057)
      const x = jet ? -0.21 : 0.077, z = s * (jet ? 0.138 : 0.244), level = jet ? 0.071 : -0.006
      const front = ring(x + 0.112, level, 0.063, z)
      const rear = ring(x - 0.121, level, 0.047, z)
      a.connect(rear, front, jet ? white : colour)
      a.face(ink, ...front)
      a.face(ink, ...rear.reverse())
      if (!jet) propeller(0.223, z, s * 0.51)
    }
  }
  a.face(colour, [-0.48, 0.048, 0], [-0.26, 0.048, 0], [-0.38, 0.266, 0], [-0.49, 0.266, 0])
  a.box(gold, -0.424, 0.204, 0, 0.132, 0.046, 0.014)
  function propeller(x: number, z: number, angle: number) {
    for (const turn of [0, Math.PI / 2])
      a.box(ink, x, 0, z, 0.025, 0.325, 0.037, 0, 0, angle + turn)
    a.box(gold, x + 0.003, 0, z, 0.11, 0.07, 0.07)
  }
  if (trainer) {
    // Raised bubble canopy, one nose propeller and a red low wing.
    const lip = ring(-0.182, 0.068, 0.033), top = ring(0.016, 0.098, 0.091)
    a.connect(lip, top, ink)
    a.connect(top, ring(0.217, 0.068, 0.026), [0x4abbdc, ink, ink, ink, ink, 0x4abbdc])
    propeller(0.433, 0, 0.68)
  }
  const pin = a.mesh(false)
  pin.geometry.translate(0, 0.347, 0)
  pin.name = flights[i].name + ' pin'
  return pin
}

const span = 0.484

export class Pins {
  private readonly attached: T.Mesh[] = []
  private readonly packed: T.Object3D[] = []

  constructor(private readonly shell: T.Group) {}

  // Pins occupy real seats and participate in ground contact but stay
  // outside the list of items that may shrink or be replaced by pickups.
  pack(cargo: T.Object3D[]) {
    if (!this.attached.length) return cargo
    const list = this.packed
    list.length = 0
    for (const p of cargo) list.push(p)
    for (const p of this.attached) list.push(p)
    return list
  }

  private attach(i: number, g: Trail, cargo: T.Object3D[], camera: T.Camera) {
    // Pick an open shoulder currently visible from the camera. Only do
    // this once. Once pinned, the plane rolls rigidly with the shell.
    const taken = this.pack(cargo), local = this.shell.quaternion.clone().invert()
    const eye = camera.position.clone().sub(this.shell.position).normalize().applyQuaternion(local)
    const right = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).applyQuaternion(local)
    const high = new T.Vector3().crossVectors(eye, right).normalize()
    const seat = new T.Vector3(), dir = new T.Vector3()
    let best = -Infinity
    for (let j = 0; j < 80; j++) {
      const a = j * 2.39996323
      dir.copy(eye).multiplyScalar(0.36 + (j % 7) * 0.095)
        .addScaledVector(high, Math.sin(a)).addScaledVector(right, Math.cos(a)).normalize()
      if (!clearSeat(dir, span)) continue
      let gap = 1
      for (const p of taken) {
        const size = span + p.userData.original
        gap = Math.min(gap, (1 - dir.dot(p.userData.direction)) / (size * size))
      }
      const score = gap + high.dot(dir) * 0.47 + eye.dot(dir) * 0.44
      if (score > best) {
        best = score
        seat.copy(dir)
      }
    }
    const pin = plane(i)
    // Cant the toy slightly, like a model on a display stand. The
    // wings and the nose are both legible as it pops onto the shell.
    const normal = seat.clone().lerp(eye, 0.42).normalize()
    const nose = right.addScaledVector(high, i === 1 ? -0.36 : 0.31).projectOnPlane(normal).normalize()
    pin.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(nose, normal, new T.Vector3().crossVectors(nose, normal)))
    pin.position.copy(seat).multiplyScalar(0.427)
    pin.userData = { index: i, at: g.streetTime, direction: seat, original: span }
    this.attached.push(pin)
    this.shell.add(pin)
  }

  update(g: Trail, cargo: T.Object3D[], camera: T.Camera) {
    if (g.spots.size > this.attached.length)
      for (const i of g.spots)
        if (!this.attached.some(p => p.userData.index === i)) this.attach(i, g, cargo, camera)
    for (const p of this.attached) {
      const age = g.streetTime - p.userData.at
      if (age >= 0.41 && p.scale.x === span) continue
      // The shell supplies g.d. Grow out from the base of the post,
      // then settle with a single overshoot. Respect steady camera mode.
      const size = g.steady ? 1 : 0.57 + 0.6 * smooth(0, 0.15, age) - 0.17 * smooth(0.15, 0.41, age)
      p.scale.setScalar(age >= 0.41 ? span : span * size)
    }
  }
}
