/**
 * Lamps for the moving street traffic at night. Three instanced draws:
 * dipped headlight pairs with their pool on the road, tail light pairs,
 * and a small glow over taxi signs and bus route displays.
 * Actors hands over each visible body's own matrix, so the lamps have no
 * clock, position or state of their own. Nothing is allocated by day.
 */
import * as T from 'three'
import { batteryBus, bodyVariant, roadVehicle, singleDeck } from '../../fleet'
import type { Game } from '../../game'
import { clamp, smooth } from '../../geo'
import { growInstances, uploadInstances } from '../../instance-storage'
import type { Item } from '../../items'
import type { Sightline } from '../../sightline'
import { cabs } from '../comfort-fleet/cars'
import { fleet as rankCabs } from '../taxi-ranks/cabs'

export const isNight = (g: Game) => (g as Game & { night?: boolean }).night === true

// A pool can enter the frame before its car. Widen the body's cull sphere
// by this many metres while the lamps are on.
export const reach = 4.4

// All shapes face +X in metres. LiteRenderer paints each triangle in its
// first vertex's colour, so every ring starts from its brighter inner edge.
class Glow {
  p: number[] = []
  c: number[] = []
  i: number[] = []
  private color = new T.Color()
  ring(at: (a: number, r: number) => T.Vector3Tuple, n: number, hex: number, from: number, to: number, r0: number, r1: number) {
    const { r, g, b } = this.color.setHex(hex)
    const base = this.p.length / 3
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * Math.PI) / n
      if (r0) {
        this.p.push(...at(a, r0))
        this.c.push(r, g, b, from)
      }
      this.p.push(...at(a, r1))
      this.c.push(r, g, b, to)
    }
    if (!r0) for (let j = 1; j < n - 1; j++) this.i.push(base, base + j, base + j + 1)
    else
      for (let j = 0; j < n; j++) {
        const a = base + j * 2,
          b = base + ((j + 1) % n) * 2
        this.i.push(a, a + 1, b + 1, a, b + 1, b)
      }
  }
  geo() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 4))
    g.setIndex(this.i)
    g.computeBoundingSphere()
    return g
  }
}
const disc =
  (y: number, z: number, wide = 1, x = 0) =>
  (a: number, r: number): T.Vector3Tuple => [x, y + r * Math.cos(a), z + r * wide * Math.sin(a)]

function headGeometry() {
  const b = new Glow()
  // The dipped beam falls short and kicks up towards the nearside kerb,
  // which is -Z in left-hand traffic.
  const pool = (a: number, r: number): T.Vector3Tuple => {
    const c = Math.cos(a),
      s = Math.sin(a)
    const kick = Math.max(0, s) * Math.max(0, -c) * r * r
    const x = 1.6 + 1.2 * r + 2.75 * r * s + 1.3 * kick
    return [x, 0.05, r * c * (0.92 + 0.11 * x) - 0.035 * x]
  }
  b.ring(pool, 12, 0xffd9a0, 0.27, 0.27, 0, 0.34)
  b.ring(pool, 12, 0xffd9a0, 0.27, 0.16, 0.34, 0.58)
  b.ring(pool, 12, 0xffd49a, 0.16, 0.07, 0.58, 0.8)
  b.ring(pool, 12, 0xffd08e, 0.07, 0, 0.8, 1)
  for (const s of [-1, 1]) {
    const at = disc(0.64, s * 0.6, 1.25)
    b.ring(at, 8, 0xffc474, 0.11, 0, 0.17, 0.34)
    b.ring(at, 8, 0xffd592, 0.48, 0.11, 0.065, 0.17)
    b.ring(disc(0.64, s * 0.6, 1.25, 0.004), 8, 0xfff3d6, 1, 1, 0, 0.065)
  }
  return b.geo()
}
function tailGeometry() {
  const b = new Glow()
  for (const s of [-1, 1]) {
    const at = disc(0.7, s * 0.6)
    b.ring(at, 8, 0xff2c30, 0.1, 0, 0.11, 0.21)
    b.ring(at, 8, 0xff2c30, 0.38, 0.1, 0.055, 0.11)
    b.ring(disc(0.7, s * 0.6, 1.3, 0.004), 6, 0xff5a4c, 0.95, 0.95, 0, 0.055)
  }
  return b.geo()
}
// A veil one unit wide in the proportions shared by the taxi box and the
// bus display. It is thin enough to leave the painted letters readable.
function signGeometry() {
  const b = new Glow()
  const box = (_: number, r: number): T.Vector3Tuple => {
    const s = Math.sin(_) > 0 ? 1 : -1,
      c = Math.cos(_) > 0 ? 1 : -1
    return [0, c * (0.105 + r - 1), s * (0.5 + r - 1)]
  }
  const corner = (a: number, r: number) => box(a + Math.PI / 4, r)
  b.ring(corner, 4, 0xffffff, 0.06, 0.06, 0, 1)
  b.ring(corner, 4, 0xffffff, 0.24, 0.08, 1, 1.03)
  b.ring(corner, 4, 0xffffff, 0.08, 0, 1.03, 1.1)
  return b.geo()
}

