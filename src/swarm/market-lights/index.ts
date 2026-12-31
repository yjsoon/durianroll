import * as T from 'three'
import type { Game } from '../../game'
import type { Hall } from '../../hall'
import wings from '../../market-wings.json'
import { bayU } from '../wok-hei/service'

// Coordinates are the hall's own: U down the aisle, Y up, V across it. Each
// face lies this far off the fixture that hall.ts and market-wings.ts model.
const proud = 0.003
const lens = new T.Color(0xfff0cc),
  edge = new T.Color(0xffc266),
  glow = new T.Color(0xffd08a)

type Axis = [x: number, y: number, z: number]
const up: Axis = [0, 1, 0],
  floorward: [Axis, Axis] = [[1, 0, 0], [0, 0, 1]],
  skyward: [Axis, Axis] = [[1, 0, 0], [0, 0, -1]]
/** Right and up of a wall, seen from the side its normal points to. */
const wall = (nx: number, nz: number): [Axis, Axis] => [[nz, 0, -nx], up]

/** What has to be on show for a quad to be lit. */
type Show = () => boolean

class Layer {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private p: number[] = []
  private c: number[] = []
  private shows: Show[] = []
  constructor(name: string, material: T.MeshBasicMaterialParameters) {
    const polygonOffset = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }
    this.mesh = new T.Mesh(
      new T.BufferGeometry(),
      new T.MeshBasicMaterial({ vertexColors: true, ...polygonOffset, ...material }),
    )
    this.mesh.name = 'Market lights · ' + name
  }
  /** One rectangle about a centre. Alpha runs from its lower to its upper edge. */
  quad(show: Show, color: T.Color, at: Axis, [right, rise]: [Axis, Axis], w: number, h: number, alpha?: number[]) {
    for (const b of [-0.5, 0.5])
      for (const a of [-0.5, 0.5]) {
        for (let k = 0; k < 3; k++) this.p.push(at[k] + right[k] * a * w + rise[k] * b * h)
        this.c.push(color.r, color.g, color.b)
        if (alpha) this.c.push(alpha[b < 0 ? 0 : 1])
      }
    this.shows.push(show)
  }
  build(channels: 3 | 4) {
    const geo = this.mesh.geometry
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.c, channels))
    geo.setIndex(new T.BufferAttribute(new Uint16Array(this.shows.length * 6), 1))
    geo.computeBoundingSphere()
  }
  /** Keep only what is on show in the draw, as MarketBoards.cover() does. */
  select() {
    const index = this.mesh.geometry.index!
    let n = 0
    this.shows.forEach((show, i) => {
      if (!show()) return
      // Both halves start on the lower edge. Lite takes its alpha from there.
      for (const k of [0, 1, 2, 1, 3, 2]) index.array[n++] = i * 4 + k
    })
    index.needsUpdate = true
    this.mesh.geometry.setDrawRange(0, n)
    this.mesh.visible = n > 0
  }
}

