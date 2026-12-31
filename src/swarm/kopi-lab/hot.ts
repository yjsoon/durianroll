import * as T from 'three'
import { Art, cream, gold, ink, red, teal, white } from '../../art'
import { aisle, deck, heading } from '../../market'
import type { View } from '../../view'
import type { Ticket } from './lab'

// One counter, three return trips. The cold queue and its save IDs are
// independent of these fresh orders in the unsaved market outing.
const black = { title: 'Kopi O kosong', tint: 0x552913 }
const regular = { title: 'Kopi', tint: 0xc2763d }
const light = { title: 'Kopi C kosong', tint: 0xa96332 }
const less = { title: 'Kopi C siew dai', tint: 0xb66933 }
const hotOrders = [black, regular, less] as const
const spots = {
  Brew: aisle(12.65, -1.19),
  Condensed: aisle(7.69, -1.42),
  Evaporated: aisle(9.38, 0.05),
  Half: aisle(5.23, -1.68),
  Bell: aisle(0.42, 0.16),
}
export type Stop = keyof typeof spots
const hints = {
  Brew: 'Find the pot',
  Bell: 'Ring the bell',
  Half: 'Half sugar',
  Condensed: 'Condensed milk',
  Evaporated: 'Evaporated milk',
}
const descriptions = ['Black • no sugar', 'Sweet milk coffee', 'Milk • less sugar']
const accents = { Brew: 0x00778d, Condensed: red, Evaporated: 0x1559cc, Half: teal, Bell: gold }

function marker(stop: Stop) {
  const a = new Art()
  const accent = accents[stop]
  a.cyl(ink, 0, 0.025, 0, 0.71, 0.05)
  a.cyl(accent, 0, 0.063, 0, 0.67, 0.04)
  a.cyl(cream, 0, 0.088, 0, 0.54, 0.016)
  if (stop === 'Brew') {
    // Long-spouted kopi pot, enamel lid and Bakelite handle.
    a.cyl(0xa6d9df, 0, 0.346, 0, 0.38, 0.51)
    a.cyl(teal, 0, 0.223, 0, 0.391, 0.1)
    a.cyl(ink, 0, 0.604, 0, 0.423, 0.044)
    a.cyl(teal, 0, 0.662, 0, 0.135, 0.091)
    a.box(0xa6d9df, 0.268, 0.426, 0, 0.106, 0.435, 0.101, 0, -0.59)
    a.box(ink, -0.339, 0.401, 0, 0.058, 0.295, 0.067)
    for (const h of [0.282, 0.521]) a.box(ink, -0.248, h, 0, 0.197, 0.058, 0.067)
  } else if (stop === 'Bell') {
    // A brass service bell at the seat nearest the opening.
    a.cyl(ink, 0, 0.144, 0, 0.51, 0.092)
    a.sphere(gold, 0, 0.228, 0, 0.453, 0.414, 0.453)
    a.cyl(ink, 0, 0.443, 0, 0.071, 0.077)
    a.cyl(red, 0, 0.505, 0, 0.154, 0.056)
    for (const s of [-1, 1]) a.box(gold, s * 0.276, 0.447, 0, 0.052, 0.13, 0.051, 0, -s * 0.68)
  } else if (stop === 'Half') {
    a.box(teal, 0, 0.211, 0, 0.346, 0.23, 0.245)
    a.box(white, 0, 0.33, 0, 0.292, 0.029, 0.209)
    a.box(ink, 0.173, 0.536, 0, 0.043, 0.414, 0.052, 0, -0.71)
    a.sphere(0x96d1e8, 0, 0.42, 0, 0.227, 0.106, 0.131)
    a.box(white, -0.016, 0.482, 0, 0.081, 0.081, 0.081, 0.23)
  } else {
    // Short sweetened tin vs a taller evaporated milk tin.
    const h = stop === 'Condensed' ? 0.33 : 0.475
    a.cyl(0x9cc1da, 0, 0.097 + h / 2, 0, 0.38, h)
    a.cyl(accent, 0, 0.097 + h / 2, 0, 0.385, h - 0.081)
    for (const s of [-1, 1]) {
      a.box(cream, 0, 0.097 + h / 2, s * 0.196, 0.119, 0.119, 0.022, 0, Math.PI / 4)
      if (stop === 'Condensed') a.box(accent, 0, 0.097 + h / 2, s * 0.211, 0.078, 0.035, 0.018)
    }
  }
  for (const s of [-1, 1]) {
    // Leave the arrow above a two-metre durian, visible on the return leg.
    a.box(ink, s * 0.214, 2.18, 0, 0.716, 0.317, 0.092, 0, s * 0.61)
    a.box(accent, s * 0.214, 2.18, 0, 0.623, 0.195, 0.098, 0, s * 0.61)
  }
  for (let j = 0; j < 3; j++) {
    a.cyl(ink, 0, 0.98 + 0.29 * j, 0, 0.139, 0.111)
    a.cyl(accent, 0, 0.98 + 0.29 * j, 0, 0.147, 0.079)
  }
  const mesh = a.mesh(false)
  const { x, z } = spots[stop]
  mesh.position.set(x, deck + 0.072, z)
  mesh.rotation.y = -heading
  mesh.name = 'Kopi • ' + stop
  return mesh
}