// Transparent and unlit, with no depth write. A tinted sign multiplies its
// instance colour as usual. On a lamp, the red channel is the same opacity
// that the vehicle batch carries, and LiteRenderer drops both together.
function ink(tinted: boolean) {
  const material = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  if (!tinted) material.userData.coverage = true
  material.customProgramCacheKey = () => 'headlamps-' + tinted
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 lampFade;\n' +
      shader.vertexShader.replace(
        '#include <fog_vertex>',
        `#include <fog_vertex>
        lampFade=vec2(1.,-mvPosition.z);
        ${tinted ? '' : '#ifdef USE_INSTANCING_COLOR\nlampFade.x=instanceColor.r;vColor.xyz=color.xyz;\n#endif'}`,
      )
    shader.fragmentShader =
      'varying vec2 lampFade;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a*=lampFade.x*smoothstep(.11,.4,lampFade.y);',
      )
  }
  return material
}

type Fit = { head: T.Matrix4; tail: T.Matrix4; signs: T.Matrix4[]; tint?: T.Color }
const amber = new T.Color(0xffb540),
  free = new T.Color(0x62ff96),
  busy = new T.Color(0xff5a55)

// Places a shape on a body of the given length, in that body's unit space.
function fit(length: number, x: number, sy: number, sz: number, y = 0, back = false) {
  const m = new T.Matrix4().makeScale(1, sy, sz)
  if (back) m.premultiply(new T.Matrix4().makeRotationY(Math.PI))
  m.setPosition(x, y, 0)
  return m.premultiply(new T.Matrix4().makeScale(1 / length, 1 / length, 1 / length))
}
// Metres from the axle centre: [nose, lamp height, half spacing] and the
// same for the tail. Read off the painted lamps in each body's source.
function pairs(length: number, head: number[], tail: number[]): Fit {
  return {
    head: fit(length, head[0], head[1] / 0.64, head[2] / 0.6),
    tail: fit(length, -tail[0], tail[1] / 0.7, tail[2] / 0.6, 0, true),
    signs: [],
  }
}
function measure(it: Item, trim: number): Fit {
  const l = it.s
  if (it.k === 19) {
    const ev = !!it.route && batteryBus(it.route),
      deck = !it.route || !singleDeck(it.route)
    const f = pairs(l, [ev ? 6.11 : 6.04, deck ? 0.67 : ev ? 0.68 : 0.62, 0.92], [6.01, 0.76, 1.03])
    f.signs = [
      fit(l, ev ? 6.09 : 6.08, 2.268, 2.268, deck ? 2.467 : ev ? 2.659 : 2.508),
      fit(l, -6.04, 2.268, 2.268, deck ? 3.452 : 2.282, true),
    ]
    f.tint = amber
    return f
  }
  if (it.k === 21) return pairs(l, [0.508 * l, 0.142 * l, 0.127 * l], [0.508 * l, 0.137 * l, 0.148 * l])
  if (it.k !== 15) return pairs(l, [0.508 * l, 0.142 * l, 0.134 * l], [0.508 * l, 0.142 * l, 0.134 * l])
  const body = trim < 10 ? 0 : (trim - 10) % 3
  const ranked = trim >= 10
  const f = body
    ? pairs(l, [l / 2 + 0.015, 0.655, 0.58], [l / 2 + 0.015, 0.655, 0.58])
    : pairs(l, [2.29, 0.62, 0.57], [2.27, 0.77, 0.6])
  const style = ranked ? (((trim - 10) / 3) % 2) * 3 : trim % cabs.length
  let front: number, rear: number, y: number
  if (body) {
    front = 0.16
    rear = -0.24
    y = rankCabs[body].height - 0.157
  } else {
    const [x0, x1, h] = cabs[style].sign,
      roof = style === 3 ? 1.5 : 1.415
    front = x1 + 0.02
    rear = x0 - 0.02
    y = (roof + (ranked ? Math.max(1.76, roof + h) : roof + h)) / 2
  }
  f.signs = [fit(l, front, 0.96, 0.96, y), fit(l, rear, 0.96, 0.96, y, true)]
  f.tint = trim >= 16 ? busy : free
  return f
}

