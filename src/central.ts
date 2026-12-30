import * as T from 'three'
import { cbdWings, cbd, cbdModel, cbdBase, cbdTower } from './cbd'
import { polygonCuts, inPoly, type Pt } from './geo'
import type { Game } from './game'
import { civicByName } from './districts'

// Keep all state specific to an instance of a world here. Shared geometry
// also lives in the guide and in souvenirs, and must survive a district jump.
export class Central {
  root = new T.Group()
  private buildings = new Map<number, T.Mesh>()
  private civic = new Map<string, T.Group>()
  private visible = new Map<number, T.Mesh>()
  constructor(scene: T.Scene) {
    scene.add(this.root)
    this.root.name = 'Downtown Core'
  }
  // Construct at most one mesh per warm-up call. Part of the skyline
  // enters range together when the market canopy opens at the ramp.
  private shell(index: number, far: boolean) {
    const id = far ? -index : index
    let m = this.buildings.get(id)
    if (!m) {
      m = cbdModel(index, far)
      m.visible = false
      this.buildings.set(id, m)
      this.root.add(m)
    }
    return m
  }
  warm(g: Game) {
    if (g.sea || g.won) return false
    for (const b of cbd.values()) {
      if (!g.sky[b.index] || g.taken.buildings[b.index]) continue
      const x = b.x - g.x,
        z = b.z - g.z
      const r2 = x * x + z * z
      if (r2 > Math.max(2730, g.d * 12) ** 2) continue
      const far = g.d > 395 || r2 > 1300 * 1300
      if (!this.buildings.has(far ? -b.index : b.index)) {
        this.shell(b.index, far)
        return true
      }
    }
    return false
  }
  update(g: Game, floor: (x: number, z: number) => number) {
    const { x, z } = g,
      d = g.visual
    this.root.visible = !g.indoors && !g.won
    if (!this.root.visible) return
    for (const m of this.visible.values()) m.visible = false
    this.visible.clear()
    for (const b of cbd.values()) {
      if (!g.sky[b.index] || g.taken.buildings[b.index]) continue
      const distance = Math.hypot(x - b.x, z - b.z)
      if (distance > Math.max(2550, d * 10)) continue
      const far = d > 395 || distance > 1190
      const mesh = this.shell(b.index, far)
      mesh.position.set(b.x, floor(b.x, b.z), b.z)
      mesh.visible = true
      this.visible.set(b.index, mesh)
    }
  }
  replaceCivic(name: string, visible: boolean, close: boolean, y: number) {
    const site = civicByName.get(name)
    if (!site) return false
    let m = this.civic.get(name)
    const draw = visible && !close
    if (!m && draw) {
      m = site.makeFar()
      this.root.add(m)
      this.civic.set(name, m)
    }
    if (m) {
      m.visible = draw
      m.position.set(site.x, y, site.z)
    }
    return draw
  }
  cover(cam: T.Vector3, target: T.Vector3, d: number, shader = false) {
    if (!this.root.visible || d > 630) return
    const dx = cam.x - target.x,
      dz = cam.z - target.z,
      dy = cam.y - target.y
    const length = Math.hypot(dx, dz) || 0.1
    const cuts: number[] = []
    const crosses = (plan: Pt[], height: number) => {
      if (height < target.y - 0.4 * d) return false
      // A camera inside a tower sees the back of its windows. Hide only
      // that building until the lens clears it. The GPU can cut through
      // other obstructions without dropping the rest of the skyline.
      if (shader) return cam.y < height && inPoly(cam.x, cam.z, plan)
      for (const o of [0, -0.28, 0.28]) {
        const x = target.x + (dz * d * o) / length,
          z = target.z - (dx * d * o) / length
        if (inPoly(x, z, plan) && target.y - d * 0.12 < height) return true
        cuts.length = 0
        polygonCuts([x, z], [cam.x, cam.z], plan, cuts)
        if (cuts.some((t) => target.y + t * dy - (1 - t) * d * 0.21 < height)) return true
      }
      return false
    }
    for (const [i, m] of this.visible) {
      const b = cbd.get(i)!
      if (Math.abs(target.x - b.x) > length + d + 150 || Math.abs(target.z - b.z) > length + d + 150) continue
      const floor = m.position.y
      m.visible = !(
        crosses(cbdTower(i)!, floor + b.height) ||
        (b.podiumHeight > 0 && crosses(cbdBase(i)!, floor + b.podiumHeight)) ||
        cbdWings(i)?.some((w) => crosses(w.points, floor + w.height))
      )
    }
    for (const [name, m] of this.civic) {
      if (!m.visible) continue
      const b = civicByName.get(name)!
      if (
        Math.hypot(b.x - target.x, b.z - target.z) < length + d + b.radius &&
        crosses(b.points, b.height + m.position.y)
      )
        m.visible = false
    }
  }
}
