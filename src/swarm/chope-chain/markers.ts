import * as T from 'three'
import { Art, cream, gold, ink, mat, teal } from '../../art'
import type { Game } from '../../game'
import { hallLocal } from '../../market'
import { model, specs } from '../../props'
import { tables } from '../../stock'

// Two enamel signs share the hall's local axes. Repaint only on a change
// of order; the same canvases work with Lite and restored GL contexts.
function sign(width: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 80
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const face = new T.Mesh(new T.PlaneGeometry(width, width * 80 / 256), new T.MeshBasicMaterial({ map: texture }))
  const ctx = canvas.getContext('2d')!
  function paint(text: string, fill: string) {
    ctx.fillStyle = '#15384a'
    ctx.fillRect(0, 0, 256, 80)
    ctx.fillStyle = '#fff5d9'
    ctx.fillRect(4, 4, 248, 72)
    ctx.fillStyle = fill
    ctx.fillRect(8, 8, 240, 64)
    ctx.fillStyle = '#fffbea'
    ctx.font = '900 46px Nunito, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(text, 128, 56, 222)
    texture.needsUpdate = true
  }
  return { face, paint }
}

export class Markers {
  private seat = new T.Group()
  private cart = new T.Group()
  private ticket = sign(0.88)
  private trays = sign(1.12)
  private packet = new T.Mesh(model(1), mat)
  private plate = new T.Mesh(model(3), mat)
  private cup = new T.Mesh(model(24), mat)
  private arrow: T.Mesh
  private last = -1

  constructor(hall: T.Group) {
    const table = tables.find(t => t.id === 'td2')!
    // Diners sit at 1 and 3. Face the empty aisle chair (2), well clear
    // of the two place settings and the shared chopstick holder.
    this.seat.position.set(table.u, 0.754, table.v)
    this.seat.rotation.y = Math.PI - table.turn
    const stand = new Art()
    stand.cyl(ink, 0.19, 0.018, 0, 0.14, 0.036)
    stand.cyl(gold, 0.19, 0.12, 0, 0.038, 0.24)
    stand.box(teal, 0.35, 0.008, 0, 0.26, 0.016, 0.43)
    stand.box(cream, 0.35, 0.018, 0, 0.23, 0.006, 0.4)
    this.ticket.face.position.set(0.19, 0.35, 0)
    this.packet.position.set(0.36, 0.024, 0)
    this.packet.scale.setScalar(0.15)
    this.plate.position.set(0.35, 0.024, -0.068)
    this.cup.position.set(0.35, 0.024, 0.115)
    this.seat.add(stand.mesh(false), this.ticket.face, this.packet, this.plate, this.cup)

    const arrows = new Art()
    for (const s of [-1, 1]) {
      arrows.box(ink, s * 0.13, -0.31, 0, 0.4, 0.13, 0.05, 0, s * 0.58)
      arrows.box(gold, s * 0.13, -0.31, 0, 0.35, 0.083, 0.06, 0, s * 0.58)
    }
    this.arrow = arrows.mesh(false)
    this.cart.add(this.trays.face, this.arrow)
    hall.add(this.seat, this.cart)
  }

  show(g: Game, eye: { u: number; v: number }) {
    const m = g.meal, stage = m.stage
    this.seat.visible = !g.taken.has('td2') && !g.taken.has('td2s2')
    this.cart.visible = m.showing && stage >= 3 && !g.taken.has(m.rack!.id)
    if (stage !== this.last) {
      this.last = stage
      this.arrow.visible = stage === 3
      this.ticket.paint(['1 FREE', 'CHOPED', 'MAKAN', 'TRAYS', 'THANKS!'][stage],
        ['#00745f', '#bf4034', '#ad4822', '#195389', '#00745f'][stage])
      this.packet.visible = stage === 1
      this.plate.visible = stage === 2 || stage === 3
      this.cup.visible = stage === 3
      if (this.plate.visible) {
        this.plate.geometry = model(m.dish)
        this.plate.scale.setScalar(specs[m.dish][1])
      }
      if (this.cup.visible) {
        this.cup.geometry = model(m.drink)
        this.cup.scale.setScalar(specs[m.drink][1])
      }
      if (stage >= 3) this.trays.paint(stage === 4 ? 'CLEARED' : 'TRAYS', stage === 4 ? '#00745f' : '#195389')
    }
    const p = this.seat.position
    this.ticket.face.rotation.y = Math.atan2(eye.u - p.x, eye.v - p.z) - this.seat.rotation.y
    this.ticket.face.visible = Math.hypot(eye.u - p.x, eye.v - p.z) > 1.2
    if (this.cart.visible) {
      const { u, v } = hallLocal(m.rack!.x, m.rack!.z)
      // Keep the swinging edge clear of the projecting menu fascia.
      this.cart.position.set(u, 1.93, v + 0.46)
      this.cart.rotation.y = Math.atan2(eye.u - u, eye.v - this.cart.position.z)
      this.cart.visible = Math.hypot(eye.u - u, eye.v - this.cart.position.z) > 1.5
    }
  }
}
