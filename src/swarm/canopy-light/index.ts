// An after-dark light garden in the mapped Supertree Grove: pinpricks that
// drift inside each open crown, and slow trails of light climbing the ribs.
// src/night/bay-lights.ts already lights the rims, one branch of each pair,
// the even ribs and the Skyway. Everything here sits on the parts it leaves
// dark. Two draws near the grove at night, none otherwise.
import * as T from 'three'
import type { Game } from '../../game'
import { mulberry, smooth } from '../../geo'
import { supertrees } from '../../landmarks'

export const groveId = 'LSupertree Grove'
/** Metres from the lens to the middle of the grove. */
export const fade = [520, 700] as const
const tau = Math.PI * 2
const { cos, sin, hypot, floor, min, max } = Math

export type Mote = {
  x: number
  y: number
  z: number
  /** Unit direction along the rim, and how far the mote drifts. */
  u: number
  v: number
  swing: number
  rate: number
  phase: number
  tint: number
}
const tints = [0xfff3d6, 0xffdc94, 0xb4ffe4, 0xa8e2ff]

/** Homes on the crown's cone, in the gaps between its lattice branches. */
export const motes: Mote[] = []
{
  const random = mulberry(92)
  for (const [x, z, h, w] of supertrees)
    for (let k = 0; k < 10; k++)
      // How far up the branch, and the middle of that gap in tenths of a turn.
      for (const [t, gap] of [
        [0.74, 0.5 - 0.3 * 0.74],
        [0.28, 1 - 0.3 * 0.28],
        [0.52, 1 - 0.3 * 0.52],
      ].slice(0, h < 34 ? 2 : 3)) {
        const up = t + (random() - 0.5) * 0.1
        const a = ((k + gap + (random() - 0.5) * 0.06) * tau) / 10
        const r = (w / 2) * (0.52 + 0.48 * up)
        motes.push({
          x: x + r * cos(a),
          y: h * (0.83 + 0.17 * up),
          z: z + r * sin(a),
          u: -sin(a),
          v: cos(a),
          swing: w * (0.009 + random() * 0.006),
          rate: tau / (8 + random() * 6),
          phase: random() * tau,
          tint: Math.floor(random() * tints.length),
        })
      }
}

/** Offset of a mote from its home: across, up and out, in metres. */
export function dance({ swing, rate, phase }: Mote, t: number): [number, number, number] {
  const a = t * rate + phase
  return [swing * sin(a), swing * 0.8 * sin(a * 0.71 + phase), swing * 0.6 * cos(a * 0.83)]
}

export const lead = 8
export const tail = 18
const speed = 3.5
/** Brightness from 0 to 1 of a trail, `behind` metres after its head. */
export const pulse = (behind: number) =>
  behind < 0 ? smooth(-lead, 0, behind) : max(0, 1 - behind / tail) ** 2

type Rib = { from: number; to: number; length: number; phase: number }

