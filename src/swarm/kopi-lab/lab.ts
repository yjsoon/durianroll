import * as T from 'three'
import { Art, cream, ink, mat, white } from '../../art'
import { canTake, type Item } from '../../game'
import { aisle, deck, hallLocal, heading } from '../../market'
import type { View } from '../../view'
import { Cup } from './cup'
import { HotRound, type Stop } from './hot'

type Part = 'Ice' | 'Lime' | 'Milk'
const recipes = [
  { kind: 24, name: 'Bandung', tint: 0xf54380, mixer: 'Milk' },
  { kind: 2, name: 'Kopi peng', tint: 0xb75a24, mixer: 'Milk' },
  { kind: 27, name: 'Sugarcane', tint: 0x82bf26, mixer: 'Lime' },
] as const
type Order = (typeof recipes)[number] & { cup?: Cup; parts: Set<Part> }
const portions: [Part, number, number][] = [
  ['Milk', 2.34, -0.36],
  ['Ice', 3.92, -0.34],
  ['Lime', 4.98, -1.16],
  ['Ice', 6.82, -0.19],
  ['Milk', 7.86, 0.31],
  ['Ice', 9.58, 0.41],
  // The reverse loop around the loose stool has a second set of supplies.
  ['Milk', -1.55, -0.83],
  ['Ice', -2.56, -0.91],
  ['Lime', -3.52, -0.82],
  ['Milk', 1.66, 0.79],
  ['Ice', 3.79, 0.86],
  ['Ice', 5.92, 0.68],
]
const span = 0.15
const key = (order: Order, part: Part) => `kopi-lab/${order.kind}/${part}`

function ingredient(part: Part) {
  const a = new Art()
  const accent = part === 'Ice' ? 0x22cefc : part === 'Lime' ? 0x85cf15 : 0xfa7843
  // The coloured saucer marks the contact, not part of the edible span.
  a.cyl(ink, 0, 0.008, 0, 0.31, 0.01)
  a.cyl(accent, 0, 0.015, 0, 0.29, 0.01)
  a.cyl(cream, 0, 0.021, 0, 0.214, 0.008)
  if (part === 'Ice') {
    a.box(0x3095e3, 0, 0.083, 0, 0.12, 0.118, 0.12, 0.36)
    a.box(0x72ebff, 0, 0.109, 0, 0.122, 0.079, 0.122, 0.36)
    a.box(white, 0, 0.153, 0, 0.098, 0.012, 0.098, 0.36)
    for (const s of [-1, 1]) a.box(white, s * 0.03, 0.107, s * 0.054, 0.017, 0.054, 0.019, 0.36, -0.4)
  } else if (part === 'Milk') {
    a.box(white, 0, 0.087, 0, 0.087, 0.122, 0.084)
    a.box(accent, 0, 0.048, 0, 0.09, 0.026, 0.087)
    a.box(accent, 0, 0.14, 0, 0.064, 0.064, 0.084, 0, Math.PI / 4)
    for (const s of [-1, 1]) a.sphere(0x2664ae, 0, 0.093, s * 0.042, 0.038, 0.05, 0.01)
  } else {
    a.cyl(0x289c36, 0, 0.1, 0, 0.15, 0.046, 0.15, Math.PI / 2)
    a.cyl(white, 0, 0.1, 0, 0.128, 0.049, 0.128, Math.PI / 2)
    a.cyl(0xe2ee1a, 0, 0.1, 0, 0.114, 0.052, 0.114, Math.PI / 2)
    for (let i = 0; i < 3; i++) a.box(white, 0, 0.1, 0, 0.12, 0.008, 0.055, 0, (Math.PI * i) / 3)
  }
  for (const s of [-1, 1]) {
    a.box(ink, s * 0.071, 0.407, 0, 0.222, 0.108, 0.052, 0, s * 0.61)
    a.box(accent, s * 0.071, 0.407, 0, 0.181, 0.068, 0.056, 0, s * 0.61)
  }
  return a.geo()
}

export type Ticket = {
  title: string
  hint: string
  angle: number
  served: number
  tint: number
  fill: number
  bonus?: boolean
  note?: string
  metres?: number
}

export class KopiLab {
  private orders: Order[] = recipes.map((r) => ({ ...r, parts: new Set() }))
  private root = new T.Group()
  private supplies = portions.map(([part, u, v], i) => ({
    ...aisle(u, v),
    part,
    id: `kopi-lab/${i}`,
    used: false,
  }))
  private batches = (['Milk', 'Ice', 'Lime'] as const).map((part) => {
    const items = this.supplies.filter((s) => s.part === part)
    const mesh = new T.InstancedMesh(ingredient(part), mat, items.length)
    mesh.frustumCulled = false
    this.root.add(mesh)
    return { part, items, mesh }
  })
  private targets: Item[]
  private ready = false
  private dirty = true
  private bonus?: HotRound
  private served = 0
  get total() {
    return this.served + (this.bonus?.served ?? 0)
  }
  private last = -10
  private latest?: Order
  ticket?: (value?: Ticket) => void

  constructor(
    private view: View,
    private pour: (order: string, part: Part | Stop, complete: boolean) => void,
  ) {
    this.root.name = 'Kopi • saucers'
    this.targets = view.game.stock.filter((t) => t.indoor && !t.table && recipes.some((r) => t.k === r.kind))
  }

  // Called after the normal roll and its taken IDs have been restored.
  private restore() {
    const { taken } = this.view.game
    for (const s of this.supplies) s.used = taken.has(s.id)
    for (const order of this.orders) {
      for (const p of [order.mixer, 'Ice'] as const) if (taken.has(key(order, p))) order.parts.add(p)
      if (order.parts.size === 2) this.served++
    }
    this.ready = true
  }

