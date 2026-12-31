import * as T from 'three'
import type { Game } from '../../game'
import type { IslandMap } from '../../map'
import { streetWall } from '../../rows'
import type { Shop } from '../../shopfronts'
import type { Sightline } from '../../sightline'

/** Clarke Quay's riverside blocks. The survey has no conservation rows here. */
export const clarkeQuay = [67351, 67352, 67353, 67354, 67355]
// The promenade is 11 to 18 m deep. Walls further back do not face the river.
const promenade = 20

// Heights and stand-offs in metres. A string clears the shop fascia, which
// tops out at 3.52 m, and hangs in front of the shutters above it.
const anchor = 4.8,
  sag = 0.46,
  proud = 0.72
// The striped awning in shopfronts.ts: its valance, its underside from the
// front edge to the fascia, and the two fixtures that hang below it.
const valance = { y: 2.303, out: 2.0905 },
  underside = [
    [2.462, 2.06],
    [2.581, 1.715],
    [2.678, 1.43],
  ],
  fixture = { out: 1.1, y: 2.15 }

const tone = (hex: number) => new T.Color(hex)
const bronze = tone(0x4a3024),
  bulb = tone(0xffe9b8),
  trim = tone(0xffb550),
  amber = tone(0xffb35c)
// Bottom to top: rim, body, heart, body, rim.
const silks = [
  [0xb8321c, 0xf2622a, 0xffc873, 0xf2622a, 0xb8321c],
  [0xc9762c, 0xffb454, 0xffedbd, 0xffb454, 0xc9762c],
].map((s) => s.map(tone))

/** Quads: four corners each, in the order the shared index expects. */
type Quads = { p: number[]; c: number[] }
type Piece = { x: number; z: number; solid: Quads; glow: Quads }
type Awning = { shop: Shop; piece: Piece }
export type Site = { strings: Piece; awnings: Awning[] }
type Wall = { x: number; z: number; c: number; s: number; w: number }
type Corner = [u: number, y: number, out: number]

class Drawing {
  readonly piece: Piece
  constructor(x: number, z: number) {
    this.piece = { x, z, solid: { p: [], c: [] }, glow: { p: [], c: [] } }
  }
  /** Corners run along the wall, up, and out over the promenade. */
  on({ x, z, c, s }: Wall) {
    const { piece } = this
    const put = (q: Quads, corners: Corner[], tones: T.Color[], alpha?: number[]) =>
      corners.forEach(([u, y, out], i) => {
        q.p.push(x + c * u + s * out - piece.x, y, z - s * u + c * out - piece.z)
        const { r, g, b } = tones[i % tones.length]
        q.c.push(r, g, b)
        if (alpha) q.c.push(alpha[i])
      })
    const solid = (corners: Corner[], ...tones: T.Color[]) => put(piece.solid, corners, tones)
    // Lite paints a triangle in its first corner's colour. Both triangles of
    // a quad start on its first edge, so a blend becomes clean bands there.
    const fade = (a: [Corner, Corner], b: [Corner, Corner], from: number, to: number) =>
      put(piece.glow, [...a, ...b], [amber], [from, from, to, to])
    /** A lathe about a vertical axis, from [height, radius] rings. */
    const turn = (u: number, y: number, out: number, sides: number, rings: number[][], tones: T.Color[]) => {
      const at = (k: number, i: number): Corner => {
        const a = (i / sides) * Math.PI * 2
        return [u + Math.cos(a) * rings[k][1], y + rings[k][0], out + Math.sin(a) * rings[k][1]]
      }
      for (let k = 1; k < rings.length; k++)
        for (let i = 0; i < sides; i++)
          solid(
            [at(k - 1, i), at(k - 1, i + 1), at(k, i), at(k, i + 1)],
            tones[k - 1],
            tones[k - 1],
            tones[k],
            tones[k],
          )
    }
    const halo = (u: number, y: number, out: number, r: number) => {
      const steps = [
        [0.28, 0.36],
        [0.62, 0.18],
        [1, 0],
      ]
      const at = (i: number, k: number): Corner => {
        const a = (i / 8) * Math.PI * 2
        return [u + Math.cos(a) * r * steps[k][0], y + Math.sin(a) * r * steps[k][0], out]
      }
      for (let k = 1; k < steps.length; k++)
        for (let i = 0; i < 8; i++)
          fade([at(i, k - 1), at(i + 1, k - 1)], [at(i, k), at(i + 1, k)], steps[k - 1][1], steps[k][1])
    }
    const lantern = (u: number, y: number, out: number, r: number, h: number, silk: T.Color[]) => {
      const rings = [
        [-h, r * 0.43],
        [-h * 0.62, r * 0.9],
        [0, r],
        [h * 0.62, r * 0.9],
        [h, r * 0.43],
      ]
      turn(u, y, out, 8, rings, silk)
      halo(u, y, out, r * 3.1)
    }
    // Three kites from tip to tip, two triangles each.
    const lamp = (u: number, y: number, out: number, r: number) => {
      const rim = (i: number): Corner => {
        const a = (i / 3) * Math.PI * 2
        return [u + Math.cos(a) * r, y, out + Math.sin(a) * r]
      }
      for (let i = 0; i < 3; i++) solid([[u, y - r, out], rim(i), rim(i + 1), [u, y + r, out]], bulb)
    }
    return { solid, fade, turn, lantern, lamp }
  }
}

