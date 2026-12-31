import * as T from 'three'
import type { Aircraft } from '../../aviation'
import { Batch } from '../../landmarks'
import { airfield, airportAngle } from '../../changi'
import { smooth } from '../../geo'
import { stencil } from '../../stencil'
import { stand, type Apron } from './schedule'

const ink = 0x213651, cream = 0xfffdf2, mint = 0x00ae95, amber = 0xffb521, red = 0xf35245
const sides = [-1, 1]

export function trackJet(cam: T.PerspectiveCamera, jet: Aircraft) {
  const { s, x, z, yaw, lift } = jet
  // Leave room below the nose for the baggage train and the controls.
  // In portrait the wingspan rather than height sets the viewing distance.
  const service = smooth(74, 85, jet.age) * (1 - smooth(116, 128, jet.age))
  const distance = Math.max(s * 1.08 + 12 * service, s * 1.36 / cam.aspect)
  const angle = yaw + 0.56 - service * 0.29
  cam.position.set(x + distance * Math.sin(angle), lift + distance * (0.47 + service * 0.55),
    z + distance * Math.cos(angle))
  const lead = s * service * 0.13
  cam.lookAt(x + lead * Math.cos(yaw), lift - s * 0.07, z - lead * Math.sin(yaw))
  cam.fov = 50
  cam.near = 0.6
  cam.updateProjectionMatrix()
}

function base(length: number, width: number, colour: number) {
  const b = new Batch()
  b.box(0, 0.36, 0, length, 0.45, width, colour)
  for (const s of sides) for (const f of sides) {
    const x = f * length * 0.34, z = width * 0.5 * s
    b.rod([x, 0.36, z - 0.22 * s], [x, 0.36, z + 0.12 * s], 0.36, ink, 8)
    b.rod([x, 0.36, z + 0.12 * s], [x, 0.36, z + 0.14 * s], 0.17, cream, 8)
    b.box(f * (length / 2 + 0.01), 0.55, z * 0.68, 0.05, 0.16, 0.26, f > 0 ? cream : red)
  }
  // Contact patch also reads in Lite, which has no sun shadow pass.
  b.box(0, 0.005, 0, length, 0.01, width, 0x65778a)
  return b
}

function ramp(stairs: boolean) {
  const b = base(6.8, 2.1, stairs ? mint : amber)
  const top = stairs ? 3.2 : 2.3
  const w = stairs ? 0.91 : 0.64
  for (const s of sides) {
    b.rod([-3.5, 0.88, w * s], [3.5, top, w * s], 0.12, cream, 5)
    b.rod([-2, 0.8, w * s], [2, top - 0.45, w * s], 0.1, ink, 4)
    b.rod([2, 0.8, w * s], [-2, 1.25, w * s], 0.1, ink, 4)
    if (stairs) {
      b.rod([-3.5, 1.76, w * s], [3.5, top + 0.88, w * s], 0.09, mint, 5)
      for (let j = 0; j <= 4; j++) b.box(-3.5 + j * 1.75, 0.88 + j * (top - 0.88) / 4, w * s, 0.1, 0.9, 0.1, mint)
    }
  }
  for (let j = 0; j < 16; j++)
    b.box(-3.28 + j * 0.4375, 0.8 + j * (top - 0.88) / 16, 0, 0.45, 0.19, 2 * w, stairs ? cream : ink)
  return b.build(stairs ? 'Boarding stairs' : 'Belt loader')
}

function tractor() {
  const b = base(4.6, 2.55, amber)
  b.box(0, 0.8, 0, 4.5, 0.56, 2.5, cream)
  b.box(1.12, 1.35, 0, 1.8, 0.78, 2.36, ink)
  b.box(1.12, 2.13, 0, 2, 0.16, 2.56, amber)
  b.drum(1, 2.29, 0.72, 0.17, 0.25, red, 6)
  for (const s of sides) for (let i = -2; i <= 2; i++)
    b.rod([i * 0.38 - 1.1, 0.81, s * 1.26], [i * 0.38 - 0.8, 1.35, s * 1.26], 0.11, ink, 4)
  b.box(-3.55, 0.42, 0, 2.5, 0.24, 0.23, red)
  return b.build('Pushback tractor')
}