  // One glass per flavour. Duplicates keep their stock models. Attach at
  // the real cargo pivot, before pile batching and floor support sampling.
  glass(t: Item) {
    if (!this.view.game.indoors) return
    const order = this.orders.find((r) => r.kind === t.k)
    if (!order || order.cup?.glass.parent?.parent) return
    // When two cups need ice, finish the first one picked up first.
    this.orders.splice(this.orders.indexOf(order), 1)
    this.orders.push(order)
    const cup = (order.cup ??= new Cup(order.tint))
    cup.glass.layers.enable(0)
    this.dirty = true
    return cup.glass
  }

  private wants(order: Order, part: Part) {
    return (
      order.cup?.glass.parent?.parent && !order.parts.has(part) && (part === 'Ice' || part === order.mixer)
    )
  }

  // Resolve after every physics substep. A saucer is a recipe token,
  // not a second scoring prop or a shortcut through the growth curve.
  roll() {
    const g = this.view.game
    if (!g.indoors || !canTake(g.d, span)) return
    if (!this.ready) this.restore()
    if (this.served === 3) {
      this.bonus?.roll()
      return
    }
    const reach = g.visual * 0.51 + 0.065
    for (const s of this.supplies) {
      if (s.used || Math.abs(g.x - s.x) > reach || Math.hypot(g.x - s.x, g.z - s.z) > reach) continue
      const order = this.orders.find((r) => this.wants(r, s.part))
      if (!order) continue
      s.used = this.dirty = true
      g.taken.add(s.id)
      g.taken.add(key(order, s.part))
      order.parts.add(s.part)
      const complete = order.parts.size === 2
      if (complete) {
        this.served++
        this.last = g.elapsed
        this.latest = order
        this.view.sparks.burst(g, this.view.crest, true)
      }
      this.pour(order.name, s.part, complete)
    }
  }

  private refresh() {
    const m = new T.Matrix4().makeRotationY(-heading)
    for (const { part, mesh, items } of this.batches) {
      mesh.count = 0
      // Match the indoor prop floor in actors.floorAt, above the tile mesh.
      if (this.orders.some((r) => this.wants(r, part)))
        for (const s of items)
          if (!s.used) mesh.setMatrixAt(mesh.count++, m.setPosition(s.x, deck + 0.072, s.z))
      mesh.visible = !!mesh.count
      mesh.instanceMatrix.needsUpdate = true
    }
    this.dirty = false
  }

  update(dt: number) {
    const g = this.view.game
    const inside = g.indoors
    if (inside) {
      if (!this.ready) this.restore()
      for (const r of this.orders) {
        if (!r.cup) continue
        if (r.cup.glass.parent?.parent) {
          r.cup.update(this.view, r.parts.size, dt, r.kind === 2 ? this.bonus?.drink : undefined)
        } else if (r.cup.glass.parent) {
          // A full peel evicted the pivot. Keep the recipe for a new
          // pickup and remove saucers that can no longer be used.
          r.cup.glass.removeFromParent()
          this.dirty = true
        }
      }
    }
    // The original challenge still ends at the stamp. Only the dedicated
    // day trip offers the optional second round on the same aisle.
    if (g.counter && inside && this.served === 3 && !this.bonus && g.elapsed - this.last >= 1.2) {
      this.bonus = new HotRound(this.view, this.pour)
      this.root.add(this.bonus.root)
    }
    const bonus = this.bonus?.cue()
    const closed = this.served === 3 && (this.bonus ? !bonus : g.elapsed - this.last > 3)
    if (!inside || closed || hallLocal(g.x, g.z).u > (this.bonus ? 23 : 14)) {
      if (this.root.parent) {
        this.root.removeFromParent()
        this.ticket?.()
      }
      return
    }
    if (!this.root.parent) this.view.scene.add(this.root)
    if (this.dirty) this.refresh()
    if (this.ticket) this.ticket(bonus ?? this.cue())
  }

  private cue(): Ticket | undefined {
    const g = this.view.game
    const served = this.served
    if (this.latest && (g.elapsed - this.last < 0.72 || served === 3)) {
      return {
        title: served === 3 ? 'All served!' : this.latest.name,
        hint: served === 3 ? 'Shiok!' : 'Ready!',
        angle: 0,
        served,
        tint: this.latest.tint,
        fill: 1,
      }
    }
    let best = Infinity,
      cue: Ticket | undefined
    for (const r of this.orders) {
      if (r.parts.size === 2) continue
      const attached = !!r.cup?.glass.parent?.parent
      for (const t of attached ? this.supplies : this.targets) {
        if ('part' in t) {
          if (t.used || this.orders.find((order) => this.wants(order, t.part)) !== r) continue
        } else if (t.k !== r.kind || !g.eligible(t)) continue
        const x = t.x - g.x,
          z = t.z - g.z
        // Prefer something in the direction of travel to an unseen cup
        // behind the starting camera. Still point back for the last lime.
        const angle = Math.atan2(x, -z) - g.yaw
        const distance = Math.hypot(x, z) + (attached ? 0 : 20) + (Math.cos(angle) < 0 ? 1.5 : 0)
        if (distance >= best) continue
        best = distance
        cue = {
          title: r.name,
          hint: 'part' in t ? 'Add ' + t.part.toLowerCase() : 'Get cup',
          angle,
          served,
          tint: r.tint,
          fill: attached ? (1 + r.parts.size) / 3 : 0,
        }
      }
    }
    return cue
  }
}
