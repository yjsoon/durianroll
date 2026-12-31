import type { Pt } from '../../geo'
import type { Game, Item } from '../../game'

// Boom checks the same building cells for the player and predicted pose.
// At street scale those cells hold hundreds of buildings. Keep just the
// indices within a padded horizontal reach. Every call still checks the
// exact wall, opening, height and collection state in the original order.
export class CameraCells {
  private source?: Uint8Array
  private lower = NaN
  private upper = NaN
  private x = 0
  private z = 0
  private reach = 0
  private readonly ids: number[] = []

  private special?: Item[]
  readonly landmarks: Item[] = []
  private actors?: Item[]
  private actorCount = 0
  private readonly buses: Item[] = []

  clear() {
    this.source = this.special = this.actors = undefined
    this.landmarks.length = this.buses.length = 0
  }

  // Game replaces the actor list when streaming new traffic. Keep live
  // objects (not their coordinates) so a turning bus moves every frame.
  passing(actors: Item[]) {
    if (actors !== this.actors || actors.length !== this.actorCount) {
      this.actors = actors
      this.actorCount = actors.length
      this.buses.length = 0
      for (const actor of actors) if (actor.k === 19) this.buses.push(actor)
    }
    return this.buses
  }

  private readonly bounds = new WeakMap<Pt[], [number, number, number, number]>()

  // Walk-ups often have many stairwells outside the three outline rays.
  // Unloading the immutable footprint releases its box too.
  touches(points: Pt[], x: number, z: number, end: Pt, pad: number) {
    let box = this.bounds.get(points)
    if (!box) {
      box = [Infinity, -Infinity, Infinity, -Infinity]
      for (const p of points) {
        box[0] = Math.min(box[0], p[0])
        box[1] = Math.max(box[1], p[0])
        box[2] = Math.min(box[2], p[1])
        box[3] = Math.max(box[3], p[1])
      }
      this.bounds.set(points, box)
    }
    return (
      Math.min(x - pad, end[0]) <= box[1] &&
      Math.max(x + pad, end[0]) >= box[0] &&
      Math.min(z - pad, end[1]) <= box[3] &&
      Math.max(z + pad, end[1]) >= box[2]
    )
  }

  visit(g: Game, x: number, z: number, reach: number, test: (i: number) => void) {
    const query = reach + 185
    // Match Game.nearby exactly, including oversize buildings whose
    // centres may be well outside the query circle. Game.configure
    // replaces taken.buildings when it rebuilds this static index.
    const low = Math.floor((x - query) / 256) * 1e5 + Math.floor((z - query) / 256)
    const high = Math.floor((x + query) / 256) * 1e5 + Math.floor((z + query) / 256)
    if (
      this.source !== g.taken.buildings ||
      this.special !== g.special ||
      low !== this.lower ||
      high !== this.upper ||
      Math.max(Math.abs(x - this.x), Math.abs(z - this.z)) + reach > this.reach
    ) {
      this.source = g.taken.buildings
      this.lower = low
      this.upper = high
      this.x = x
      this.z = z
      this.reach = reach + 8
      this.special = g.special
      this.landmarks.length = 0
      for (const t of g.special) {
        if (t.points && Math.abs(x - t.x) <= this.reach + t.r && Math.abs(z - t.z) <= this.reach + t.r)
          this.landmarks.push(t)
      }
      this.ids.length = 0
      const pad = this.reach + 2
      g.nearby(x, z, query, (i) => {
        const row = g.sky[i]
        if (Math.abs(x - row[0]) <= pad + row[2] * 0.5 && Math.abs(z - row[1]) <= pad + row[3] * 0.5)
          this.ids.push(i)
      })
    }
    for (let j = 0; j < this.ids.length; j++) test(this.ids[j])
  }
}