function carts() {
  const root = new T.Group()
  for (let j = 0; j < 3; j++) {
    const b = base(2.5, 1.64, mint)
    b.box(-1.66, 0.44, 0, 0.9, 0.11, 0.14, ink)
    for (let k = -1; k <= 1; k++) {
      b.box(k * 0.72, 0.81, 0, 0.63, 0.84, 1.28, [amber, red, ink][(k + 1 + j) % 3])
      b.box(k * 0.72, 1.65, 0, 0.12, 0.03, 1.28, cream)
    }
    const cart = b.build('Bag cart')
    cart.position.x = 3.35 * (j + 1)
    root.add(cart)
  }
  return root
}

function paint() {
  const b = new Batch()
  b.box(0, 0.069, 0, 92, 0.006, 86, 0xaebac3)
  b.box(-5, 0.077, 0, 82, 0.005, 0.49, amber)
  for (const x of [17, 28.5]) b.box(x, 0.077, 0, 0.5, 0.005, 6, amber)
  for (const s of sides) {
    b.box(0, 0.077, s * 39, 89, 0.005, 0.46, cream)
    b.box(0, 0.077, s * 38.2, 89, 0.005, 0.62, red)
    for (let j = 0; j < 10; j++) b.box(40, 0.077, s * (5 + j * 3.1), 7, 0.005, 0.53, cream, s * 0.48)
  }
  b.box(-27, 0.08, 29, 21, 0.005, 10, ink)
  stencil(b, 'A0', (u, v) => [u - 27, 0.09, 29 - v], 14, 7, amber)
  const pad = b.build('A0 · remote stand')
  pad.position.set(stand.u, 0, stand.v)
  return pad
}

export class Crew extends T.Group {
  private stairs = ramp(true)
  private belt = ramp(false)
  private cases = carts()
  private tow = tractor()
  private moving: T.Group
  constructor() {
    super()
    this.name = 'A0 · turnaround'
    const bag = new Batch()
    bag.box(0, 0, 0, 0.77, 0.45, 0.9, red)
    bag.box(0, 0.45, 0, 0.13, 0.03, 0.9, cream)
    this.moving = bag.build('Transfer case')
    this.add(paint(), this.stairs, this.belt, this.cases, this.tow, this.moving)
  }

  update(apron: Apron, time: number) {
    const { gate: jet, train, service: t } = apron
    const door = stand.u + jet.s * 0.331
    const stairs = apron.dock(87, 93, 101, 107), belt = apron.dock(90, 96, 105, 110)
    this.stairs.position.set(door, 0.08, stand.v - 28 + (22.5 - jet.idx) * stairs)
    this.stairs.rotation.y = -Math.PI / 2
    this.belt.position.set(door, 0.08, stand.v + 28 - (22.5 - jet.idx) * belt)
    this.belt.rotation.y = Math.PI / 2
    this.stairs.scale.y = this.belt.scale.y = 1 + jet.idx * 0.43
    const [x, z] = airfield(train.x, train.z)
    this.cases.position.set(x, 0.08, z)
    this.cases.visible = train.active
    this.moving.visible = train.active && jet.active && t >= 100 && t < 105
    const f = (time * 0.8) % 1
    this.moving.position.set(door, 0.08 + (1.05 + f * 1.41) * this.belt.scale.y, this.belt.position.z + 3 - 6 * f)

    // Nose wheels trace a wider arc than the main gear. The towbar
    // points along their velocity and pivots about the actual hitch.
    const [u, v] = airfield(jet.x, jet.z)
    const heading = jet.yaw + airportAngle
    const bend = Math.min(smooth(0, 0.19, heading), 1 - smooth(1.38, Math.PI / 2, heading))
    const yaw = heading - bend * Math.atan(jet.s * 0.427 / 85)
    const engage = apron.dock(109, 115, 146, 154)
    const hitchX = u + 0.366 * jet.s * Math.cos(heading) + 4.8 * Math.cos(yaw)
    const hitchZ = v - 0.366 * jet.s * Math.sin(heading) - 4.8 * Math.sin(yaw)
    this.tow.position.set(-434 + (hitchX + 434) * engage, 0.08, 1384 + (hitchZ - 1384) * engage)
    this.tow.rotation.y = yaw * engage
  }
}
