import * as T from 'three'
import { smooth } from '../../geo'
import { aircraft } from './field'
import { departure, flights, type Trail } from './trail'

// A compressed, fictional 33-second circuit. Times are relative to passing
// the spotter. Interpolate positions AND tangents so skipped frames and a
// late visit see the same attitude. Nothing is integrated from the last draw.
const runway = -34
const paint = -0.018
const roll = 7.7,
  touchdown = 27.5 - roll
const taxi = 9 * roll
type Key = [time: number, x: number, z: number, dx: number, dz: number, up: number, dy: number]
const circuits = flights.map((f): Key[] => {
  const stop = f.x - 3.5 * f.speed
  return [
    [2, f.x + 2 * f.speed, runway, f.speed, 0, 3.45 * f.speed * 0.17, f.speed * 0.17],
    [6, 137, -94, 6, -36, 34, 4],
    [9, 65, -192, -41, -6, 42, 0],
    [13, stop - 92, -166, -39, 21, 28, -5],
    [16, stop - 143, -60, 12, 28, 11.8, -4],
    [18, stop - taxi - 33, runway, 19, 0, 4.5, -2.9],
    [touchdown, stop - taxi, runway, 18, 0, 0, 0],
  ]
})

export function flightPosition(i: number, time: number) {
  const f = flights[i]
  const { t, x: takeoffX, pitch: rotation, y: climb } = departure(i, ((time % 33) + 33) % 33)
  let x = takeoffX,
    z = runway,
    lift = climb,
    pitch = rotation,
    yaw = 0,
    bank = 0
  if (t > 2 && t < touchdown) {
    const keys = circuits[i]
    let j = 1
    while (t > keys[j][0]) j++
    const a = keys[j - 1],
      b = keys[j],
      span = b[0] - a[0],
      u = (t - a[0]) / span,
      v = 1 - u
    const position = (n: 1 | 2 | 5, speed: 3 | 4 | 6) =>
      a[n] + (b[n] - a[n]) * u * u * (3 - 2 * u) + span * u * v * (v * a[speed] - u * b[speed])
    const tangent = (n: 1 | 2, speed: 3 | 4) =>
      ((b[n] - a[n]) * 6 * u * v) / span + v * (1 - 3 * u) * a[speed] + u * (3 * u - 2) * b[speed]
    x = position(1, 3)
    z = position(2, 4)
    lift = Math.max(0, position(5, 6))
    yaw = Math.atan2(-tangent(2, 4), tangent(1, 3))
    bank =
      -(0.35 + i * 0.03) *
      (smooth(2, 4.3, t) - smooth(7.3, 9.5, t) + smooth(12, 14.2, t) - smooth(16.1, 18, t))
    pitch = 0.17 - 0.26 * smooth(4.5, 13.7, t) + 0.19 * smooth(18.1, 19.7, t)
  } else if (t >= touchdown) {
    // Ease to a stop. The lateral taxi arc is parameterised by distance,
    // so the nose straightens even as the wheels slow to a standstill.
    const u = 1 - ((27.5 - t) / roll) ** 2
    x = f.x - 3.5 * f.speed - taxi * (1 - u)
    z = runway - 3.7 * Math.sin(Math.PI * u) ** 2
    yaw = Math.atan((3.7 * Math.PI * Math.sin(2 * Math.PI * u)) / taxi)
    pitch = 0.1 * (1 - smooth(touchdown, touchdown + 1.1, t))
    lift = 0
  }
  // The low-poly main tyre contact points are 0.07 lengths aft of
  // the origin and 0.123 below. Rotate the nose around them.
  const pivot = (0.07 * Math.sin(pitch) - 0.123 * (1 - Math.cos(pitch))) * (1 - smooth(0, 0.65, lift))
  const y = paint + (0.123 + pivot) * f.size + lift
  const gear = i === 1 ? 1 : 1 - smooth(1.25, 2.8, t) + smooth(15.2, 16.8, t)
  return { x, y, z, yaw, pitch, bank, lift, gear, t }
}

type Pose = ReturnType<typeof flightPosition>

