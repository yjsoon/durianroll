import * as T from 'three'
import type { Carriageway } from '../../expressways'
import type { Game } from '../../game'
import { growInstances } from '../../instance-storage'
import { level } from '../../road-level'
import type { Sightline } from '../../sightline'
import skipped from './skipped.json'

/** A lamp that the deck builder drew, by its distance along the road. */
export type Post = { road: Carriageway; at: number }
type Fitting = Post & { x: number; y: number; z: number; yaw: number }

// The painted lens of a deck lamp hangs this far inside the kerb and this
// far above the asphalt. express-art.ts draws it there.
const inset = 1.94,
  rise = 10.83
const along = 8.5,
  across = 5.85,
  lift = 0.13
const halo = 2
const reach = 6500

const ink = () =>
  // Normal blending matches LiteRenderer, which has no additive mode, and
  // lets fog fade the light into the haze together with its lamp.
  new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
const fixedInk = ink(),
  haloInk = ink()

/** Named roads across central Singapore, less lamps beside existing light. */
export function chosen({ road, at }: Post) {
  if (!road.arterial) return false
  const mid = road.point(road.length / 2)
  if (Math.hypot(mid.x, mid.z) > reach) return false
  return !(skipped as Record<string, number[]>)[road.id]?.includes(at)
}
export function fitting({ road, at }: Post): Fitting {
  const { x, z, yaw } = road.point(at, road.width(at) - inset)
  return { road, at, x, y: level(road, at) + rise, z, yaw }
}

/** Points of the pool: its centre, then two rings that stop at the kerbs. */
export function poolPoints({ road, at }: Post) {
  // A lamp at the very start of a road lights the first stretch of its deck,
  // so no pool hangs past the end.
  const mid = Math.max(along / 2, Math.min(road.length - along / 2, at))
  const long = Math.min(along, mid, road.length - mid)
  const half = Math.min(road.width(mid - long), road.width(mid), road.width(mid + long)),
    centre = half - inset
  const add = (r: number, k: number) => {
    const a = (k * Math.PI) / 6
    let side = across * Math.cos(a)
    const room = side > 0 ? half - centre : half + centre
    const f = r * Math.min(1, room / Math.abs(side || 1))
    side *= f
    const s = mid + long * Math.sin(a) * f,
      p = road.point(s, centre + side)
    return { x: p.x, y: level(road, s) + lift, z: p.z, alpha: 0.3 * Math.max(0, 1 - f * f) }
  }
  const out = [add(0, 0)]
  for (const r of [0.55, 1]) for (let k = 0; k < 12; k++) out.push(add(r, k))
  return out
}

const amber = new T.Color(0xffc98b),
  white = new T.Color(0xfffac6)
const cube = new T.BoxGeometry(1.25, 0.1, 0.52)

/** Pools on the asphalt and glowing lenses, in world metres. */
export function fixedGeometry(list: Fitting[]) {
  const p: number[] = [],
    c: number[] = [],
    index: number[] = []
  for (const f of list) {
    let b = p.length / 3
    for (const q of poolPoints(f)) {
      p.push(q.x, q.y, q.z)
      c.push(amber.r, amber.g, amber.b, q.alpha)
    }
    // LiteRenderer takes one alpha per face from its first corner, so start
    // each face at the inner ring.
    for (let k = 0; k < 12; k++) {
      const n = (k + 1) % 12,
        i = b + 1 + k,
        j = b + 1 + n
      index.push(b, i, j, i, i + 12, j, j, i + 12, j + 12)
    }
    b = p.length / 3
    const { position } = cube.attributes,
      cos = Math.cos(f.yaw),
      sin = Math.sin(f.yaw)
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i),
        v = position.getZ(i)
      p.push(f.x + u * cos - v * sin, f.y + position.getY(i), f.z + u * sin + v * cos)
      c.push(white.r, white.g, white.b, 1)
    }
    for (const i of cube.index!.array) index.push(b + i)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 4))
  g.setIndex(index)
  g.computeBoundingSphere()
  return g
}
function disc() {
  const p = [0, 0, 0],
    tint = new T.Color(0xffdb90),
    c = [tint.r, tint.g, tint.b, 0.5],
    index: number[] = []
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6
    p.push(halo * Math.cos(a), halo * Math.sin(a), 0)
    c.push(tint.r, tint.g, tint.b, 0)
    index.push(0, k + 1, ((k + 1) % 12) + 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 4))
  g.setIndex(index)
  return g
}

/** Light for the lamps on named road decks. Create it at night only. */
export class JalanLamps {
  readonly root = new T.Group()
  readonly fixed = new T.Mesh(new T.BufferGeometry(), fixedInk)
  readonly halos = new T.InstancedMesh(disc(), haloInk, 32)
  private list: Fitting[] = []
  private shown: T.Object3D[] = []
  private readonly pose = new T.Matrix4()
  private readonly at = new T.Vector3()
  private readonly size = new T.Vector3()
  // The deck layer hides itself indoors, at sea and above its own size limit,
  // and stays visible from inside a tunnel mouth. Its light does the same.
  constructor(private readonly decks: T.Object3D) {
    this.root.name = 'Jalan lamps'
    this.root.renderOrder = 2
    this.fixed.renderOrder = 1
    this.halos.renderOrder = 2
    this.halos.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.halos.boundingSphere = new T.Sphere()
    this.root.add(this.fixed, this.halos)
    decks.add(this.root)
  }
  /** Call after the decks have chosen what to show for this frame. */
  update(g: Game, camera: T.Camera, sightline?: Sightline) {
    this.root.visible = (g as Game & { night?: boolean }).night === true && this.decks.visible && !g.cableRide && g.visual < 70
    if (!this.root.visible) return
    this.gather()
    const { fixed, halos, list } = this
    this.root.visible = list.length > 0
    if (!list.length) return
    sightline?.use(this.root)
    list.forEach((f, i) => {
      // A tall fruit lifts the camera to lamp height. Shrink a halo close to
      // the lens, or it would fill the view.
      const near = Math.min(1, camera.position.distanceTo(this.at.set(f.x, f.y, f.z)) / 24)
      halos.setMatrixAt(i, this.pose.compose(this.at, camera.quaternion, this.size.setScalar(near)))
    })
    halos.instanceMatrix.needsUpdate = true
    halos.boundingSphere!.copy(fixed.geometry.boundingSphere!).radius += halo
  }
  private gather() {
    const lit = this.decks.children.filter((o) => o.visible && o.userData.lamps)
    if (lit.length === this.shown.length && lit.every((o, i) => o === this.shown[i])) return
    this.shown = lit
    this.list = lit.flatMap((o) => (o.userData.lamps as Post[]).filter(chosen).map(fitting))
    this.fixed.geometry.dispose()
    this.fixed.geometry = fixedGeometry(this.list)
    while (this.halos.instanceMatrix.count < this.list.length) growInstances(this.halos)
    this.halos.count = this.list.length
  }
  dispose() {
    this.root.removeFromParent()
    this.fixed.geometry.dispose()
    this.halos.geometry.dispose()
    this.halos.dispose()
  }
}
