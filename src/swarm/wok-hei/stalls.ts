import * as T from 'three'
import { Art, cream, gold, ink, mat, white, gem } from '../../art'
import { arm, bar, body } from '../../diners'
import type { Game } from '../../game'
import { hallLocal } from '../../market'
import { model, specs } from '../../props'
import { boat, limeSpec } from './food'
import { serveAt } from './service'

const steel = 0xb1ccd1, tea = 0xda7622
type Point = [number, number, number]

// A shallow bamboo basket in the kickboard recess, not in the running lane.
export function counter(a: Art) {
  for (let n = 0; n < 4; n++)
    a.cyl(n % 2 ? 0xc87b2a : 0xffbd52, 1.38, 0.02 + 0.04 * n, 0.26, 0.29 + n * 0.041, 0.04)
  for (const s of [-1, 1]) {
    a.add(gem, 0x76a51a, 1.38 + 0.113 * s, 0.18, 0.31, 0.111)
    a.add(gem, 0xaabd21, 1.38 + 0.063 * s, 0.20, 0.199, 0.095)
  }
  // Rice moulds in the display case, and the dark pot of chai poh by the ladle.
  for (let n = 0; n < 8; n++) {
    const x = 0.59 + 0.15 * n
    a.cyl(steel, x, 1.066, -0.14, 0.135, 0.069)
    a.cyl(white, x, 1.108, -0.14, 0.115, 0.026)
  }
  a.cyl(ink, 0.087, 1.035, -0.29, 0.35, 0.157)
  a.cyl(steel, 0.087, 1.112, -0.29, 0.372, 0.025)
  a.cyl(0x89380f, 0.087, 1.128, -0.29, 0.323, 0.013)
  for (let i = 0; i < 10; i++)
    a.box(0xc26a20, 0.087 + 0.1 * Math.cos(i * 2), 1.14, -0.29 + 0.083 * Math.sin(i * 2), 0.063, 0.02, 0.045, i)
}

// As in diners.ts, +X faces the customer. Bake the grip, handle, liquid
// and foam in the same draw as the person, never separate ticking actors.
function pull(angle: number) {
  const a = new Art(), wave = Math.cos(angle), stretch = Math.abs(wave)
  body(a, 5, stretch)
  const upper = Math.sign(wave), lip: Point = [0, 0, 0], cup: Point = [0, 0, 0]
  for (const s of [-1, 1]) {
    const high = s === upper
    const y = 1.351 + wave * s * 0.27, z = s * 0.133 + wave * (high ? 0.167 : 0.264)
    const tilt = high ? -s * 1.68 * stretch : 0
    const hand: Point = [0.416, y - 0.013, z + s * 0.115]
    arm(a, 5, s, [0.146, 1.159 + wave * s * 0.207, 0.34 * s], hand)
    bar(a, ink, hand, [0.503, y, z], 0.046)
    const rim: Point = [0.503, y + 0.107 * Math.cos(tilt), z + 0.107 * Math.sin(tilt)]
    a.cyl(steel, 0.503, y, z, 0.178, 0.215, 0.178, tilt)
    a.cyl(white, ...rim, 0.194, 0.022, 0.194, tilt)
    a.cyl(tea, rim[0], rim[1] + 0.013 * Math.cos(tilt), rim[2] + 0.013 * Math.sin(tilt), 0.164, 0.01, 0.164, tilt)
    const target = high ? lip : cup
    target[0] = rim[0]
    target[1] = rim[1] + (high ? s * 0.08 * Math.sin(tilt) : 0.018)
    target[2] = rim[2] - (high ? s * 0.08 * Math.cos(tilt) : 0)
  }
  if (stretch > 0.36) {
    const mid: Point = [0.514, (lip[1] + cup[1]) / 2, 0.22 * lip[2] + 0.78 * cup[2]]
    bar(a, tea, lip, mid, 0.038)
    bar(a, tea, mid, cup, 0.032)
    for (let i = 0; i < 6; i++)
      a.add(gem, i % 2 ? cream : gold, 0.507 + 0.05 * Math.cos(i), cup[1] + 0.012 * Math.sin(i + angle * 5),
        cup[2] + 0.05 * Math.sin(i), 0.057)
  }
  return a.geo()
}