/** One swag per bay, tied at the party walls so neighbours read as one line. */
function swags(d: Drawing, wall: Wall, seed: number) {
  const { solid, fade, turn, lantern, lamp } = d.on(wall)
  const width = wall.w,
    bays = Math.max(1, Math.round(width / 5.4)),
    span = width / bays
  const cable = (t: number) => anchor - 4 * sag * t * (1 - t)
  for (let j = 0; j <= bays; j++) {
    const u = j * span - width / 2
    for (const [a, b] of [
      [0.022, 0],
      [0, 0.022],
    ])
      solid(
        [
          [u - a, anchor - b, 0],
          [u + a, anchor + b, 0],
          [u - a, anchor - b, proud],
          [u + a, anchor + b, proud],
        ],
        bronze,
      )
  }
  for (let j = 0; j < bays; j++) {
    const left = j * span - width / 2
    for (let i = 0; i < 8; i++) {
      const [a, b] = [i / 8, (i + 1) / 8]
      solid(
        [
          [left + a * span, cable(a) - 0.014, proud],
          [left + b * span, cable(b) - 0.014, proud],
          [left + a * span, cable(a) + 0.014, proud],
          [left + b * span, cable(b) + 0.014, proud],
        ],
        bronze,
      )
      if (i % 2 === 0 || i === 7) lamp(left + (a + (i === 7 ? 0.0625 : 0.03125)) * span, cable(a) - 0.05, proud, 0.045)
    }
    for (const [k, t] of [0.22, 0.5, 0.78].entries()) {
      const [r, h] = k === 1 ? [0.2, 0.22] : [0.16, 0.18]
      const u = left + t * span,
        y = cable(t) - 0.07 - h
      turn(u, y + h, proud, 4, [[-0.02, r * 0.5], [0.08, 0.01]], [bronze, bronze])
      lantern(u, y, proud, r, h, silks[(seed + j + (k & 1)) % 2])
    }
  }
  // Light from the string on the plaster behind it.
  const side = wall.w / 2 - 0.06
  const row = (y: number): [Corner, Corner] => [
    [-side, y, 0.03],
    [side, y, 0.03],
  ]
  fade(row(4.02), row(4.62), 0.27, 0.27)
  fade(row(4.02), row(3.82), 0.27, 0.13)
  fade(row(3.82), row(3.64), 0.13, 0)
  fade(row(4.62), row(5.05), 0.27, 0.14)
  fade(row(5.05), row(5.6), 0.14, 0)
}

