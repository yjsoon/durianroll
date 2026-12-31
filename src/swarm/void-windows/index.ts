import * as T from 'three'
import type { Game } from '../../game'
import { inPoly, type Pt } from '../../geo'
import { bays, cell, panel, strips } from '../../hdb-windows'
import { blockId } from '../../housing'
import type { IslandMap } from '../../map'
import type { Sightline } from '../../sightline'

/** Blocks above this stay dark. HDB storeys, from the housing records. */
export const maxStoreys = 13
// Panes sit this far off the painted wall, in metres.
const proud = 0.03
const share = 0.36

// Glass inside one 128 px atlas bay: left edge, width, sashes and the clear
// spans between lintel, transom and sill. The window frames stay unlit.
type Glass = [x: number, w: number, sashes: number, ...spans: [top: number, bottom: number][]]
const estate: Record<number, Glass> = {
  [panel.kitchen]: [18, 92, 3, [48, 78]],
  [panel.kitchen + 1]: [18, 92, 4, [48, 78]],
  [panel.casement]: [14, 100, 3, [42, 85]],
  [panel.casement + 1]: [14, 100, 3, [42, 85]],
  [panel.tall]: [15, 98, 3, [28, 71]],
  [panel.tall + 1]: [15, 98, 4, [28, 71]],
  [panel.ribbon]: [11, 106, 4, [11, 73]],
}
// Corridor flats alternate a window beside a door with a wider window.
const corridor: Glass[] = [
  [17, 80, 4, [53, 69]],
  [9, 57, 3, [53, 69]],
]
// Bays of the second corridor strip painted with the bamboo blind down.
const blinds = [0, 3, 5]
const walkUp: Glass = [4, 120, 3, [35, 55], [65, 89]]

const warm = [0xffc879, 0xffd99c, 0xffb765, 0xf6dfb4].map((c) => new T.Color(c))
const curtain = new T.Color(0xb9743c),
  tube = new T.Color(0xffe3ae),
  wash = new T.Color(0xffc987)

/** Quads: four corners each, in the order the shared index expects. */
type Quads = { p: number[]; c: number[] }
type Glow = { panes: Quads; wash: Quads }
type Lit = { root: T.Object3D; glow: Glow; y: number }
type Corner = [x: number, y: number, z: number]

function add(q: Quads, color: T.Color, corners: Corner[], alpha?: number[]) {
  corners.forEach((v, i) => {
    q.p.push(...v)
    q.c.push(color.r, color.g, color.b)
    if (alpha) q.c.push(alpha[i])
  })
}
// The same homes are up every night, on either renderer and after a reload.
function chance(...keys: number[]) {
  let h = 0x9e3779b9
  for (const k of keys) {
    h = Math.imul(h ^ k, 0x85ebca6b)
    h ^= h >>> 13
  }
  return (Math.imul(h, 0xc2b2ae35) >>> 0) / 2 ** 32
}

/** Read the painted windows back from the walls that were actually built. */
function windows(out: Quads, id: number, host: T.Mesh, origin: T.Vector3, outline: Pt[]) {
  const { position, uv } = host.geometry.attributes
  const estateWall = (host.material as T.MeshLambertMaterial).map!.image.height === strips * cell
  for (let i = 0; i + 3 < position.count; i += 4) {
    const u0 = uv.getX(i),
      cols = Math.round((uv.getX(i + 1) - u0) * (estateWall ? bays : 4))
    if (cols < 1 || uv.getY(i) !== uv.getY(i + 1) || uv.getX(i) !== uv.getX(i + 2)) continue
    let ax = position.getX(i),
      az = position.getZ(i),
      bx = position.getX(i + 1),
      bz = position.getZ(i + 1)
    const w = Math.hypot(bx - ax, bz - az)
    // Survey rings run both ways, so ask the footprint which side is outside.
    let nx = (az - bz) / w,
      nz = (bx - ax) / w
    const flip = inPoly(
      origin.x + (ax + bx) / 2 + nx * 0.05,
      origin.z + (az + bz) / 2 + nz * 0.05,
      outline,
    )
    if (flip) {
      ;[ax, bx, az, bz] = [bx, ax, bz, az]
      nx = -nx
      nz = -nz
    }
    const ya = position.getY(i),
      yb = position.getY(i + 2)
    const low = Math.min(ya, yb),
      high = Math.max(ya, yb)
    const strip = Math.round((1 - Math.min(uv.getY(i), uv.getY(i + 2))) * strips - 0.925)
    const levels = estateWall ? 1 : Math.round(Math.abs(uv.getY(i) - uv.getY(i + 2)) * 3)
    const first = Math.round(u0 * bays)
    for (let floor = 0; floor < levels; floor++) {
      const step = (high - low) / levels,
        base = low + floor * step
      // Shops, stores and gates at street level keep their own light.
      if (base < 2) continue
      for (let col = 0; col < cols; col++) {
        const bay = (first + col) % bays
        const shared = strip === panel.corridor || strip === panel.corridor + 1
        const glass = !estateWall ? walkUp : shared ? corridor[bay % 2] : estate[strip]
        if (!glass || (estateWall && strip === panel.corridor + 1 && blinds.includes(bay))) continue
        if (chance(id, i, floor, col) > share) continue
        const [x, width, sashes, ...spans] = glass
        const tone = warm[Math.floor(chance(id, i, floor, col, 1) * warm.length)]
        const drawn = Math.floor(chance(id, i, floor, col, 2) * (sashes + 2))
        for (let s = 0; s < sashes; s++) {
          const across = (px: number) => {
            const f = (col + px / cell) / cols
            return flip ? 1 - f : f
          }
          const m = across(x + (s * width) / sashes + 1.8),
            n = across(x + ((s + 1) * width) / sashes - 1.8)
          const l = Math.min(m, n),
            r = Math.max(m, n)
          for (const [top, bottom] of spans) {
            // Estate strips leave a gutter for mipmaps; walk-up cells do not.
            const up = (py: number) =>
              base + step * (estateWall ? (0.925 - py / cell) / 0.86 : 1 - py / cell)
            const at = (f: number, y: number): Corner => [
              ax + (bx - ax) * f + nx * proud,
              y,
              az + (bz - az) * f + nz * proud,
            ]
            const lo = up(bottom),
              hi = up(top)
            add(out, s === drawn ? curtain : tone, [at(l, lo), at(r, lo), at(l, hi), at(r, hi)])
          }
        }
      }
    }
  }
}