function scoop(frame: number) {
  const a = new Art()
  const stirring = frame >= 12
  const phase = (frame - 12) * Math.PI / 6
  const reach = stirring ? 0.86 + 0.14 * Math.sin(phase) : [1, 0.5, 0.13, 0, 0.54, 1, 0.53, 0.18, 0, 0.19, 0.55, 0.82][frame]
  const y = stirring ? 1.16 + 0.027 * Math.cos(phase) : 1.14 + [0.16, 0.11, 0.06, 0, 0.09, 0.02, 0.16, 0.17, 0.11, 0.066, 0.16, 0.14][frame]
  const tip: Point = [0.67 - 0.12 * reach, y, -0.19 - 0.43 * reach]
  const grip: Point = [0.418, y - 0.018, -0.343 - 0.1 * reach]
  body(a, 4, reach)
  arm(a, 4, -1, [0.184, 1.101, -0.346], grip)
  arm(a, 4, 1, [0.225, 1.015, 0.239], [stirring ? 0.38 : 0.63, 1.045, stirring ? 0.202 : -0.16])
  bar(a, steel, grip, tip, 0.029)
  bar(a, 0x8d361a, [grip[0] - 0.14, grip[1] + 0.044, grip[2] - 0.051], grip, 0.054)
  a.sphere(steel, ...tip, 0.13, 0.039, 0.116)
  if (frame < 3) a.cyl(white, tip[0], y + 0.039, tip[2], 0.084, 0.043)
  if (frame >= 5 && frame <= 9)
    for (let n = 0; n < 5; n++)
      a.add(gem, n % 2 ? 0x8c3512 : 0xef861f, tip[0] + 0.03 * Math.cos(n),
        y + 0.03 - (frame >= 7 ? n * 0.038 : 0), tip[2] + 0.028 * Math.sin(n), 0.047)
  return a.geo()
}

const teaFrames: T.BufferGeometry[] = [], riceFrames: T.BufferGeometry[] = []
const portion = (g: Game) => Math.floor(12 * g.elapsed / serveAt)
export function work(i: number, g: Game) {
  if (i === 1) {
    const frame = Math.floor(g.streetTime * 12) % 24
    return teaFrames[frame] ??= pull(frame * Math.PI / 12)
  }
  const frame = g.elapsed < serveAt ? portion(g) : 12 + Math.floor(g.streetTime * 8) % 12
  return riceFrames[frame] ??= scoop(frame)
}

export class Servings extends T.Group {
  private dish = new T.Mesh(boat(0), mat)
  private fruit = new T.Mesh(model(specs.indexOf(limeSpec)), mat)
  private shadows = new T.InstancedMesh(new T.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x493422, transparent: true, opacity: 0.27, depthWrite: false }), 2)
  private pose = new T.Matrix4()
  constructor() {
    super()
    this.shadows.frustumCulled = false
    this.add(this.dish, this.fruit, this.shadows)
  }
  update(g: Game, u: number) {
    const { dish, lime } = g.service
    this.visible = u < 23 && (!g.taken.has(dish.id) || !g.taken.has(lime.id))
    if (!this.visible) return
    this.shadows.count = 0
    for (const mesh of [this.dish, this.fruit]) {
      const t = mesh === this.dish ? dish : lime
      mesh.visible = !g.taken.has(t.id)
      if (!mesh.visible) continue
      mesh.name = t.id
      const p = hallLocal(t.x, t.z)
      mesh.position.set(p.u, 0.009 + (t.lift || 0), p.v)
      mesh.scale.setScalar(t.s)
      if (t === dish) {
        const f = portion(g)
        mesh.geometry = boat(f < 3 ? 0 : f < 7 ? 1 : f < 9 ? 2 : 3)
        // Show the white cups to a player approaching along +U.
        mesh.rotation.set(0.28 * (t.lift || 0), 0, t.toss?.spin || 0)
      } else {
        mesh.rotation.set(t.toss?.spin || 0, 0, 0)
        mesh.position.y += 0.438 * t.s
        mesh.translateY(-0.438 * t.s)
      }
      if (p.v > -3) {
        this.pose.makeScale(t.s * 1.25, 1, t.s).setPosition(p.u, 0.008, p.v)
        this.shadows.setMatrixAt(this.shadows.count++, this.pose)
      }
    }
    this.shadows.instanceMatrix.needsUpdate = true
  }
}