/** Ribbons just outside the odd ribs and the second branch of each pair. */
function trails() {
  const p: number[] = [],
    index: number[] = [],
    along: number[] = [],
    envelope: number[] = [],
    ribs: Rib[] = []
  const a = new T.Vector3(),
    b = new T.Vector3(),
    out = new T.Vector3(),
    dir = new T.Vector3(),
    side = new T.Vector3(),
    at = new T.Vector3()
  supertrees.forEach(([x, z, h, w], tree) => {
    const point = (o: T.Vector3, k: number, u: number, y: number) =>
      o.set(x + w * 0.5 * u * cos((k * tau) / 10), h * y, z + w * 0.5 * u * sin((k * tau) / 10))
    for (let k = 1; k < 10; k += 2) {
      // The Skyway's rail lights brush past this one.
      if (tree === 1 && k === 3) continue
      const from = p.length / 3
      let length = 0
      // Rod ends and radii from grove() in landmarks.ts. The last two numbers
      // stop short of the lamps already on the elbow and the rim.
      const legs = [
        [k, 0.32, 0.02, k + 0.23, 0.29, 0.64, 0.38, 0.06, 1],
        [k + 0.23, 0.29, 0.64, k + 0.5, 0.52, 0.83, 0.49, 0, 0.8],
        [k + 0.5, 0.52, 0.83, k - 0.3, 1, 1, 0.23, 0.22, 0.86],
      ]
      for (const [k0, u0, y0, k1, u1, y1, rod, start, end] of legs) {
        point(a, k0, u0, y0)
        point(b, k1, u1, y1)
        dir.subVectors(b, a)
        const span = dir.length()
        dir.divideScalar(span)
        const cells = Math.ceil((span * (end - start)) / 2.4)
        for (let i = 0; i <= cells; i++) {
          const f = start + ((end - start) * i) / cells
          at.lerpVectors(a, b, f)
          out.set(at.x - x, 0, at.z - z).normalize()
          out.addScaledVector(dir, -out.dot(dir)).normalize()
          side.crossVectors(dir, out)
          at.addScaledVector(out, rod + 0.12)
          const n = p.length / 3
          for (const d of [-0.2, 0.2])
            p.push(at.x + side.x * d, at.y + side.y * d, at.z + side.z * d)
          const s = length + span * f
          along.push(s, s)
          const soft = min(1, end === 1 ? (f - start) * 8 : 1, end < 1 ? ((end - f) * span) / 2 : 1,
            start > 0.1 ? ((f - start) * span) / 2 : 1)
          envelope.push(soft, soft)
          if (i) index.push(n - 2, n - 1, n, n, n - 1, n + 1)
        }
        length += span
      }
      ribs.push({ from, to: p.length / 3, length, phase: (k * 0.3 + tree * 0.137) % 1 })
    }
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  const colour = new Uint8Array((p.length / 3) * 4)
  const c = new T.Color(0x8df2e2)
  for (let i = 0; i < colour.length; i += 4) {
    colour[i] = c.r * 255
    colour[i + 1] = c.g * 255
    colour[i + 2] = c.b * 255
  }
  g.setAttribute('color', new T.BufferAttribute(colour, 4, true).setUsage(T.DynamicDrawUsage))
  g.setIndex(index)
  g.computeBoundingSphere()
  return { g, ribs, along, envelope }
}

/** A bright core over a wide, faint halo. Unit halo radius, facing +Z. */
function spark() {
  const p: number[] = [0, 0, 0],
    c: number[] = [1, 1, 1, 0.34],
    index: number[] = []
  for (const [r, alpha] of [
    [1, 0],
    [0.4, 0.95],
  ])
    for (let i = 0; i < 6; i++) {
      p.push(r * cos((i * tau) / 6), r * sin((i * tau) / 6), 0)
      c.push(1, 1, 1, alpha)
    }
  for (let i = 0; i < 6; i++) index.push(0, 1 + i, 1 + ((i + 1) % 6))
  for (let i = 1; i < 5; i++) index.push(7, 7 + i, 8 + i)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 4))
  g.setIndex(index)
  // Lite skips an instance whose bounds are under a pixel or so. A pinprick
  // breathing across that limit would blink, so claim more room than we use.
  g.boundingSphere = new T.Sphere(new T.Vector3(), 4)
  return g
}

type Glow = T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>

export class CanopyLight {
  readonly root = new T.Group()
  private sparks?: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>
  private ribbons?: Glow
  private paths?: ReturnType<typeof trails>
  private still = false
  private readonly area = new T.Sphere(new T.Vector3(), 104)
  private readonly frustum = new T.Frustum()
  private readonly vp = new T.Matrix4()

  /** `prepare` registers each mesh with the player's sightline once. */
  constructor(private readonly prepare?: (mesh: T.Mesh) => void) {
    this.root.name = 'Supertree light garden'
    this.root.visible = false
  }

