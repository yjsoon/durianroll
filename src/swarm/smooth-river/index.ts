import * as T from 'three'
import type { Game } from '../../game'
import type { IslandMap } from '../../map'
import { streetWall } from '../../rows'
import type { Shop } from '../../shopfronts'
import { clarkeQuay } from '../river-lanterns'

const x0 = -950, z0 = -330
// Finish fading inside the minimum detail radius (about 79 m). The
// map can keep already-built blocks much farther away than it promotes them.
const full = 50, reach = 74
const bronze = new T.Color(0x67432d), honey = new T.Color(0xffb35c), white = new T.Color(0xffe9b8)
const silk = [new T.Color(0xf2622a), new T.Color(0xffbd64)]
type Corner = [along: number, y: number, out: number]
type Piece = { positions: Float32Array; colors: Float32Array; bounds: T.Sphere }
type Site = { strings: Piece; awnings: { shop: Shop; piece: Piece }[] }

class Sketch {
  private p: number[] = []
  private c: number[] = []
  private bounds = new T.Box3()
  private point = new T.Vector3()

  wall(x: number, z: number, c: number, s: number) {
    // Lite takes the first vertex colour of each triangle. Give each band
    // a single tint and opacity, including at the edge of the wash.
    const quad = (a: Corner, b: Corner, d: Corner, e: Corner, tint: T.Color, alpha = 1) => {
      for (const [u, y, out] of [a, b, d, e]) {
        this.point.set(x - x0 + c * u + s * out, y, z - z0 - s * u + c * out)
        this.bounds.expandByPoint(this.point)
        this.p.push(this.point.x, y, this.point.z)
        this.c.push(tint.r, tint.g, tint.b, alpha)
      }
    }
    const band = (left: number, right: number, y: number, y2: number, out: number, out2: number, tint: T.Color, a = 1) =>
      quad([left, y, out], [right, y, out], [left, y2, out2], [right, y2, out2], tint, a)
    const diamond = (u: number, y: number, out: number, w: number, h: number, tint: T.Color, a = 1) =>
      quad([u, y - h, out], [u + w, y, out], [u - w, y, out], [u, y + h, out], tint, a)
    return { quad, band, diamond }
  }

  finish(): Piece {
    return { positions: Float32Array.from(this.p), colors: Float32Array.from(this.c), bounds: this.bounds.getBoundingSphere(new T.Sphere()) }
  }
}

function wetAhead(g: Game, x: number, z: number, s: number, c: number) {
  for (let q = 1; q <= 20; q++) if (g.buoyancy!.shore.wet(x + s * q, z + c * q, g.taken, g.d)) return true
  return false
}

function sketchSite(g: Game, id: number): Site | undefined {
  const outline = g.footprints.get(id)
  if (!outline) return
  const row = g.rows!.byIndex.get(id)
  const strings = new Sketch()
  let hung = false
  for (const edge of row ? row.elevations.map(([edge]) => edge) : outline.keys()) {
    const { x, z, c, s, w } = streetWall(outline, edge)
    if (w <= 3 || !wetAhead(g, x, z, s, c)) continue
    hung = true
    const { quad, band, diamond } = strings.wall(x, z, c, s)
    const bays = Math.max(1, Math.round(w / 5.4)), span = w / bays
    const sag = (t: number) => 4.8 - 1.84 * t * (1 - t)
    band(-w / 2 + 0.06, w / 2 - 0.06, 3.85, 5.05, 0.03, 0.03, honey, 0.13)
    for (let j = 0; j <= bays; j++) {
      const u = j * span - w / 2
      quad([u, 4.775, 0], [u, 4.825, 0], [u, 4.775, 0.72], [u, 4.825, 0.72], bronze)
    }
    for (let j = 0; j < bays; j++) {
      const left = j * span - w / 2
      for (let i = 0; i < 4; i++) {
        const a = i / 4, b = a + 0.25, u = left + a * span, v = left + b * span
        quad([u, sag(a) - 0.02, 0.72], [v, sag(b) - 0.02, 0.72], [u, sag(a) + 0.02, 0.72], [v, sag(b) + 0.02, 0.72], bronze)
      }
      for (const [k, t] of [0.22, 0.5, 0.78].entries()) {
        const r = k === 1 ? 0.2 : 0.16, h = k === 1 ? 0.22 : 0.18
        const u = left + t * span, y = sag(t) - 0.07 - h
        diamond(u, y, 0.715, 2.5 * r, 2.5 * h, honey, 0.15)
        const tint = silk[(id + j + (k & 1)) % 2]
        quad([u - r * 0.43, y - h, 0.72], [u + r * 0.43, y - h, 0.72], [u - r, y, 0.72], [u + r, y, 0.72], tint)
        quad([u - r, y, 0.72], [u + r, y, 0.72], [u - r * 0.43, y + h, 0.72], [u + r * 0.43, y + h, 0.72], honey)
        band(u - 0.025, u + 0.025, y + h, sag(t) + 0.015, 0.72, 0.72, bronze)
      }
    }
  }
  if (!hung) return
  const awnings: Site['awnings'] = []
  for (const shop of g.shops!.rows) {
    if (shop[0] !== id) continue
    const [, x, z, yaw, w] = shop, c = Math.cos(yaw), s = Math.sin(yaw)
    if (!wetAhead(g, x, z, s, c)) continue
    const sketch = new Sketch()
    const { band, diamond } = sketch.wall(x, z, c, s)
    const half = w / 2 - 0.02
    band(-half, half, 2.462, 2.581, 2.06, 1.715, honey, 0.38)
    band(-half, half, 2.581, 2.678, 1.715, 1.43, honey, 0.25)
    band(-w * 0.31, w * 0.31, 0.075, 0.075, 1.25, 2.25, honey, 0.17)
    band(-half, half, 2.303, 2.335, 2.0965, 2.0965, honey, 0.82)
    for (let k = 0; k < 8; k++) diamond((k / 7 - 0.5) * (w - 0.13), 2.273, 2.1165, 0.042, 0.042, white)
    awnings.push({ shop, piece: sketch.finish() })
  }
  return { strings: strings.finish(), awnings }
}

