import * as T from 'three'
import { aircraft, type Aircraft } from '../../aviation'
import type { Game } from '../../game'
import { clamp, lerp, mulberry, smooth } from '../../geo'

// Every lamp on every moving jet shares one buffer and one draw. Positions are
// relative to the eye, because Changi is 17 km from the origin and a float32
// loses millimetres there.
type Bodies = ReadonlyMap<string, { body: T.Mesh }>
type Slot = { x: number; y: number; z: number; tint: number; key: boolean }
type Tint = [number, number, number]

const tint = (hex: number): Tint => {
  const c = new T.Color(hex)
  return [c.r * 255, c.g * 255, c.b * 255]
}
const port = [tint(0xff6a58), tint(0xff2418)],
  starboard = [tint(0x7dffb0), tint(0x12e070)],
  white = [tint(0xffffff), tint(0xe4efff)]
const cabin = [tint(0xffb84f), tint(0xffcf7d), tint(0xff9f3a)]

const sides = 8
const spokes = Array.from({ length: sides }, (_, i) => [
  Math.cos((i * Math.PI * 2) / sides),
  Math.sin((i * Math.PI * 2) / sides),
])
// Radius and opacity, from the edge of the core to the outer rim.
const rings = [[0.3, 0.75], [0.6, 0.24], [1, 0]]
const discVertices = 1 + rings.length * sides
const discIndices = 3 * sides * (2 * rings.length - 1)
/** Two wingtips, two wing roots and one nose lamp. */
const discs = 5

/** Lit windows on the starboard side, on the same grid as the hull in src/jets.ts. */
export const windows: Slot[][] = aircraft.map(({ length: l, radius: r, h }, idx) => {
  const random = mulberry(61 + idx)
  const H = idx === 2 ? r * 1.15 : r
  const slots: Slot[] = []
  for (const Y of idx === 2 ? [-H * 0.053, H * 0.384] : [H * 0.047]) {
    const z = r * Math.sqrt(1 - (Y / H) ** 2) + 0.045
    for (let i = 0; i * 0.876 < l * 0.66; i++) {
      const x = -l * 0.326 + i * 0.876
      const lit = random() < (idx === 2 ? 0.46 : 0.64),
        shade = Math.floor(random() * cabin.length)
      if (!lit || Math.abs(x - l * 0.27) < 0.69 || Math.abs(x + l * 0.249) < 0.61 || Math.abs(x) < 0.54) continue
      // One in three carries on once separate windows are below a pixel.
      slots.push({ x, y: h + Y + 0.05, z, tint: shade, key: slots.length % 3 === 0 })
    }
  }
  return slots
})

function upload(a: T.BufferAttribute, used: number) {
  a.clearUpdateRanges()
  a.addUpdateRange(0, used)
  a.needsUpdate = true
}

export class JetLamps {
  mesh?: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private position!: T.BufferAttribute
  private color!: T.BufferAttribute
  private index!: T.BufferAttribute
  private vertices = 0
  private indices = 0
  // The current jet's axes and its origin relative to the eye.
  private nose = new T.Vector3()
  private up = new T.Vector3()
  private wing = new T.Vector3()
  private origin = new T.Vector3()
  private at = new T.Vector3()
  private right = new T.Vector3()
  private lift = new T.Vector3()

  constructor(
    private root: T.Object3D,
    private bodies: Bodies,
  ) {}

  /** Call after the final camera pose. Until the first night this only reads a flag. */
  update(g: Game, cam: T.PerspectiveCamera, fog: T.Fog) {
    if (this.mesh) this.mesh.visible = false
    if (!(g as Game & { night?: boolean }).night || !this.root.visible || !g.air) return
    this.vertices = this.indices = 0
    for (let i = 0; i < g.air.moving.length; i++) {
      const t = g.air.moving[i]
      if (t.idx > 2 || !t.active || g.taken.has(t.id)) continue
      const body = this.bodies.get(t.id)?.body
      if (!body?.visible) continue
      if (!this.mesh) this.build(g.air.moving)
      this.light(g, t, body, cam, fog, i)
    }
    if (!this.mesh || !this.indices) return
    const { mesh } = this
    upload(this.position, this.vertices * 3)
    upload(this.color, this.vertices * 4)
    upload(this.index, this.indices)
    mesh.geometry.setDrawRange(0, this.indices)
    // Lite projects this many coordinates instead of the whole buffer.
    mesh.geometry.userData.positionLength = this.vertices * 3
    mesh.position.copy(cam.position)
    mesh.visible = true
  }