// One flat, projected cutout per aircraft. The swept jet and straight
// wings cast different silhouettes, including on the portable renderer.
function shadow(i: number) {
  const tip = i === 2 ? -0.21 : 0
  const outline = [
    [0.5, 0],
    [0.41, 0.05],
    [0.11, 0.058],
    [tip + 0.056, 0.54],
    [tip - 0.04, 0.54],
    [-0.106, 0.058],
    [-0.27, 0.055],
    [-0.4, 0.026],
    [-0.41, 0.205],
    [-0.5, 0.205],
    [-0.48, 0.012],
    [-0.5, 0],
  ]
  const shape = new T.Shape()
  shape.moveTo(0.5, 0)
  for (const [x, z] of outline.slice(1)) shape.lineTo(x, z)
  for (const [x, z] of outline.slice(1, -1).reverse()) shape.lineTo(x, -z)
  const mesh = new T.Mesh(
    new T.ShapeGeometry(shape).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0x223448,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  mesh.name = 'Runway shadow'
  mesh.material.forceSinglePass = true
  return mesh
}

type Plane = ReturnType<typeof aircraft>
function setPlane(plane: Plane, p: Pose, time: number, steady: boolean) {
  const { group, wheels, blades } = plane
  group.position.set(p.x, p.y, p.z)
  group.rotation.set(p.bank, p.yaw, p.pitch, 'YZX')
  wheels.visible = p.gear > 0.005
  wheels.position.y = 0.092 * (1 - p.gear)
  for (const blade of blades) blade.rotation.x = time * (steady ? 1 : blades.length === 1 ? 24 : 19.6)
}

// Trainers fly a staggered V and peel away. Start and end beyond the fog
// instead of popping into view when the last stamp lands.
function salute(i: number, age: number) {
  const side = i - 1,
    wing = Math.abs(side),
    t = age - 4.8
  const x = t * 46 - 12 * wing,
    turn = smooth(0, 2.8, t)
  const y = 12.45 - side * 0.2 + Math.max(0, t) ** 2 * 1.3
  const z = -46 - side * (11.5 + turn * 5)
  const u = Math.min(1, Math.max(0, t / 2.8))
  const yaw = Math.atan((side * 30 * u * (1 - u)) / (2.8 * 46))
  const pitch = Math.atan((2.6 * Math.max(0, t)) / 46)
  const bank = -side * Math.sin(Math.PI * turn) * 0.49
  return { x, y, z, t, gear: 0, lift: y, yaw, pitch, bank }
}

// The formation shares one trainer's geometry and materials. Only the
// propellers and poses need independent transforms.
function copyTrainer(source: Plane): Plane {
  const group = source.group.clone()
  const copy = <M extends T.Object3D>(o: M) => group.children[source.group.children.indexOf(o)] as M
  return { group, wheels: copy(source.wheels), blades: source.blades.map(copy) }
}

const samples = 14
function ribbons() {
  const geometry = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(3 * 2 * (samples + 1) * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  const colour: number[] = [],
    triangles: number[] = []
  for (const f of flights) {
    const c = new T.Color(f.colour)
    for (let j = 0; j <= samples; j++) {
      const k = colour.length / 4
      for (let side = 0; side < 2; side++) colour.push(c.r, c.g, c.b, 0.94 * (1 - j / samples) ** 1.25)
      if (j < samples) triangles.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    }
  }
  geometry.setAttribute('position', position).setAttribute('color', new T.Float32BufferAttribute(colour, 4))
  geometry.setIndex(triangles)
  const mesh = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false }),
  )
  mesh.material.forceSinglePass = true
  // The lite renderer also culls by geometry bounds. A cached sphere at
  // the initial (offscreen) position would hide the entire flypast.
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 56)
  mesh.name = 'Formation ribbons'
  return mesh
}

export class Airshow {
  private planes = flights.map((_, i) => aircraft(i))
  private shadows = flights.map((_, i) => shadow(i))
  private salute = flights.map(() => copyTrainer(this.planes[1]))
  private ribbons = ribbons()

  constructor(scene: T.Scene) {
    for (const [i, plane] of this.planes.entries()) {
      plane.group.name = flights[i].name
      const trainer = this.salute[i].group
      trainer.name = 'Salute ' + flights[i].gate
      trainer.visible = false
      scene.add(plane.group, this.shadows[i], trainer)
    }
    this.ribbons.visible = false
    scene.add(this.ribbons)
  }

  update(g: Trail) {
    const t = g.streetTime,
      age = t - g.finished
    const show = t >= g.finished && t < g.finished + 11.5
    this.ribbons.visible = show
    const pos = this.ribbons.geometry.getAttribute('position')
    for (const [i, plane] of this.planes.entries()) {
      const p = flightPosition(i, t)
      setPlane(plane, p, t, g.steady)
      const shade = this.shadows[i]
      const size = flights[i].size
      shade.material.opacity = 0.39 * (1 - smooth(0, 28, p.lift)) * (1 - smooth(156, 181, Math.abs(p.x)))
      shade.visible = shade.material.opacity > 0.005
      if (shade.visible) {
        shade.position.set(p.x + (p.y * 38) / 65, -0.009, p.z - (p.y * 32) / 65)
        shade.rotation.y = p.yaw
        shade.scale.set(size * Math.cos(p.pitch), 1, size * Math.cos(p.bank))
      }
      const trainer = this.salute[i]
      trainer.group.visible = show
      if (!show) continue
      setPlane(trainer, salute(i, age), t, g.steady)
      for (let j = 0; j <= samples; j++) {
        const k = (i * (samples + 1) + j) * 2,
          q = j / samples
        const a = salute(i, age - q * 1.35)
        const y = a.y + 0.32 - 4.6 * Math.sin(a.pitch)
        const w = 0.23 + q * 0.54
        pos.setXYZ(k, a.x - 4.6, y - w, a.z + w * 0.5)
        pos.setXYZ(k + 1, a.x - 4.6, y + w, a.z - w * 0.5)
      }
    }
    if (show) {
      this.ribbons.geometry.boundingSphere!.center.copy(this.salute[1].group.position)
      this.ribbons.geometry.boundingSphere!.center.x -= 42
      pos.needsUpdate = true
    }
  }
}
