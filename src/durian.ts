import * as T from 'three'
import { Art, gem, pipe } from './art'
import { mulberry } from './geo'
const V = T.Vector3

// The dual of an icosphere gives every thorn its own irregular pentagon or
// hexagon. All neighbours share the same crease, including at the poles.
export function husk(hero: boolean, face: boolean) {
  const lattice = new T.IcosahedronGeometry(1, hero ? 3 : 1)
  const vertices = lattice.attributes.position
  const cells = new Map<string, { dir: T.Vector3; base: T.Vector3[] }>()
  const rand = mulberry(9094),
    art = new Art()
  const v = (idx: number) => new V().fromBufferAttribute(vertices, idx)
  const place = (u: T.Vector3, h = 0) => {
    const yaw = Math.atan2(u.x, u.z)
    const lobes = 0.012 * Math.sin(5 * yaw + u.y * 0.6) * (1 - u.y * u.y)
    const r = 0.413 + lobes + h
    return new V(u.x * r * (1 - u.y * 0.047), u.y * r * 1.04, u.z * r * (1 - u.y * 0.047))
  }
  for (let i = 0; i < vertices.count; i += 3) {
    const a = v(i),
      b = v(i + 1),
      c = v(i + 2)
    const mid = place(a.clone().add(b).add(c).normalize(), rand() * 0.012)
    for (const dir of [a, b, c]) {
      const key = dir
        .toArray()
        .map((a) => Math.round(a * 1000))
        .join(',')
      if (!cells.has(key)) cells.set(key, { dir, base: [] })
      cells.get(key)!.base.push(mid)
    }
  }
  const tri = (a: T.Vector3, b: T.Vector3, c: T.Vector3, base: number, tint: number) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    const start = art.p.length / 3
    if (n.dot(a) < 0) n.negate()
    for (const point of [a, b, c]) {
      art.p.push(...point.toArray())
      art.n.push(...n.toArray())
      const col = new T.Color(base).lerp(new T.Color(tint), point === c ? 1 : 0.22)
      art.c.push(col.r, col.g, col.b)
    }
    art.i.push(start, start + 1, start + 2)
  }
  for (const { dir, base } of cells.values()) {
    const ux = new V(0, Math.abs(dir.y) > 0.96 ? 0 : 1, Math.abs(dir.y) > 0.96 ? 1 : 0)
      .cross(dir)
      .normalize()
    const uy = dir.clone().cross(ux)
    base.sort((a, b) => Math.atan2(a.dot(uy), a.dot(ux)) - Math.atan2(b.dot(uy), b.dot(ux)))
    const cheek = face && dir.z > 0.62 && Math.hypot(dir.x, dir.y * 1.38) < 0.79
    const tip = place(dir, cheek ? 0.008 : 0.069 + 0.047 * rand())
    tip.x += rand() * 0.021 - 0.01
    tip.y += rand() * 0.025 - 0.018
    const level = rand() + dir.y * 0.5
    const baseTone = level < 0.11 ? 0x397331 : level < 0.5 ? 0x589122 : 0x85a724
    const tipTone = level < 0.11 ? 0xaac42b : level < 0.5 ? 0xd8dd38 : 0xffdf4c
    for (let i = 0; i < base.length; i++) {
      const a = base[i],
        b = base[(i + 1) % base.length]
      tri(a, b, tip, baseTone, tipTone)
    }
  }
  lattice.dispose()
  const stem = new T.CylinderGeometry(0.036, 0.066, 0.17, 9)
  art.add(stem, 0x81512a, 0.012, 0.488, 0, 1, 1, 1, 0, -0.2)
  art.add(pipe, 0x59331b, 0.062, 0.617, 0, 0.084, 0.164, 0.087, 0, -0.478)
  art.add(pipe, 0xa36a30, 0.066, 0.625, 0.004, 0.086, 0.139, 0.089, 0, -0.478)
  art.add(pipe, 0xf5c56d, 0.104, 0.697, 0.004, 0.069, 0.014, 0.07, 0, -0.478)
  if (hero) {
    // Folded leaf along the stem.
    const root = new V(0.05, 0.591, 0.013),
      tip = new V(-0.307, 0.62, 0.037),
      mid = new V(-0.106, 0.667, 0.036)
    for (const side of [-1, 1]) {
      const edge = new V(-0.121, 0.627 + side * 0.072, 0.045 - side * 0.075)
      tri(root, mid, edge, side === 1 ? 0x399346 : 0x166335, 0x6ab52a)
      tri(mid, tip, edge, side === 1 ? 0x70d338 : 0x18853a, 0x3eb33b)
    }
    art.add(pipe, 0xd4e976, -0.029, 0.632, 0.033, 0.009, 0.17, 0.01, 0, 1.16)
  }
  return art.geo()
}
export function durian() {
  const group = new T.Group(),
    fruit = new T.Group()
  const a = new Art(),
    eyes = new Art()
  a.add(husk(true, true), 0xffffff, 0, 0, 0)
  a.add(new T.SphereGeometry(0.5, 36, 22), 0xfbed64, 0, 0, 0.346, 0.666, 0.474, 0.25)
  for (const sign of [-1, 1]) {
    a.sphere(0xff8d51, sign * 0.218, -0.063, 0.44, 0.099, 0.043, 0.023)
    eyes.sphere(0x262536, sign * 0.152, 0.016, 0.466, 0.077, 0.106, 0.04)
    eyes.sphere(0xfff7d6, sign * 0.152 - 0.009, 0.038, 0.485, 0.023, 0.026, 0.012)
  }
  // The mouth opens when the newest pickup lands. Model the tongue and
  // eye highlights separately so the face continues to read at city scale.
  const smile = new Art()
  smile.sphere(0x4d2829, 0, 0, 0, 0.114, 0.087, 0.018)
  smile.sphere(0xff8160, 0.002, -0.019, 0.008, 0.074, 0.035, 0.009)
  const mouth = smile.mesh(false)
  mouth.position.set(0, -0.064, 0.478)
  mouth.name = 'chomp'
  mouth.scale.y = 0.32
  const glints = new Art()
  for (const sign of [-1, 1]) {
    const x = sign * 0.152 - 0.007
    glints.add(gem, 0xfff5c7, x, 0.022, 0.49, 0.018, 0.06, 0.009)
    glints.add(gem, 0xfff5c7, x, 0.022, 0.49, 0.053, 0.018, 0.009)
    glints.sphere(0xffffff, x + 0.018, -0.006, 0.489, 0.015)
  }
  const stars = glints.mesh(false)
  stars.name = 'joy'
  stars.visible = false
  const main = a.mesh()
  fruit.rotation.set(-0.19, -(Math.PI - 0.662), 0.064, 'YXZ')
  const expression = eyes.mesh(false)
  expression.name = 'blink'
  fruit.add(main, expression, mouth, stars)
  group.add(fruit)
  return group
}
