import * as T from 'three'
import type { AerialCity, Forest } from '../../aerial'
import type { Game } from '../../game'
import type { Relief } from '../../relief'
import { clamp, smooth } from '../../geo'
import { Peel } from '../peel-island/peel'

// Three places where the aerial picture used to change in one frame:
// the land-use atlas at 56 m, the coarse canopy at 385 m and the strait
// chart at 1.6 km. Each now has a band in which both pictures are drawn.
// Everything here is presentation. Nothing reads or writes the simulation.

/** Diameters over which the atlas dissolves in above the vector ground. */
export const veilBand = [56, 74] as const
/** Fine street clumps shrink while coarse canopy clumps grow. The fine set
 * stays the indexed one until the top of the band. */
export const canopyBand = [330, 446] as const
/** Hills ease back to the chart datum before the strait view needs them flat. */
export const settleBand = [1150, 1540] as const
/** Street-clock seconds for boxes to sink and chart roofs to rise. */
export const landfall = 1.5
/** Coarse clumps drawn early. 4,096 × 76 bytes, held only inside the band. */
export const poolSize = 4096

/** Vertical scale of the surveyed relief. Identical to the original ramp
 * below 1,150 m. */
export function hills(d: number) {
  return Math.max(0.00001, clamp((d - 150) / 125, 0, 1) * (1 - smooth(settleBand[0], settleBand[1], d)))
}
/** Opacity of the atlas over the vector ground. */
export function veil(d: number) {
  return smooth(veilBand[0], veilBand[1], d)
}
/** Diameter above which the coarse clumps become the indexed set. */
export function coarseFrom() {
  return ScaleBridge.enabled ? canopyBand[1] : 385
}
/** Share for the fine clumps while they are the indexed set. */
export function fineShare(d: number) {
  return ScaleBridge.enabled ? share(false, d) : 1
}
/** Size of a crown as a share of its usual size. Square roots keep the
 * combined crown area of both sets steady through the band. */
export function share(coarse: boolean, d: number) {
  const t = smooth(canopyBand[0], canopyBand[1], d)
  return Math.sqrt(coarse ? t : 1 - t)
}
// Sea roofs and crowns are rebuilt in 6% steps of the chart scale. Between
// rebuilds the whole batch stretches by the ratio of these two profiles.
const roofRise = (s: number) => 1.5 + 2.1 * s
const crownRise = (s: number) => 25.2 + 92 * s
const chartScale = (d: number) => smooth(800, 5500, d)

// The same seven tones as the indexed canopy, so a clump keeps its colour
// when the main batch takes it over.
const streetTones = [0x8dbd2b, 0x97d242, 0x69bb31, 0x98cb41, 0x59a438, 0x65b338, 0x81b345].map(
  (c) => new T.Color(c),
)
const forestTones = [0x146344, 0x268051, 0x72ae30, 0x268542, 0x145c49, 0x50962b, 0x197647].map(
  (c) => new T.Color(c),
)

type Fade = T.Material & { opacity: number }
function dissolve(material: Fade, alpha: number) {
  const through = alpha < 1
  if (material.transparent !== through) {
    // The opaque program writes alpha 1. Fetch the blended variant once.
    material.transparent = through
    material.needsUpdate = true
  }
  material.opacity = through ? alpha : 1
}