// deckArt() hangs one tube in every bay. Light the faces of that lens and
// the slab around it. The wash fades on a GPU and steps down in Lite, which
// takes each triangle's first corner.
function ceiling(glow: Glow, plan: NonNullable<ReturnType<Game['deck']>>, origin: T.Vector3) {
  const spot = (u: number, y: number, v: number): Corner => {
    const [x, z] = plan.point(u, v)
    return [x - origin.x, y, z - origin.z]
  }
  for (let j = 0; j < plan.bays.length - 1; j++) {
    const v = (plan.bays[j] + plan.bays[j + 1]) / 2
    const rect = (y: number, w: number, d: number) =>
      [
        [w, -d],
        [-w, -d],
        [-w, d],
        [w, d],
      ].map(([a, b]) => spot(a, y, v + b))
    const [a, b, c, d] = rect(2.843, 0.73, 0.1325)
    add(glow.panes, tube, [a, b, d, c])
    for (const side of [-1, 1]) {
      const q = v + side * 0.1325
      add(glow.panes, tube, [
        spot(side * 0.73, 2.843, q),
        spot(-side * 0.73, 2.843, q),
        spot(side * 0.73, 2.903, q),
        spot(-side * 0.73, 2.903, q),
      ])
    }
    const rings = [
      { at: rect(3.066, 0.95, 0.4), alpha: 0.36 },
      { at: rect(3.066, 1.4, 0.95), alpha: 0.16 },
      { at: rect(3.066, 2.1, 1.75), alpha: 0 },
    ]
    const [p, q, r, s] = rings[0].at
    add(glow.wash, wash, [p, q, s, r], Array(4).fill(rings[0].alpha))
    for (let k = 1; k < rings.length; k++)
      for (let n = 0; n < 4; n++) {
        const m = (n + 1) % 4,
          inner = rings[k - 1],
          outer = rings[k]
        add(
          glow.wash,
          wash,
          [inner.at[n], outer.at[n], inner.at[m], outer.at[m]],
          [inner.alpha, outer.alpha, inner.alpha, outer.alpha],
        )
      }
  }
}

// Blocks 58 and 71 are modelled around the market, with real glass boxes
// instead of a painted wall. Fractions leave out the bar and teal shutter.
const sengPoh = [57235, 57247]
const glazing = new T.Color(0x285562)
function shutters(out: Quads, id: number, body: T.Mesh, turn: T.Quaternion) {
  const { position: p, normal, color } = body.geometry.attributes
  for (let i = 0; i + 3 < p.count; i += 4) {
    if (normal.getZ(i) > -0.99 || Math.abs(color.getX(i) - glazing.r) > 1e-6) continue
    if (Math.abs(color.getZ(i) - glazing.b) > 1e-6) continue
    const x = [0, 1, 2, 3].map((k) => p.getX(i + k)),
      y = [0, 1, 2, 3].map((k) => p.getY(i + k))
    const left = Math.min(...x),
      w = Math.max(...x) - left,
      lo = Math.min(...y) + 0.06,
      hi = Math.max(...y) - 0.06
    if (lo < 3.5 || w > 1.7 || chance(id, i) > share) continue
    const tone = warm[Math.floor(chance(id, i, 1) * warm.length)]
    for (const [from, to] of [
      [0.03, 0.31],
      [0.38, 0.65],
    ]) {
      // The street front faces -Z, so its right hand is towards -X.
      const at = (f: number, h: number) =>
        new T.Vector3(left + f * w, h, p.getZ(i) - proud).applyQuaternion(turn).toArray()
      add(out, tone, [at(to, lo), at(from, lo), at(to, hi), at(from, hi)])
    }
  }
}