  /** Call after the landmarks have their final visibility and the camera its
   * final pose. `model` is the drawn grove, whose ground height we share. */
  update(g: Game, camera: T.PerspectiveCamera, model: T.Object3D | undefined) {
    this.root.visible = false
    if ((g as Game & { night?: boolean }).night !== true) return
    if (g.sea || g.indoors || g.cableRide || g.won) return
    if (!model?.visible || !model.children.length || g.taken.has(groveId)) return
    const eye = camera.position,
      base = model.position
    const away = hypot(eye.x - base.x, eye.y - base.y - 25, eye.z - base.z)
    if (away >= fade[1]) return
    this.area.center.set(base.x, base.y + 25, base.z)
    this.frustum.setFromProjectionMatrix(
      this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    if (!this.frustum.intersectsSphere(this.area)) return
    if (!this.sparks) this.build()
    this.root.position.copy(base)
    this.root.visible = true
    // The sightline swaps in its own copy of a material, so read it afresh.
    this.sparks!.material.opacity = this.ribbons!.material.opacity = 1 - smooth(fade[0], fade[1], away)
    this.scatter(camera, g.streetTime, g.steady)
    if (!g.steady || !this.still) this.climb(g.streetTime, g.steady)
    this.still = g.steady
  }

  private build() {
    const material = new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    })
    this.sparks = new T.InstancedMesh(spark(), material, motes.length)
    this.sparks.name = 'Crown pinpricks'
    this.sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const palette = tints.map((hex) => new T.Color(hex))
    motes.forEach((m, i) => this.sparks!.setColorAt(i, palette[m.tint]))
    this.paths = trails()
    this.ribbons = new T.Mesh(this.paths.g, material.clone())
    this.ribbons.name = 'Climbing trails'
    for (const mesh of [this.ribbons, this.sparks]) {
      // The whole grove was tested above.
      mesh.frustumCulled = false
      mesh.renderOrder = 1
      this.root.add(mesh)
      this.prepare?.(mesh)
    }
  }

  private scatter(camera: T.PerspectiveCamera, t: number, steady: boolean) {
    const e = camera.matrixWorld.elements,
      { array } = this.sparks!.instanceMatrix
    const { x: ox, y: oy, z: oz } = this.root.position
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i],
        j = i * 16
      let { x, y, z } = m
      let size = 1
      if (!steady) {
        const [across, up, out] = dance(m, t)
        x += m.u * across + m.v * out
        y += up
        z += m.v * across - m.u * out
        size = 0.92 + 0.08 * sin(t * m.rate * 0.6 + m.phase * 3)
      }
      // Hold about a pixel at a distance, but stay small beside a branch.
      const range = hypot(x + ox - e[12], y + oy - e[13], z + oz - e[14])
      size *= min(1.1, max(0.36, range * 0.005))
      for (let k = 0; k < 12; k++) array[j + k] = k % 4 === 3 ? 0 : e[k] * size
      array[j + 12] = x
      array[j + 13] = y
      array[j + 14] = z
      array[j + 15] = 1
    }
    this.sparks!.instanceMatrix.needsUpdate = true
  }

  private climb(t: number, steady: boolean) {
    const { ribs, along, envelope } = this.paths!
    const colour = this.ribbons!.geometry.attributes.color as T.BufferAttribute
    for (const { from, to, length, phase } of ribs) {
      const cycle = length + lead + tail
      const turn = (t * speed) / cycle + phase
      const head = (turn - floor(turn)) * cycle - lead
      for (let i = from; i < to; i++) {
        const light = steady ? 0.4 : pulse(head - along[i])
        colour.array[i * 4 + 3] = 255 * envelope[i] * (0.12 + 0.62 * light)
      }
    }
    colour.needsUpdate = true
  }

  dispose() {
    this.root.removeFromParent()
    this.root.visible = false
    this.sparks?.dispose()
    for (const mesh of [this.sparks, this.ribbons]) {
      mesh?.geometry.dispose()
      mesh?.material.dispose()
    }
    this.root.clear()
    this.sparks = this.ribbons = this.paths = undefined
  }
}