// Coarse clumps ahead of their turn. Shares the crown geometry and material
// with the indexed batch and peels with the same code, so the land already
// rolled stays bare in both.
class EarlyCanopy {
  readonly mesh: T.InstancedMesh
  readonly peel: Peel
  readonly restored: number
  private built = [NaN, NaN, NaN, NaN, NaN]
  private gone = new Uint8Array(81)
  constructor(
    private city: AerialCity,
    private game: Game,
    private rows: Forest['canopy'],
    coast: Forest['coast'],
  ) {
    const m = (this.mesh = new T.InstancedMesh(city.trees.geometry, city.trees.material, poolSize))
    m.name = 'Canopy handover'
    m.frustumCulled = false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.count = 0
    m.visible = false
    city.root.add(m)
    this.restored = game.taken.restored
    // Peel only needs the inventory, the trail and a block count. No block
    // batch is attached here, so give it none to index.
    const ledger = { sky: [], taken: game.taken, trail: game.trail } as unknown as Game
    const none = { count: 0, instanceMatrix: { count: 0 } } as unknown as T.InstancedMesh
    this.peel = new Peel(ledger, { canopy: rows, street: [], coast }, rows, m, none, none)
  }
  update(floor: (x: number, z: number) => number) {
    const g = this.game,
      city = this.city
    // Follow the indexed batch: rebuild when it did, compact otherwise.
    const b = this.built
    if (
      b[0] === city.lastX &&
      b[1] === city.lastZ &&
      b[2] === city.lastD &&
      b[3] === city.lastTime &&
      b[4] === city.lastIslands
    )
      return this.peel.sync(false)
    this.built = [city.lastX, city.lastZ, city.lastD, city.lastTime, city.lastIslands]
    this.peel.sync(true)
    const { x, z, visual: d } = g
    const size = share(true, d)
    const m = this.mesh,
      v = m.instanceMatrix.array
    m.count = 0
    if (size >= 0.08) {
      this.gone.fill(0)
      for (const island of g.islands) if (g.taken.has(island.id)) this.gone[island.idx!] = 1
      const reach = Math.max(1010, d * 10.5)
      const scale = chartScale(d)
      // The same cells in the same order as the indexed batch. The pool
      // holds the fullest window on the island, which test.ts recounts.
      for (let i = Math.floor((x - reach) / 1024); i <= Math.floor((x + reach) / 1024); i++)
        for (let j = Math.floor((z - reach) / 1024); j <= Math.floor((z + reach) / 1024); j++) {
          const list = this.peel.cells.get(i * 1000 + j)
          if (!list) continue
          for (const index of list) {
            if (this.peel.bare[index]) continue
            const [u, w, width, h, green, island] = this.rows[index]
            if (this.gone[island] || Math.abs(u - x) > reach || Math.abs(w - z) > reach) continue
            if (m.count >= poolSize) break
            const a = width * size * (green ? 0.76 : 0.53) * (1 + 0.78 * scale),
              b = a * 0.91,
              yaw = (w % 22) * 0.14,
              c = Math.cos(yaw),
              s = Math.sin(yaw),
              k = m.count * 16
            v[k] = a * c
            v[k + 1] = 0
            v[k + 2] = -a * s
            v[k + 3] = 0
            v[k + 4] = 0
            v[k + 5] = (h * (green ? 1.4 : 1.08) + scale * (green ? 92 : 52)) * size
            v[k + 6] = 0
            v[k + 7] = 0
            v[k + 8] = b * s
            v[k + 9] = 0
            v[k + 10] = b * c
            v[k + 11] = 0
            v[k + 12] = u
            v[k + 13] = floor(u, w)
            v[k + 14] = w
            v[k + 15] = 1
            m.setColorAt(m.count, (green ? forestTones : streetTones)[Math.abs(u * 7 + w) % 7])
            this.peel.trees.record(index, m.count++)
          }
        }
    }
    m.visible = m.count > 0
    for (const attr of [m.instanceMatrix, m.instanceColor]) {
      if (!attr) continue
      attr.clearUpdateRanges()
      if (m.count) attr.addUpdateRange(0, m.count * attr.itemSize)
      attr.needsUpdate = true
    }
  }
  dispose() {
    // Geometry and material belong to the indexed batch. Only the two
    // instance buffers are ours.
    this.mesh.removeFromParent()
    this.mesh.dispose()
  }
}