function awning(shop: Shop): Piece {
  const [, x, z, yaw, w, , style, num] = shop
  const d = new Drawing(x, z)
  const { solid, fade, turn, lantern, lamp } = d.on({ x, z, c: Math.cos(yaw), s: Math.sin(yaw), w })
  const across = (y: number, out: number, half = w / 2 - 0.02): [Corner, Corner] => [
    [-half, y, out],
    [half, y, out],
  ]
  const front = valance.out + 0.006
  solid([...across(valance.y, front), ...across(valance.y + 0.032, front)], trim)
  for (let k = 0; k <= 13; k++) lamp((k / 13 - 0.5) * (w - 0.09), valance.y - 0.03, front + 0.02, 0.043)
  const [edge, middle, back] = underside.map(([y, out]) => across(y, out))
  fade(edge, middle, 0.44, 0.3)
  fade(middle, back, 0.3, 0.16)
  for (const side of [-1, 1]) {
    const u = side * (w / 2 - 0.069) * 0.77
    // Food shops already hang a pair of red lanterns here. This is their silk.
    if (style === 'food' && num % 3) lantern(u, fixture.y, fixture.out, 0.215, 0.235, silks[0])
    else turn(u, 2.17, fixture.out, 8, [[0, 0], [0, 0.1]], [bulb, trim])
  }
  // A pool on the shop's own paving, clear of the roadway.
  const rings = [
    [w * 0.3, 0.45, 0.2],
    [w * 0.4, 0.8, 0.1],
    [w * 0.5, 1.2, 0],
  ].map(([a, b, alpha]) => ({
    at: [
      [-a, 0.075, 1.75 - b],
      [a, 0.075, 1.75 - b],
      [a, 0.075, 1.75 + b],
      [-a, 0.075, 1.75 + b],
    ] as Corner[],
    alpha,
  }))
  const [p, q, r, s] = rings[0].at
  fade([p, q], [s, r], rings[0].alpha, rings[0].alpha)
  for (let k = 1; k < rings.length; k++)
    for (let n = 0; n < 4; n++) {
      const m = (n + 1) % 4,
        [inner, outer] = [rings[k - 1], rings[k]]
      fade([inner.at[n], inner.at[m]], [outer.at[n], outer.at[m]], inner.alpha, outer.alpha)
    }
  return d.piece
}

function riverside(g: Game, x: number, z: number, s: number, c: number) {
  for (let q = 1; q <= promenade; q++)
    if (g.buoyancy!.shore.wet(x + s * q, z + c * q, g.taken, g.d)) return true
  return false
}

/** Everything hung on one building. Undefined away from the river frontage. */
export function dress(g: Game, id: number): Site | undefined {
  const row = g.rows?.byIndex.get(id),
    outline = g.footprints.get(id)
  if (!outline || !(row?.district === 'BOAT QUAY' || clarkeQuay.includes(id))) return
  const edges = row ? row.elevations.map(([edge]) => edge) : outline.map((_, i) => i)
  const walls = edges
    .map((edge) => streetWall(outline, edge))
    .filter((w) => w.w > 3 && riverside(g, w.x, w.z, w.s, w.c))
  if (!walls.length) return
  const d = new Drawing(g.sky[id][0], g.sky[id][1])
  for (const wall of walls) swags(d, wall, id)
  const awnings = g
    .shops!.rows.filter((s) => s[0] === id && riverside(g, s[1], s[2], Math.sin(s[3]), Math.cos(s[3])))
    .map((shop) => ({ shop, piece: awning(shop) }))
  return { strings: d.piece, awnings }
}