  private build(moving: Aircraft[]) {
    let vertices = 0,
      indices = 0
    for (const { idx } of moving) {
      if (idx > 2) continue
      vertices += discs * discVertices + windows[idx].length * 4
      indices += discs * discIndices + windows[idx].length * 6
    }
    const geo = new T.BufferGeometry()
    this.position = new T.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(T.DynamicDrawUsage)
    this.color = new T.BufferAttribute(new Uint8Array(vertices * 4), 4, true).setUsage(T.DynamicDrawUsage)
    this.index = new T.BufferAttribute(new Uint16Array(indices), 1).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position', this.position)
    geo.setAttribute('color', this.color)
    geo.setIndex(this.index)
    // Centred on the eye, so it is always in view. Lite ignores frustumCulled.
    geo.boundingSphere = new T.Sphere(new T.Vector3(), 30000)
    this.mesh = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        // Climbing jets ignore fog. Taxiing ones fade below.
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -4,
      }),
    )
    this.mesh.name = 'Jet lamps'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
    this.root.add(this.mesh)
  }

  private light(g: Game, t: Aircraft, body: T.Mesh, cam: T.PerspectiveCamera, fog: T.Fog, seed: number) {
    const { length: l, span: w, radius: r, h } = aircraft[t.idx]
    const H = t.idx === 2 ? r * 1.15 : r
    this.nose.set(1, 0, 0).applyQuaternion(body.quaternion)
    this.up.set(0, 1, 0).applyQuaternion(body.quaternion)
    this.wing.set(0, 0, 1).applyQuaternion(body.quaternion)
    this.origin.subVectors(body.position, cam.position)
    const away = this.origin.length()
    // Fade before src/aerodrome.ts drops the hull, and join the haze that
    // covers a jet on the ground but not one in the air.
    const airborne = smooth(68, 120, t.lift)
    const reach = Math.max(lerp(2100, 8200, airborne), g.visual * 5)
    const edge =
      t === g.air!.apron.watching ? 1 : 1 - smooth(reach * 0.86, reach, Math.hypot(t.x - g.x, t.z - g.z))
    const clear = edge * lerp(1 - smooth(fog.near, fog.far, away), 1, airborne)
    if (clear < 0.01) return

    this.panes(t.idx, clear * (1 - smooth(1400, 2400, away)), away)

    const breath = g.steady ? 1 : 0.86 + 0.14 * Math.cos(g.streetTime * 2.4 + seed)
    const tipY = h + H * (t.idx === 0 ? 0.387 : 0.625)
    const beacon = clamp(away * 0.0042, 1.25, w * 0.07)
    this.disc(-l * 0.268 + 0.3, tipY, -w * 0.5, beacon, port, clear * breath)
    this.disc(-l * 0.268 + 0.3, tipY, w * 0.5, beacon, starboard, clear * breath)

    // White lamps shine forwards, so the glare fades as the jet turns away.
    const facing = smooth(-0.1, 0.55, -this.origin.dot(this.nose) / Math.max(1, away))
    const landing = Math.max(smooth(18, 34, t.speed), smooth(0, 5, t.lift)) * (1 - smooth(900, 1700, t.lift))
    // Pushback peaks just below 8 m/s and stays dark.
    const taxi = 0.6 * smooth(8, 12, t.speed)
    const glare = clamp(away * 0.0055, 1.7, w * 0.085) * (0.55 + 0.45 * facing)
    for (const s of [-1, 1]) this.disc(l * 0.102 + 1.1, h - H * 0.3, s * w * 0.07, glare, white, clear * facing * landing)
    this.disc(
      l * 0.366 + 0.4, h * 0.42, 0, glare * 0.8, white,
      clear * facing * Math.max(landing, taxi) * (1 - smooth(45, 75, t.lift)),
    )
  }

  /** Only the side facing the eye. */
  private panes(idx: number, alpha: number, away: number) {
    if (alpha < 0.01) return
    const across = -this.origin.dot(this.wing)
    if (Math.abs(across) <= aircraft[idx].radius) return
    const s = Math.sign(across)
    const each = alpha * (1 - smooth(150, 260, away))
    const half = clamp(away * 0.0007, 0.17, 0.4)
    for (const slot of windows[idx]) {
      const a = slot.key ? alpha : each
      if (a < 0.01) continue
      const first = this.vertices
      for (let k = 0; k < 4; k++) {
        const u = k === 1 || k === 2 ? half : -half,
          v = k > 1 ? half * 1.15 : -half * 1.15
        this.place(slot.x + u * s, slot.y + v, slot.z * s)
        this.vertex(this.at, cabin[slot.tint], a * 0.92)
      }
      this.face(first, first + 1, first + 2)
      this.face(first, first + 2, first + 3)
    }
  }

  /** A solid core inside a soft rim, turned to the eye. */
  private disc(x: number, y: number, z: number, radius: number, [core, halo]: Tint[], alpha: number) {
    const { at, right, lift } = this
    this.place(x, y, z)
    const away = at.length()
    alpha *= smooth(1.5, 6, away)
    if (alpha < 0.01) return
    // Clear the lamp's own wing without reaching through the hull.
    at.multiplyScalar(1 - Math.min(0.9, radius) / away)
    right.set(-at.z, 0, at.x)
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0)
    right.normalize()
    lift.crossVectors(right, at).normalize()
    const centre = this.vertices
    this.vertex(at, core, alpha)
    const { x: cx, y: cy, z: cz } = at
    for (const [size, a] of rings)
      for (const [c, s] of spokes) {
        at.set(cx, cy, cz).addScaledVector(right, c * radius * size).addScaledVector(lift, s * radius * size)
        this.vertex(at, halo, alpha * a)
      }
    for (let i = 0; i < sides; i++) {
      const next = ((i + 1) % sides) - i
      let a = centre + 1 + i
      this.face(centre, a, a + next)
      // Lite paints a whole face at its first corner's opacity. Start on the
      // outer ring, so its halo steps down instead of ending in a hard edge.
      for (let k = 1; k < rings.length; k++, a += sides) {
        this.face(a + sides, a + sides + next, a)
        this.face(a + sides + next, a + next, a)
      }
    }
  }

  private place(x: number, y: number, z: number) {
    this.at.copy(this.origin).addScaledVector(this.nose, x).addScaledVector(this.up, y).addScaledVector(this.wing, z)
  }
  private vertex(p: T.Vector3, [r, g, b]: Tint, alpha: number) {
    const i = this.vertices++
    this.position.setXYZ(i, p.x, p.y, p.z)
    // Write bytes directly. setXYZW would normalise them again.
    const c = this.color.array,
      j = i * 4
    c[j] = r
    c[j + 1] = g
    c[j + 2] = b
    c[j + 3] = alpha * 255
  }
  private face(a: number, b: number, c: number) {
    const i = this.index.array
    i[this.indices++] = a
    i[this.indices++] = b
    i[this.indices++] = c
  }
}