/** Everything lit on one block, in metres from its origin. Undefined if dark. */
export function light(g: Game, id: number, root: T.Object3D): Glow | undefined {
  const home = g.housing?.byIndex.get(id),
    outline = g.footprints.get(id)
  if (!home || home[4] > maxStoreys) return
  const host = root.children.find((o): o is T.Mesh => o instanceof T.Mesh && !!o.geometry.attributes.color)
  if (!host) return
  const glow: Glow = { panes: { p: [], c: [] }, wash: { p: [], c: [] } }
  if (sengPoh.includes(id)) {
    shutters(glow.panes, id, host, root.quaternion)
    return glow
  }
  if (!outline || !host.geometry.attributes.uv) return
  windows(glow.panes, id, host, root.position, outline)
  const plan = root.userData.revealDeck && g.deck(id)
  if (plan) ceiling(glow, plan, root.position)
  return glow
}

class Layer {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private room = 0
  constructor(
    private key: keyof Glow,
    private channels: 3 | 4,
    material: T.MeshBasicMaterialParameters,
  ) {
    this.mesh = new T.Mesh(
      new T.BufferGeometry(),
      new T.MeshBasicMaterial({
        vertexColors: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -4,
        ...material,
      }),
    )
    this.mesh.name = 'Void windows · ' + key
  }
  pack(lit: Lit[], x: number, z: number) {
    const { mesh, key, channels } = this
    let quads = 0
    for (const { glow } of lit) quads += glow[key].p.length / 12
    if (quads > this.room) {
      // The index never changes, so later repacks only copy two arrays.
      this.room = Math.ceil(quads * 1.5)
      mesh.geometry.dispose()
      const geo = (mesh.geometry = new T.BufferGeometry())
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(this.room * 12), 3))
      geo.setAttribute('color', new T.BufferAttribute(new Float32Array(this.room * 4 * channels), channels))
      geo.setIndex(
        Array.from({ length: this.room }, (_, k) => [0, 1, 2, 2, 1, 3].map((i) => k * 4 + i)).flat(),
      )
      // Detailed blocks stand well within this of the durian.
      geo.boundingSphere = new T.Sphere(new T.Vector3(), 500)
    }
    mesh.position.set(x, 0, z)
    mesh.visible = quads > 0
    if (!quads) return
    const { position, color } = mesh.geometry.attributes as Record<string, T.BufferAttribute>
    let k = 0,
      c = 0
    for (const { root, glow, y } of lit) {
      const { p, c: tint } = glow[key]
      const dx = root.position.x - x,
        dz = root.position.z - z
      for (let i = 0; i < p.length; i += 3) {
        position.array[k++] = p[i] + dx
        position.array[k++] = p[i + 1] + y
        position.array[k++] = p[i + 2] + dz
      }
      color.array.set(tint, c)
      c += tint.length
    }
    position.needsUpdate = color.needsUpdate = true
    mesh.geometry.userData.positionLength = k
    mesh.geometry.setDrawRange(0, quads * 6)
  }
}

/** Lit homes and void decks on the detailed blocks around the durian. */
export class VoidWindows {
  readonly root = new T.Group()
  private layers = [
    new Layer('panes', 3, {}),
    new Layer('wash', 4, { transparent: true, depthWrite: false }),
  ]
  private known = new WeakMap<T.Object3D, Glow | null>()
  private lit: Lit[] = []
  constructor(private scene: T.Scene) {
    this.root.name = 'Void windows'
    this.root.add(...this.layers.map((l) => l.mesh))
    scene.add(this.root)
  }
  /** Call after the frame has settled which blocks are hidden or removed. */
  update(g: Game, map: Pick<IslandMap, 'details' | 'specials'>, sightline?: Sightline) {
    let n = 0,
      changed = false
    const visit = (id: number, root: T.Object3D) => {
      if (!root.visible) return
      let glow = this.known.get(root)
      if (glow === undefined) {
        // The address directory can arrive after the first blocks.
        if (!g.housing) return
        this.known.set(root, (glow = light(g, id, root) ?? null))
      }
      if (!glow) return
      const y = root.position.y
      if (this.lit[n]?.root !== root || this.lit[n].y !== y) {
        this.lit[n] = { root, glow, y }
        changed = true
      }
      n++
    }
    for (const [id, root] of map.details) if (!g.taken.buildings[id]) visit(id, root)
    for (const id of sengPoh) {
      const root = map.specials.get(blockId(id))
      if (root && !g.taken.has(blockId(id))) visit(id, root)
    }
    if (changed || n !== this.lit.length) {
      this.lit.length = n
      // Pack about the durian. Island coordinates are too coarse for a GPU.
      for (const layer of this.layers) layer.pack(this.lit, g.x, g.z)
    }
    // The wall in front of the durian opens on a GPU. Open its windows too.
    if (n) sightline?.use(this.root)
  }
  dispose() {
    this.scene.remove(this.root)
    for (const { mesh } of this.layers) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }
}