class Layer {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private room = 0
  constructor(
    private key: 'solid' | 'glow',
    private channels: 3 | 4,
    material: T.MeshBasicMaterialParameters,
  ) {
    this.mesh = new T.Mesh(
      new T.BufferGeometry(),
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, ...material }),
    )
    this.mesh.name = 'River lanterns · ' + key
    this.mesh.visible = false
  }
  pack(lit: Lit[], x: number, z: number) {
    const { mesh, key, channels } = this
    let quads = 0
    for (const { piece } of lit) quads += piece[key].p.length / 12
    mesh.visible = quads > 0
    if (!quads) return
    if (quads > this.room) {
      this.room = Math.ceil(quads * 1.3)
      mesh.geometry.dispose()
      const geo = (mesh.geometry = new T.BufferGeometry())
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(this.room * 12), 3))
      geo.setAttribute('color', new T.BufferAttribute(new Float32Array(this.room * 4 * channels), channels))
      geo.setIndex(
        Array.from({ length: this.room }, (_, k) => [0, 1, 2, 1, 3, 2].map((i) => k * 4 + i)).flat(),
      )
      geo.boundingSphere = new T.Sphere(new T.Vector3(), 300)
    }
    mesh.position.set(x, 0, z)
    const { position, color } = mesh.geometry.attributes as Record<string, T.BufferAttribute>
    let k = 0,
      c = 0
    for (const { piece, y } of lit) {
      const { p, c: tint } = piece[key]
      for (let i = 0; i < p.length; i += 3) {
        position.array[k++] = p[i] + piece.x - x
        position.array[k++] = p[i + 1] + y
        position.array[k++] = p[i + 2] + piece.z - z
      }
      color.array.set(tint, c)
      c += tint.length
    }
    position.needsUpdate = color.needsUpdate = true
    mesh.geometry.userData.positionLength = k
    mesh.geometry.setDrawRange(0, quads * 6)
  }
}

type Lit = { piece: Piece; y: number }

/** Lantern strings and awning lights along the Singapore River at night. */
export class RiverLanterns {
  readonly root = new T.Group()
  private layers = [
    new Layer('solid', 3, {}),
    new Layer('glow', 4, {
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    }),
  ]
  private sites = new Map<number, Site | undefined>()
  private lit: Lit[] = []
  constructor(private scene: T.Scene) {
    this.root.name = 'River lanterns'
    this.root.add(...this.layers.map((l) => l.mesh))
    this.layers[1].mesh.renderOrder = 1
    scene.add(this.root)
  }
  /** Call once blocks and shopfronts have settled what they hide this frame. */
  update(g: Game, map: Pick<IslandMap, 'details' | 'shopfronts'>, sightline?: Sightline) {
    this.root.visible = !g.sea && !!g.rows && !!g.shops && !!g.buoyancy
    if (!this.root.visible) return
    let n = 0,
      changed = false
    const show = (piece: Piece, y: number) => {
      if (this.lit[n]?.piece !== piece || this.lit[n].y !== y) {
        this.lit[n] = { piece, y }
        changed = true
      }
      n++
    }
    const { shopfronts } = map
    for (const [id, block] of map.details) {
      if (!block.visible || g.taken.buildings[id]) continue
      if (!this.sites.has(id)) this.sites.set(id, dress(g, id))
      const site = this.sites.get(id)
      if (!site) continue
      show(site.strings, block.position.y)
      if (!shopfronts?.root.visible) continue
      for (const { shop, piece } of site.awnings) {
        // Only a striped awning that is drawn whole. One that is folded away
        // from the lens, or a shop beyond the sign budget, stays dark.
        const screen = shopfronts['screens'].find((s) => s.x === shop[1] && s.z === shop[2])
        if (screen && !screen.hidden && screen.shade > 2) show(piece, 0)
      }
    }
    if (changed || n !== this.lit.length) {
      this.lit.length = n
      // Pack about the durian. Island coordinates are too coarse for a GPU.
      for (const layer of this.layers) layer.pack(this.lit, g.x, g.z)
    }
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
