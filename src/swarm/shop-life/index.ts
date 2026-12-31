import * as T from 'three'
import { Art, mat } from '../../art'
import type { Game } from '../../game'
import { streetWall } from '../../rows'
import { fitShop, type Fit, type Front, type Moving } from './fittings'

// The recessed shophouse fronts around Tiong Bahru, in order along each
// street, so neighbours differ. Shops 57273 and 60902 have under 80 cm
// to the kerb. Keep awnings off those two.
export const streets: Record<string, [id: number, fit: Fit][]> = {
  'Yong Siak Street': [
    [57271, 'awning'],
    [57272, 'laundry'],
    [57273, 'blinds'],
    [57274, 'awning'],
    [57295, 'laundry'],
    [57296, 'cages'],
    [57297, 'blinds'],
    [57275, 'awning'],
    [57294, 'laundry'],
    [57276, 'cages'],
  ],
  'Kim Tian Road': [
    [57203, 'awning'],
    [57279, 'laundry'],
    [57280, 'cages'],
    [57281, 'awning'],
    [57282, 'blinds'],
  ],
  'Outram Road': [
    [60843, 'blinds'],
    [60912, 'awning'],
    [60911, 'laundry'],
    [60910, 'cages'],
    [60909, 'awning'],
    [60908, 'blinds'],
    [60907, 'laundry'],
    [60905, 'awning'],
    [60902, 'cages'],
  ],
}

/** View distances in metres, including how far the camera sits back. */
export const lod = { near: 30, far: 80, slack: 3 }
/** Above this the valance would touch the durian, so the awning winds in. */
export const awningLimit = 2.2
const wound = 0.04

type Range = [from: number, to: number]
type Shop = { id: number; front: Front; base: Range; fine: Range; moving?: Moving; tier: 0 | 1 | 2; open: number }

