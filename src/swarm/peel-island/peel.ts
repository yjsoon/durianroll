import type * as T from 'three'
import type { Forest } from '../../aerial'
import type { Game } from '../../game'
import { limit } from '../light-load'

// One live slot per survey ID. Zero means absent; slots move when the last
// live instance fills a hole. The footprint and its shadow move together.
class Slots {
  private readonly slot: Uint16Array
  private readonly ids: Uint32Array
  private changed = false
  constructor(count: number, private meshes: T.InstancedMesh[]) {
    this.slot = new Uint16Array(count)
    this.ids = new Uint32Array(limit(meshes[0]))
  }
  reset() {
    this.slot.fill(0)
    this.changed = false
  }
  record(id: number, index: number) {
    this.ids[index] = id
    this.slot[id] = index + 1
  }
  remove(id: number) {
    if (!this.slot[id]) return
    const index = this.slot[id] - 1
    this.slot[id] = 0
    this.changed = true
    const last = this.meshes[0].count - 1
    if (index !== last) this.record(this.ids[last], index)
    for (const mesh of this.meshes) {
      mesh.count = last
      if (index === last) continue
      for (const a of [mesh.instanceMatrix, mesh.instanceColor]) {
        if (!a) continue
        const n = a.itemSize, start = index * n
        a.array.copyWithin(start, n * last, n * (last + 1))
        // At most 31 short runs per attribute, including skipped frames.
        // Don't upload the whole island for two distant holes.
        const page = index >>> 10
        const r = a.updateRanges.find(r => (r.start / n >>> 10) === page)
        if (!r) a.addUpdateRange(start, n)
        else {
          const end = Math.max(r.start + r.count, start + n)
          r.start = Math.min(r.start, start)
          r.count = end - r.start
        }
      }
    }
  }
  flush() {
    if (!this.changed) return
    this.changed = false
    for (const m of this.meshes) {
      m.visible = m.count > 0
      for (const a of [m.instanceMatrix, m.instanceColor]) if (a?.updateRanges.length) a.needsUpdate = true
    }
  }
}

// build_canopy.py anchors each clump at an integer survey position. The
// 1 km buckets only find candidates. A square mask texel is not a pickup.
export class Peel {
  readonly cells = new Map<number, number[]>()
  private readonly coast = new Map<number, number[]>()
  readonly bare: Uint8Array
  readonly trees: Slots
  readonly blocks: Slots
  private cursor: SetIterator<string>
  private seen = 0
  private strokes = 0
  readonly restored: number
  constructor(
    private game: Game,
    private source: Forest,
    readonly rows: Forest['canopy'],
    trees: T.InstancedMesh,
    blocks: T.InstancedMesh,
    shade: T.InstancedMesh,
  ) {
    this.cursor = game.taken.values()
    this.restored = game.taken.restored
    this.trees = new Slots(rows.length, [trees])
    this.blocks = new Slots(game.sky.length, [blocks, shade])
    this.bare = new Uint8Array(rows.length)
    rows.forEach(([x, z, , , , island], id) => {
      const key = Math.floor(x / 1024) * 1000 + Math.floor(z / 1024)
      if (!this.cells.has(key)) this.cells.set(key, [])
      this.cells.get(key)!.push(id)
      if (!island) return
      if (!this.coast.has(island)) this.coast.set(island, [])
      this.coast.get(island)!.push(id)
    })
  }
  private clear(x: number, z: number, radius: number) {
    for (let i = Math.floor((x - radius) / 1024); i <= Math.floor((x + radius) / 1024); i++) {
      for (let j = Math.floor((z - radius) / 1024); j <= Math.floor((z + radius) / 1024); j++) {
        const list = this.cells.get(i * 1000 + j)
        if (!list) continue
        for (const id of list) {
          if (this.bare[id]) continue
          const [u, v] = this.rows[id]
          if ((x - u) ** 2 + (z - v) ** 2 > radius * radius) continue
          this.bare[id] = 1
          this.trees.remove(id)
        }
      }
    }
  }
  sync(rebuild: boolean) {
    if (rebuild) {
      this.blocks.reset()
      this.trees.reset()
    }
    const { taken, trail } = this.game
    // Inventory is append-only until its restored revision changes. Stop
    // before calling next() on an exhausted Set so future additions arrive.
    while (this.seen < taken.size) {
      const id = this.cursor.next().value!
      this.seen++
      if (!rebuild && /^b(0|[1-9]\d*)$/.test(id)) this.blocks.remove(Number(id.slice(1)))
      else if (/^t-?\d{1,5}\/-?\d{1,5}$/.test(id)) {
        const [x, z] = id.slice(1).split('/')
        this.clear(Number(x), Number(z), 0)
      } else if (!rebuild && /^i[1-9]\d?$/.test(id)) {
        const island = Number(id.slice(1))
        for (const block of this.source.coast[island] ?? []) this.blocks.remove(block)
        for (const tree of this.coast.get(island) ?? []) this.trees.remove(tree)
      }
    }
    while (this.strokes < trail.strokes.length) this.clear(...trail.strokes[this.strokes++])
    this.blocks.flush()
    this.trees.flush()
  }
}