type Lit = { piece: Piece; y: number; alpha: number }

/** One depth-tested Lite draw. The WebGL layer keeps its original 3D lanterns. */
export class LiteRiverLanterns {
  readonly mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({
    vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
  }))
  private sites = new Map<number, Site | undefined>()
  private lit: Lit[] = []
  private count = 0
  private quads = 0
  private moved = false
  private faded = false
  private room = 0
  private lens = new T.Matrix4()
  private frustum = new T.Frustum()
  private sphere = new T.Sphere()
  private bounds = new T.Box3()

  constructor(scene: T.Scene) {
    this.mesh.name = 'River lanterns · Lite'
    this.mesh.position.set(x0, 0, z0)
    this.mesh.renderOrder = 1
    this.mesh.visible = false
    scene.add(this.mesh)
  }

  private show(piece: Piece, y: number, alpha: number) {
    const sphere = this.sphere.copy(piece.bounds)
    sphere.center.x += x0
    sphere.center.y += y
    sphere.center.z += z0
    if (!this.frustum.intersectsSphere(sphere)) return
    this.quads += piece.positions.length / 12
    const i = this.count++, prev = this.lit[i]
    if (!prev) this.lit[i] = { piece, y, alpha }
    else {
      this.moved ||= prev.piece !== piece || prev.y !== y
      this.faded ||= prev.alpha !== alpha
      prev.piece = piece
      prev.y = y
      prev.alpha = alpha
    }
  }

  update(g: Game, map: Pick<IslandMap, 'details' | 'shopfronts'>, cam: T.PerspectiveCamera) {
    this.mesh.visible = false
    if (g.sea || !g.rows || !g.shops || !g.buoyancy) return
    const last = this.count
    this.count = this.quads = 0
    this.moved = this.faded = false
    this.frustum.setFromProjectionMatrix(this.lens.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    const fronts = map.shopfronts
    for (const [id, block] of map.details) {
      if (!block.visible || g.taken.buildings[id]) continue
      if (g.rows.byIndex.get(id)?.district !== 'BOAT QUAY' && !clarkeQuay.includes(id)) continue
      const [x, z] = g.sky[id], d2 = (g.x - x) ** 2 + (g.z - z) ** 2
      if (d2 >= reach ** 2) continue
      const t = d2 <= full ** 2 ? 1 : (reach - Math.sqrt(d2)) / (reach - full)
      const alpha = Math.round(t * t * (3 - 2 * t) * 255) / 255
      if (!alpha) continue
      if (!this.sites.has(id)) this.sites.set(id, sketchSite(g, id))
      const site = this.sites.get(id)
      if (!site) continue
      this.show(site.strings, block.position.y, alpha)
      if (!fronts?.root.visible) continue
      for (const { shop, piece } of site.awnings) {
        const screen = fronts['screens'].find((s) => s.x === shop[1] && s.z === shop[2])
        if (screen && !screen.hidden && screen.shade > 2) this.show(piece, 0, alpha)
      }
    }
    this.mesh.visible = this.count > 0
    this.moved ||= last !== this.count
    if (!this.count || !(this.moved || this.faded)) return
    if (this.quads > this.room) {
      this.room = Math.max(this.quads, 256, this.room * 2)
      this.mesh.geometry.dispose()
      const geo = this.mesh.geometry = new T.BufferGeometry()
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(this.room * 12), 3))
      geo.setAttribute('color', new T.BufferAttribute(new Float32Array(this.room * 16), 4))
      const index = this.room <= 16384 ? new Uint16Array(this.room * 6) : new Uint32Array(this.room * 6)
      for (let q = 0; q < this.room; q++) {
        const v = q * 4, i = q * 6
        index[i] = v; index[i + 1] = v + 1; index[i + 2] = v + 2
        index[i + 3] = v + 1; index[i + 4] = v + 3; index[i + 5] = v + 2
      }
      geo.setIndex(new T.BufferAttribute(index, 1))
      geo.boundingSphere = new T.Sphere()
    }
    const geo = this.mesh.geometry
    const { position, color } = geo.attributes as Record<string, T.BufferAttribute>
    let p = 0, c = 0
    if (this.moved) this.bounds.makeEmpty()
    for (let i = 0; i < this.count; i++) {
      const { piece, y, alpha } = this.lit[i]
      if (this.moved) {
        position.array.set(piece.positions, p)
        for (let k = p + 1; y && k < p + piece.positions.length; k += 3) position.array[k] += y
        const { center, radius } = piece.bounds
        this.bounds.expandByPoint(this.sphere.center.set(center.x - radius, center.y + y - radius, center.z - radius))
        this.bounds.expandByPoint(this.sphere.center.set(center.x + radius, center.y + y + radius, center.z + radius))
      }
      color.array.set(piece.colors, c)
      for (let k = c + 3; alpha < 1 && k < c + piece.colors.length; k += 4) color.array[k] *= alpha
      p += piece.positions.length
      c += piece.colors.length
    }
    if (this.moved) {
      position.needsUpdate = true
      geo.userData.positionLength = p
      geo.setDrawRange(0, this.quads * 6)
      this.bounds.getBoundingSphere(geo.boundingSphere!)
    }
    color.needsUpdate = true
  }

  dispose() {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