export class HotRound {
  readonly root = new T.Group()
  private stations = new Map<Stop, T.Mesh>()
  private step: Stop = 'Brew'
  private latest?: { title: string; tint: number }
  private last = -Infinity
  served = 0
  // Undefined until the first pour, preserving the cold drink on the peel.
  drink?: { tint: number; level: number }

  constructor(
    private view: View,
    private pour: (order: string, part: Stop, complete: boolean) => void,
  ) {
    this.root.name = 'Kopi • hot orders'
    this.show()
  }

  private show() {
    this.root.clear()
    if (this.served === hotOrders.length) return
    const add = (stop: Stop) => {
      let mesh = this.stations.get(stop)
      if (!mesh) this.stations.set(stop, (mesh = marker(stop)))
      this.root.add(mesh)
    }
    add(this.step)
    // This customer accepts either less sugar or no added sugar.
    if (this.step === 'Half') add('Bell')
  }

  roll() {
    const g = this.view.game
    if (this.served >= hotOrders.length) return
    const reach = Math.min(1.22, 0.51 * g.visual + 0.16)
    const within = (s: Stop) => Math.hypot(g.x - spots[s].x, g.z - spots[s].z) <= reach
    const hit = this.step === 'Half' && within('Bell') ? 'Bell' : this.step
    if (!within(hit)) return
    const recipe = hotOrders[this.served]
    if (hit === 'Brew') {
      this.step = this.served === 0 ? 'Bell' : this.served === 1 ? 'Condensed' : 'Evaporated'
      this.drink = { tint: black.tint, level: this.served ? 0.52 : 0.83 }
    } else if (hit === 'Bell') {
      this.latest = this.step === 'Half' ? light : recipe
      this.last = g.elapsed
      this.served++
      this.step = 'Brew'
      this.view.sparks.burst(g, this.view.crest, true)
    } else {
      this.step = hit === 'Evaporated' ? 'Half' : 'Bell'
      this.drink = { tint: this.step === 'Half' ? light.tint : recipe.tint, level: hit === 'Half' ? 0.86 : 0.81 }
    }
    this.show()
    this.pour(hit === 'Bell' ? this.latest!.title : recipe.title, hit, hit === 'Bell')
  }

  cue(): Ticket | undefined {
    const g = this.view.game
    const { served, step } = this
    for (const mesh of this.root.children) mesh.rotation.y = -g.yaw
    if (this.latest && g.elapsed - this.last < (served === 3 ? 4 : 0.99))
      return {
        ...this.latest, served, bonus: true, angle: 0, fill: 1,
        hint: served === 3 ? 'Kopi master!' : 'Served hot!',
      }
    if (served === 3) return
    const target = spots[step]
    const dx = target.x - g.x, dz = target.z - g.z
    const angle = Math.atan2(dx, -dz) - g.yaw
    const metres = Math.ceil(Math.hypot(dx, dz))
    return {
      title: hotOrders[served].title,
      tint: this.drink?.tint ?? black.tint,
      hint: hints[step],
      note: step === 'Half' ? 'Or ring for kosong' : descriptions[served],
      angle,
      metres,
      bonus: true,
      served,
      fill: step === 'Brew' ? 0 : this.drink!.level,
    }
  }
}
