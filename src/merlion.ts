import * as T from 'three'
import { mat } from './art'
import { Foam } from './foam'
import { load } from './map-loader'
import { streamEnd, jetSlope, jetWidth, jetX, jetY } from './merlion-jet'
import { mulberry } from './geo'
import type { Game } from './game'

export type LionData = { p: number[]; c: number[]; i: number[] }

// Decimated sculpture from Fly Around SG (MIT). The water, animation,
// game contacts and pedestal are separate from the sculpted mesh.
export function sculpture(data: LionData) {
  if (
    !data?.p?.length ||
    !data.i?.length ||
    data.p.length % 3 ||
    data.p.length !== data.c?.length ||
    data.i.length % 3 ||
    data.i.some((i) => !Number.isInteger(i) || i < 0 || i * 3 >= data.p.length) ||
    !data.p.every(Number.isFinite)
  )
    throw new Error('Incomplete Merlion mesh')
  const g = new T.BufferGeometry()
  const p = new T.Float32BufferAttribute(data.p, 3)
  for (let i = 0; i < p.count; i++)
    p.setXYZ(i, p.getX(i) * 0.001, 1.18 + p.getY(i) * 0.001, p.getZ(i) * 0.001)
  g.setAttribute('position', p)
  g.setAttribute('color', new T.Uint8BufferAttribute(data.c, 3, true))
  g.setIndex(data.i)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

// A continuous core underneath travelling ribbons of white water. One
// instanced draw for the jet, breaking drops and splash, one for rings.
const sharedDrop = new T.IcosahedronGeometry(1)
const froth = new T.MeshBasicMaterial()
const axis = new T.Vector3(1, 0, 0)
const palette = [0xcdfaff, 0xdafaff, 0x98e8f3, 0xfffefa, 0x7ddcf4, 0xf5ffff, 0xffffff, 0xffffff].map(
  (c) => new T.Color(c),
)

export class Fountain {
  readonly root = new T.Group()
  readonly stream = new T.InstancedMesh(sharedDrop, froth, 228)
  private readonly foam = new Foam()
  private readonly pose = new T.Object3D()
  private readonly dir = new T.Vector3()
  private readonly beads = (() => {
    const random = mulberry(9318)
    return Array.from({ length: 112 }, (_, i) => ({
      phase: random(),
      size: 0.022 + 0.056 * random(),
      a: i * 2.39996,
      power: 0.47 + 0.63 * random(),
      speed: 0.56 + random() * 0.25,
    }))
  })()
  constructor() {
    this.root.name = 'Merlion fountain'
    this.stream.frustumCulled = false
    this.stream.instanceMatrix.setUsage(T.DynamicDrawUsage)
    for (let i = 0; i < this.stream.instanceMatrix.count; i++)
      this.stream.setColorAt(i, palette[i < 36 ? i % 3 : 3 + (i % 5)])
    this.stream.count = 0
    this.root.add(this.stream, this.foam.mesh)
  }
  private add(x: number, y: number, z: number, length: number, r: number, slope = 0) {
    const p = this.pose
    p.position.set(x, y, z)
    p.scale.set(length, r, r)
    p.quaternion.setFromUnitVectors(axis, this.dir.set(1, slope, 0).normalize())
    p.updateMatrix()
    this.stream.setMatrixAt(this.stream.count++, p.matrix)
  }
  update(time: number, hit: number) {
    const s = this.stream
    s.count = 0
    // Smooth joins without per-frame geometry allocation.
    for (let j = 0; j < 36; j++) {
      const f = (hit * (j + 0.5)) / 36
      const r = jetWidth(f) * (0.98 + 0.064 * Math.sin(87 * f - time * 46))
      const slope = jetSlope(f)
      this.add(jetX(f), jetY(f), 0, 0.285 * hit * Math.sqrt(1 + slope * slope) + r * 0.26, r, slope)
    }
    for (let j = 0; j < 62; j++) {
      const bead = this.beads[j]
      const f = (time * bead.speed + bead.phase) % 1
      if (f >= hit) continue
      const a = bead.a + f * 4.2
      const radius = jetWidth(f) * (0.76 + f * f * bead.power * 2.1)
      const r = bead.size * (1.1 + 0.56 * f)
      const slope = jetSlope(f)
      this.add(
        jetX(f),
        jetY(f) + radius * Math.sin(a),
        radius * Math.cos(a),
        (0.07 + 0.11 * bead.power) * Math.sqrt(1 + slope * slope),
        r,
        slope,
      )
    }
    const x = jetX(hit),
      y = jetY(hit)
    const basin = hit >= 1
    for (let i = 0; i < this.beads.length; i++) {
      const bead = this.beads[i],
        t = (time * (1.4 + bead.speed) + bead.phase) % 1
      const r = (1.2 - 0.6 * t * t) * bead.size * (i % 4 ? 1 : 2.5)
      const drift = bead.power * (0.06 + 1.52 * t)
      const height = bead.power * bead.power * (i % 4 ? 0.98 : 0.39) * 4 * t * (1 - t)
      const px = x + (basin ? 0.31 : -0.44) * t + Math.cos(bead.a) * drift
      const py = y + 0.04 + height - (basin ? 0 : t * t * 0.74)
      if (py < 0) continue
      this.add(px, py, Math.sin(bead.a) * drift, r * 1.51, r, (0.5 - t) * 2)
    }
    this.foam.begin()
    if (basin) {
      for (let j = 0; j < 5; j++) {
        const t = (time * 0.64 + j / 5) % 1
        this.foam.ring(
          x + 0.22,
          0.044,
          0,
          0.22 + 2.76 * t,
          0.13 - 0.09 * t,
          (1 - t) ** 1.35,
          3 * j + t * 6,
          j > 0,
        )
      }
    }
    this.foam.end()
    const data = s.instanceMatrix
    data.clearUpdateRanges()
    data.addUpdateRange(0, s.count * 16)
    data.needsUpdate = true
  }
}

// All state belongs to this one world. A street jump always has a usable
// model, including slow connections or a missing optional geometry pack.
export class MerlionPark {
  fountain?: Fountain
  ready?: Promise<void>
  detail?: T.Mesh
  private coarse?: T.Mesh
  private base?: T.Mesh
  constructor(readonly root: T.Group) {}
  private load() {
    this.ready = load<LionData>('merlion')
      .then((data) => {
        const m = new T.Mesh(sculpture(data), mat)
        m.name = 'Merlion sculpture'
        m.receiveShadow = m.castShadow = true
        m.visible = false
        this.detail = m
        this.root.add(m)
      })
      .catch(() => {
        /* Keep the small statue. */
      })
  }
  update(g: Game, range: number) {
    const enabled = this.root.visible && !g.taken.has('LMerlion')
    if (!enabled) return
    if (!this.coarse) {
      this.coarse = this.root.getObjectByName('Merlion miniature') as T.Mesh
      this.base = this.root.getObjectByName('Merlion mosaic') as T.Mesh
    }
    if (!this.ready && range < 470 && g.visual < 50) this.load()
    const near = !!this.detail && range < 186 && g.visual < 34.4
    if (this.detail) this.detail.visible = near
    this.coarse.visible = !near
    this.base!.visible = near
    const spray = range < 285 && g.visual < 58
    if (spray && !this.fountain) {
      this.fountain = new Fountain()
      this.root.add(this.fountain.root)
    }
    if (this.fountain) {
      this.fountain.root.visible = spray
      if (spray) this.fountain.update(g.streetTime, streamEnd(g))
    }
  }
}

// The gallery can show the sculpture. A rotating pickup only needs the
// small model. Neither should clone the live fountain or its GPU buffers.
export function lionCopy(root: T.Group, detailed = false) {
  const copy = new T.Group()
  const statue = detailed && root.getObjectByName('Merlion sculpture')
  const parts = statue
    ? [root.getObjectByName('Merlion mosaic')!, statue]
    : [root.getObjectByName('Merlion miniature')!]
  for (const source of parts) {
    const part = source.clone()
    part.visible = true
    copy.add(part)
  }
  return copy
}