class Street {
  readonly shops: Shop[] = []
  readonly mesh: T.Mesh<T.BufferGeometry, T.Material>
  private readonly full: ArrayLike<number> & { subarray(a: number, b: number): ArrayLike<number> }
  private readonly rest: Float32Array
  constructor(name: string, g: Game, fits: [number, Fit][]) {
    const base = new Art(),
      fine = new Art()
    const [ox, oz] = g.sky[fits[0][0]]
    for (const [id, fit] of fits) {
      const home = g.rows!.byIndex.get(id),
        outline = g.footprints.get(id)
      if (!home?.arcade || !outline) continue
      const wall = streetWall(outline, home.elevations[0][0])
      const front = { ...wall, x: wall.x - ox, z: wall.z - oz }
      const b = base.i.length,
        f = fine.i.length
      const moving = fitShop(base, fine, home, front, fit)
      this.shops.push({
        id,
        front,
        base: [b, base.i.length],
        fine: [f, fine.i.length],
        moving,
        tier: 0,
        open: 1,
      })
    }
    for (const s of this.shops) for (const k of [0, 1]) s.fine[k] += base.i.length
    const geo = base.geo(fine)
    // Draw a packed copy of the chosen ranges. Vertices are uploaded once.
    this.full = geo.index!.array.slice() as Uint16Array | Uint32Array
    geo.index!.setUsage(T.DynamicDrawUsage)
    geo.setDrawRange(0, 0)
    geo.computeBoundingSphere()
    this.rest = (geo.attributes.position.array as Float32Array).slice()
    this.mesh = new T.Mesh(geo, mat)
    this.mesh.name = 'Shop life · ' + name
    this.mesh.position.set(ox, 0, oz)
    this.mesh.castShadow = this.mesh.receiveShadow = true
  }
  update(g: Game, details: ReadonlyMap<number, T.Object3D>, dt: number) {
    const { x: ox, z: oz } = this.mesh.position
    const d = g.visual
    let changed = false
    for (const s of this.shops) {
      const { front: f } = s
      const dx = g.x - ox - f.x,
        dz = g.z - oz - f.z
      const u = Math.max(0, Math.abs(dx * f.c - dz * f.s) - f.w / 2),
        q = dx * f.s + dz * f.c
      const range = Math.hypot(u, q) + d * 3.8
      // The street model may be cut away for the camera, or rolled up.
      const present = !g.indoors && !g.taken.buildings[s.id] && !!details.get(s.id)?.visible
      const tier = !present
        ? 0
        : range < lod.near + (s.tier === 2 ? lod.slack : 0)
          ? 2
          : range < lod.far + (s.tier ? lod.slack : 0)
            ? 1
            : 0
      if (tier !== s.tier) {
        s.tier = tier
        changed = true
      }
      if (!tier || !s.moving) continue
      if (s.moving.kind === 'awning') {
        const goal = d > awningLimit && u < d / 2 + 1.5 && q < d / 2 + 3 ? wound : 1
        const open = dt ? s.open + T.MathUtils.clamp(goal - s.open, -dt * 3.2, dt * 1.4) : goal
        if (open !== s.open) this.wind(s, open)
      } else if (tier === 2) this.sway(s, g.steady ? 0 : g.streetTime)
    }
    if (changed) this.pack()
    this.mesh.visible = this.mesh.geometry.drawRange.count > 0
  }
  private wind(s: Shop, open: number) {
    s.open = open
    const { from, to, y, q } = s.moving!,
      { front: f, moving } = s
    const p = this.mesh.geometry.attributes.position.array
    for (let i = from * 3; i < to * 3; i += 3) {
      const out = (this.rest[i] - f.x) * f.s + (this.rest[i + 2] - f.z) * f.c
      const move = (open - 1) * (out - q)
      p[i] = this.rest[i] + f.s * move
      p[i + 1] = y + (this.rest[i + 1] - y) * open
      p[i + 2] = this.rest[i + 2] + f.c * move
    }
    this.upload(moving!)
  }
  // Pegged at the pole. Only the hem moves, by at most 5 cm.
  private sway(s: Shop, t: number) {
    const { from, to, y } = s.moving!,
      { front: f } = s
    const p = this.mesh.geometry.attributes.position.array
    for (let i = from * 3; i < to * 3; i += 3) {
      const along = (this.rest[i] - f.x) * f.c - (this.rest[i + 2] - f.z) * f.s
      const move = t && (y - this.rest[i + 1]) * 0.055 * Math.sin(t * 1.9 + along * 1.3 + s.id)
      p[i] = this.rest[i] + f.s * move
      p[i + 2] = this.rest[i + 2] + f.c * move
    }
    this.upload(s.moving!)
  }
  private upload({ from, to }: Moving) {
    const a = this.mesh.geometry.attributes.position as T.BufferAttribute
    // The portable renderer never consumes these. Fall back to one full copy.
    if (a.updateRanges.length > 32) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, a.array.length)
    } else a.addUpdateRange(from * 3, (to - from) * 3)
    a.needsUpdate = true
  }
  private pack() {
    const geo = this.mesh.geometry,
      index = geo.index!
    let n = 0
    const copy = ([a, b]: Range) => {
      index.array.set(this.full.subarray(a, b), n)
      n += b - a
    }
    for (const s of this.shops) {
      if (s.tier) copy(s.base)
      if (s.tier === 2) copy(s.fine)
    }
    geo.setDrawRange(0, n)
    index.clearUpdateRanges()
    if (n) index.addUpdateRange(0, n)
    index.needsUpdate = true
  }
}

/** Fixed fittings on the Tiong Bahru five-foot ways. Decoration only: no
 * pickups, contacts, saves or map requests. */
export class ShopLife {
  readonly built = new Map<string, Street>()
  private time = -1
  constructor(private scene: T.Object3D) {}
  /** Call after the view has decided which street models to cut away. */
  update(g: Game, details: ReadonlyMap<number, T.Object3D>) {
    const dt = this.time < 0 ? 0 : Math.min(0.1, Math.max(0, g.streetTime - this.time))
    this.time = g.streetTime
    for (const [name, fits] of Object.entries(streets)) {
      let street = this.built.get(name)
      if (!street) {
        if (!g.rows || g.visual * 3.8 > lod.far) continue
        const near = fits.some(([id]) => {
          const [x, z] = g.sky[id]
          return details.has(id) && Math.hypot(g.x - x, g.z - z) < lod.far + 30
        })
        // A street can straddle two map tiles. Wait for every outline.
        if (!near || !fits.every(([id]) => g.omitted.has(id) || g.footprints.has(id))) continue
        this.built.set(name, (street = new Street(name, g, fits)))
        this.scene.add(street.mesh)
      }
      street.update(g, details, dt)
    }
  }
}