/** The food centre's own lamps, sign edges and shutters, lit at night. */
export class MarketLights {
  readonly root = new T.Group()
  private lit = new Layer('lamps', {})
  private wash = new Layer('wash', { transparent: true, depthWrite: false })
  private parts: T.Object3D[]
  private state = -1
  constructor(private hall: Hall) {
    const { roof, bays } = hall
    const sign = roof.getObjectByName('hawker-sign')!
    this.parts = [roof, sign]
    this.root.name = 'Market lights'
    for (const [i, bay] of bays.entries()) {
      const fine = bay.getObjectByName('fine')!,
        far = bay.getObjectByName('far')!
      this.parts.push(bay, fine, far)
      this.stall(bayU(i), bay.position.z, () => bay.visible, () => bay.visible && fine.visible, () => bay.visible && far.visible)
    }
    for (const [x, z, s] of wings.food) {
      const show = () => true
      this.border(show, [x, 2.46, z + s * (1.47 + proud)], wall(0, s), [3.64, 0.96], [3.472, 0.754], 0.03)
      this.fade(show, [x, 3.264, z + s * (1.235 + proud)], wall(0, s), 3.58, 0.47, [0.5, 0.2, 0])
    }
    this.ceiling(() => roof.visible)
    this.border(() => roof.visible && sign.visible, [5.702 - proud, 2.984, -0.096], wall(-1, 0), [5.841, 0.979], [5.76, 0.917])
    for (const u of [19.15, 31.4])
      this.border(() => roof.visible, [u - 0.0765 - proud, 3.73, 0], wall(-1, 0), [3.782, 0.617], [3.696, 0.548])
    this.lit.build(3)
    this.wash.build(4)
    this.root.add(this.lit.mesh, this.wash.mesh)
    hall.root.add(this.root)
  }
  /** Light the margin a sign box leaves around its board, never the board. */
  private border(show: Show, [x, y, z]: Axis, face: [Axis, Axis], [w, h]: number[], [iw, ih]: number[], lift = 0) {
    const [[rx, , rz]] = face
    const top = h / 2 - (lift + ih / 2),
      bottom = h / 2 + (lift - ih / 2),
      side = (w - iw) / 2
    this.lit.quad(show, edge, [x, y + (h - top) / 2, z], face, w, top)
    this.lit.quad(show, edge, [x, y - (h - bottom) / 2, z], face, w, bottom)
    for (const s of [-1, 1]) {
      const a = (s * (w - side)) / 2
      this.lit.quad(show, edge, [x + rx * a, y + lift, z + rz * a], face, side, ih)
    }
  }
  /** Even bands from the lower edge to the upper one. */
  private fade(show: Show, at: Axis, face: [Axis, Axis], w: number, h: number, alpha: number[]) {
    const n = alpha.length - 1,
      rise = face[1]
    for (let i = 0; i < n; i++) {
      const f = ((i + 0.5) / n - 0.5) * h
      this.wash.quad(show, glow, [at[0] + rise[0] * f, at[1] + rise[1] * f, at[2] + rise[2] * f], face, w, h / n, [alpha[i], alpha[i + 1]])
    }
  }
  private stall(x: number, z: number, both: Show, fine: Show, far: Show) {
    const front = wall(0, 1)
    this.border(both, [x, 2.36, z + 0.12 + proud], front, [3.894, 0.891], [3.85, 0.83], 0.005)
    // The counter tube is set into the sign box, so only its foot shows.
    this.lit.quad(fine, lens, [x, 1.8965 - proud, z - 0.175], floorward, 3.734, 0.098)
    this.lit.quad(fine, lens, [x, 1.9055, z - 0.126 + proud], front, 3.734, 0.018)
    // Five shutter slats catch the sign from below. The far model is one box.
    for (let j = 0; j < 5; j++) {
      const alpha = 0.8 - 0.15 * j
      this.wash.quad(fine, glow, [x, 2.978 + j * 0.104, z + 0.039 + proud], front, 3.88, 0.052, [alpha, alpha - 0.08])
    }
    this.fade(far, [x, 3.106, z - 0.0255 + proud], front, 3.88, 0.53, [0.75, 0.4, 0.1])
    // The tube also reaches the counter and the tiles behind the cook.
    this.fade(fine, [x, 0.9555 + proud, z - 0.326], skyward, 3.95, 1, [0.35, 0.5, 0.25])
    this.fade(fine, [x, 1.55, z - 2.3175 + proud], front, 3.72, 1.26, [0.2, 0.36, 0.52, 0.64, 0.55])
  }
  private ceiling(show: Show) {
    for (let i = 0; i < 10; i++)
      for (const z of [-1.41, 4.02]) {
        const x = i * 4.05 - 5.61
        this.lit.quad(show, lens, [x, 3.588 - proud, z], floorward, 1.786, 0.191)
        for (const s of [-1, 1]) {
          this.lit.quad(show, lens, [x, 3.6345, z + s * (0.0955 + proud)], wall(0, s), 1.786, 0.093)
          this.lit.quad(show, lens, [x + s * (0.893 + proud), 3.6345, z], wall(s, 0), 0.191, 0.093)
        }
        // Each lamp hangs under a cross beam and warms a stretch of it.
        this.fade(show, [x, 4.2245 - proud, z], floorward, 0.34, 2.8, [0, 0.3, 0.65, 0.65, 0.3, 0])
      }
  }
  /** Call once hall.cover() has settled what this frame shows. */
  update() {
    const { hall } = this
    // showRamp() leaves nothing but the travelator walls.
    this.root.visible = hall.root.visible && hall.interior.visible
    if (!this.root.visible) return
    let state = 0
    for (const part of this.parts) state = state * 2 + +part.visible
    if (state === this.state) return
    this.state = state
    this.lit.select()
    this.wash.select()
  }
  dispose() {
    this.root.removeFromParent()
    for (const { mesh } of [this.lit, this.wash]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }
}

/** Nothing exists by day or before the first night visit to the hall. */
export function lightMarket(lights: MarketLights | undefined, g: Game, hall: Hall) {
  if (!(g as Game & { night?: boolean }).night) {
    lights?.dispose()
    return
  }
  if (!lights && !hall.root.visible) return
  lights ??= new MarketLights(hall)
  lights.update()
  return lights
}