export class ScaleBridge {
  /** Turn every bridge off to compare with the original hard switches. */
  static enabled = true
  /** 0 on land, 1 once the strait view has settled. */
  shore = 0
  early?: EarlyCanopy
  private arrived?: number
  private landD = 0
  private landAt = 0
  private islands = 0
  private cast = 0
  private chart?: boolean
  private get on() {
    return ScaleBridge.enabled
  }
  /** Once per map update, before the other hooks. */
  tick(g: Game) {
    if (!g.sea || !this.on) {
      this.landD = g.sea ? 0 : g.visual
      this.landAt = g.streetTime
      this.arrived = undefined
      this.shore = g.sea ? 1 : 0
      return
    }
    if (this.arrived === undefined) {
      // Only a roll that grew into the strait has a land view to hand over.
      // A restored or relocated durian starts in the settled chart.
      const grew = this.landD >= settleBand[1] && g.streetTime - this.landAt < 0.5
      this.arrived = grew ? g.streetTime : -Infinity
      this.islands = g.collectedIslands
    }
    // The relief can't show a hole. Finish at once when an island goes.
    if (g.won || g.collectedIslands !== this.islands) this.arrived = -Infinity
    this.shore = smooth(0, landfall, g.streetTime - this.arrived)
  }
  /** Whether the strait view has fully replaced the land view. */
  offshore(g: Game) {
    return g.sea && this.shore === 1
  }
  /** Hills and atlas opacity for this frame. True when the atlas alone
   * covers the ground, so the vector ground underneath can be skipped. */
  covers(relief: Relief | undefined, g: Game) {
    const mesh = relief?.mesh
    if (!mesh) return false
    if (!this.on) return mesh.visible
    const d = g.visual
    if (mesh.visible) mesh.scale.y = hills(d)
    // A hidden atlas goes back to its ordinary opaque material.
    const alpha = !mesh.visible ? 1 : g.sea ? 1 - this.shore : veil(d)
    const veiled = alpha < 1
    // Read the state from the atlas itself. A map can outlive a roll.
    if (veiled || relief!.patches[0]?.mesh.material.transparent) {
      for (const patch of relief!.patches) {
        dissolve(patch.mesh.material, alpha)
        // Ahead of the contact shadows, which are drawn onto the ground.
        patch.mesh.renderOrder = veiled ? -2 : 0
      }
    }
    return mesh.visible && !veiled
  }
  /** Whether the hills moved enough to leave the building batch behind. */
  sunk(relief: Relief | undefined, d: number) {
    if (!this.on) return false
    const scale = relief?.mesh.visible ? relief.mesh.scale.y : 0
    // Metres of error on a 60 m rise, allowed to grow with the durian.
    return Math.abs(scale - this.cast) * 60 > Math.max(6, d * 0.008)
  }
  /** Record the relief scale the building batch was just built against. */
  level(relief: Relief | undefined) {
    this.cast = relief?.mesh.visible ? relief.mesh.scale.y : 0
  }
  /** Street boxes sink into the chart while its roofs rise. */
  shoreline(horizon: T.InstancedMesh, g: Game) {
    const sinking = this.on && g.sea && !g.won && this.shore < 1 && horizon.count > 0
    if (sinking) horizon.visible = true
    horizon.scale.y = sinking ? Math.max(0.0001, 1 - this.shore) : 1
  }
  /** After the aerial city has updated. */
  aerial(city: AerialCity | undefined, g: Game, floor: (x: number, z: number) => number) {
    if (!city) return
    const d = g.visual
    const source = city['source']
    const wanted =
      this.on && !g.sea && !g.won && city.root.visible && d > canopyBand[0] && d <= canopyBand[1]
    if (this.early && (!wanted || this.early.restored !== g.taken.restored)) {
      this.early.dispose()
      this.early = undefined
    }
    if (wanted) {
      this.early ??= new EarlyCanopy(city, g, source.canopy, source.coast)
      this.early.update(floor)
    }
    // Roofs rise from the chart on arrival, then stretch between rebuilds.
    const cast = city['seaScale']
    const now = chartScale(d)
    const eased = this.on && g.sea && cast >= 0
    city.blocks.scale.y = eased ? Math.max(0.0001, this.shore) * (roofRise(now) / roofRise(cast)) : 1
    city.trees.scale.y = eased ? crownRise(now) / crownRise(cast) : 1
    const arriving = eased && this.shore < 1
    if (arriving || this.chart) {
      this.chart = arriving
      const k = arriving ? this.shore : 1
      const shade = city.shade.material as T.MeshBasicMaterial
      shade.opacity = 0.31 * k
      const roads = city['roads']
      if (roads) dissolve(roads.material as T.MeshBasicMaterial, k)
    }
  }
  /** Fog distance between the land view and the strait view. */
  mist(land: number, strait: number) {
    return this.on ? land + (strait - land) * this.shore : strait
  }
  /** Bytes of instance storage currently held by the handover batch. */
  get bytes() {
    const m = this.early?.mesh
    return m ? m.instanceMatrix.array.byteLength + (m.instanceColor?.array.byteLength ?? 0) : 0
  }
}

const bridges = new WeakMap<Game, ScaleBridge>()
/** One bridge per roll. It dies with its game. */
export function scaleBridge(g: Game) {
  let b = bridges.get(g)
  if (!b) bridges.set(g, (b = new ScaleBridge()))
  return b
}