// A cab standing in its rank is parked. Its lamps follow its own speed as
// it creeps up a berth, and are full by the time it is clear of the bay.
function parked(it: Item) {
  const m = it.motion!
  if ((it.cabTrim ?? 0) < 10 || m.offset < -14 || m.offset > 3) return 1
  return smooth(0.15, 1.5, m.velocity)
}

export class Headlamps {
  readonly root = new T.Group()
  readonly heads = this.batch(headGeometry(), ink(false), 32)
  readonly tails = this.batch(tailGeometry(), ink(false), 32)
  readonly signs = this.batch(signGeometry(), ink(true), 24)
  private readonly batches = [this.heads, this.tails, this.signs]
  private readonly fits = new Map<string, Fit>()
  private readonly work = new T.Matrix4()
  private readonly color = new T.Color()
  private readonly size = new T.Vector3()
  private x = 0
  private z = 0
  private far = 155
  constructor(parent: T.Object3D) {
    this.root.name = 'headlamps'
    this.root.visible = false
    parent.add(this.root)
  }
  private batch(g: T.BufferGeometry, m: T.Material, n: number) {
    const mesh = new T.InstancedMesh(g, m, n)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.count = 0
    this.root.add(mesh)
    return mesh
  }
  /** Returns undefined, with everything hidden, unless it is night. */
  begin(g: Game, sightline?: Sightline): this | undefined {
    this.root.visible = isNight(g)
    if (!this.root.visible) return
    for (const mesh of this.batches) mesh.count = 0
    sightline?.use(this.root)
    this.x = g.x
    this.z = g.z
    this.far = Math.max(155, g.d * 5)
    return this
  }
  /** Call once for each street body that Actors has just drawn. */
  place(it: Item, body: T.Matrix4) {
    const m = it.motion
    if (!m || m.highway || !roadVehicle(it.k)) return
    // Actors stops drawing bodies at `far`. Bring lamps up from nothing
    // over the last stretch, or a bright pair would pop on.
    const range = clamp((this.far - Math.hypot(it.x - this.x, it.z - this.z)) / 20, 0, 1)
    const fade = Math.min(m.fade, 1) * range * parked(it)
    if (fade <= 0.01) return
    const trim = it.k === 15 ? it.cabTrim ?? bodyVariant(it.k, it.id) : 0
    const key = it.k + '/' + (it.k === 19 ? it.route : trim)
    let f = this.fits.get(key)
    if (!f) this.fits.set(key, (f = measure(it, trim)))
    this.color.setRGB(fade, 1, 1)
    this.add(this.heads, body, f.head)
    this.add(this.tails, body, f.tail)
    // A sign carries its tint in the colour, so shrink it away instead.
    // It is gone at the opacity where LiteRenderer stops drawing the body.
    const size = smooth(0.47, 0.9, fade)
    if (!f.tint || !size) return
    this.color.copy(f.tint)
    this.size.setScalar(size)
    for (const sign of f.signs) this.add(this.signs, body, sign, this.size)
  }
  private add(mesh: T.InstancedMesh, body: T.Matrix4, local: T.Matrix4, size?: T.Vector3) {
    if (mesh.count >= mesh.instanceMatrix.count) growInstances(mesh)
    this.work.multiplyMatrices(body, local)
    if (size) this.work.scale(size)
    mesh.setColorAt(mesh.count, this.color)
    mesh.setMatrixAt(mesh.count++, this.work)
  }
  end() {
    for (const mesh of this.batches) {
      mesh.visible = mesh.count > 0
      uploadInstances(mesh)
    }
  }
}
