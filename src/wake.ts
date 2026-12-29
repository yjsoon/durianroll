import * as T from 'three'
import { bounds, ring, type Game, type Overview } from './game'
import { clamp, inPoly } from './geo'

function shoreline(a: number[]) {
  const { x, z, w, d } = bounds(a),
    polygon = ring(a)
  return (u: number, v: number) =>
    Math.abs(u - x) <= w * 0.5 && Math.abs(v - z) <= d * 0.5 && inPoly(u, v, polygon)
}
// Surface rings use the same coast polygons that are removed in island mode.
export class Wake {
  water
  land
  root = new T.Group()
  rings: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>[] = []
  drops = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({ color: 0xe8fdf2 }), 24)
  sample = new T.Object3D()
  constructor(data: Overview) {
    this.land = data.land.map(shoreline)
    this.water = data.water.map(shoreline)
    for (let i = 0; i < 3; i++) {
      const m = new T.Mesh(
        new T.RingGeometry(0.474, 0.5, 48),
        new T.MeshBasicMaterial({
          color: 0xe8fdff,
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      )
      m.rotation.x = -Math.PI / 2
      this.root.add(m)
      this.rings.push(m)
    }
    this.drops.frustumCulled = false
    this.root.visible = false
    this.root.add(this.drops)
  }
  update(g: Game, y: number, t: number) {
    const { x, z, visual: d } = g
    // A road can bridge an otherwise continuous canal.
    const wet =
      !g.won &&
      !g.indoors &&
      g.showcase <= 0 &&
      (d >= 68 || !g.passages.has(x, z)) &&
      (!this.land.some((contains, i) => !g.taken.has('i' + i) && contains(x, z)) ||
        this.water.some((contains) => contains(x, z)))
    this.root.visible = wet
    if (!wet) return false
    this.root.position.set(x, y + Math.max(0.024, 0.0033 * d), z)
    this.root.scale.setScalar(d)
    this.root.rotation.y = Math.atan2(g.vx, g.vz)
    const speed = clamp(Math.hypot(g.vx, g.vz) / Math.max(1, d * 0.39), 0, 1)
    for (let i = 0; i < 3; i++) {
      const age = (t * 1.02 + i / 3) % 1
      const m = this.rings[i]
      m.scale.setScalar(0.39 + age * (0.96 + speed * 0.39))
      m.position.z = -age * speed * 0.72
      m.material.opacity = 0.83 * (1 - age ** 2)
      m.visible = age < 0.95
    }
    this.drops.visible = speed > 0.08
    if (!this.drops.visible) return true
    const ob = this.sample
    for (let i = 0; i < 24; i++) {
      const age = (i * 0.37 + t * 1.32) % 1
      const a = i % 2 ? 1 : -1
      ob.position.set(
        a * (0.26 + age * (0.26 + 0.13 * Math.sin(i * 1.76))),
        0.025 + age * (1 - age) * (0.44 + 0.32 * Math.cos(i * 2.532)),
        -age * 0.93 + 0.09,
      )
      const r = 0.038 * (1 - age) * speed
      ob.scale.set(r, r * 1.8, r)
      ob.rotation.set(0, i, 0.67 * a)
      ob.updateMatrix()
      this.drops.setMatrixAt(i, ob.matrix)
    }
    this.drops.instanceMatrix.needsUpdate = true
    return true
  }
}
