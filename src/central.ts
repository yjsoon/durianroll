import * as T from 'three'
import { warmCbdAtlas, cbdMaterial } from './cbd-atlas'
import { nightOffices, officeAtlas } from './night/offices'
import { malls } from './malls'
import { mallModel } from './mall-art'
import { cbdWings, cbd, cbdModel, cbdBase, cbdTower } from './cbd'
import { polygonCuts, inPoly, type Pt } from './geo'
import type { Game } from './game'
import { standIns } from './districts'

// Keep all state specific to an instance of a world here. Shared geometry
// also lives in the guide and in souvenirs, and must survive a district jump.
export class Central {
  root = new T.Group()
  private offices?: T.MeshLambertMaterial
  // All towers share the office atlas and shader. One shell is enough
  // to prime both after the view has applied its sightline material.
  officeShell?: T.Mesh
  private afterDark = false
  lightOffices(enabled: boolean) {
    if (this.afterDark === enabled) return
    this.afterDark = enabled
    if (!this.offices) return
    // Sightline may have cloned this material for the camera cutout. Both
    // share one uniform and must sample the same artwork after each toggle.
    const map = enabled ? officeAtlas() : cbdMaterial().map
    this.offices.userData.windowLights.value = +enabled
    this.offices.map = map
    this.offices.userData.afterDark = enabled
    for (const mesh of this.buildings.values()) {
      const m = mesh.material as T.MeshLambertMaterial
      if (m !== this.offices && m.userData.windowLights) {
        m.map = map
        m.userData.afterDark = enabled
      }
    }
  }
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
      m = malls.has(index) ? mallModel(index, far) : cbdModel(index, far)
      if (!malls.has(index) && typeof document !== 'undefined') {
        m.material = this.offices ??= nightOffices(this.afterDark)
        this.officeShell ??= m
      }
      m.visible = false
      this.buildings.set(id, m)
      this.root.add(m)
    }
    return m
  }
  warm(g: Game) {
    if (g.sea || g.won) return false
    // The ramp reveals distant civic silhouettes together. Prime one in
    // the existing cache; replaceCivic still owns visibility and elevation.
    if (g.indoors) {
      for (const [name, site] of standIns) {
        if (this.civic.has(name)) continue
        const range = Math.max(Math.abs(site.x - g.x), Math.abs(site.z - g.z))
        if (range < 620 || range > 1690) continue
        this.civicShell(name).visible = false
        return true
      }
    }
    for (const b of cbd.values()) {
      if (!g.sky[b.index] || g.taken.buildings[b.index]) continue
      const x = b.x - g.x,
        z = b.z - g.z
      const r2 = x * x + z * z
      if (r2 > Math.max(2730, g.d * 12) ** 2) continue
      const far = g.d > 395 || r2 > 1300 * 1300
      if (!this.buildings.has(far ? -b.index : b.index)) {
        if (warmCbdAtlas()) return true
        this.shell(b.index, far)
        return true
      }
    }
    // At the end of the travelator several distant malls enter the
    // skyline at once. Only prime the nearby low-detail shells.
    if (g.indoors) {
      for (const b of malls.values()) {
        if (this.buildings.has(-b.index) || !g.sky[b.index] || g.taken.buildings[b.index]) continue
        if (Math.hypot(b.x - g.x, b.z - g.z) > 1330) continue
        this.shell(b.index, true)
        return true
      }
    }
    return false
  }
  // Reuse the same simplified mesh above 40 m, on cargo and behind
  // streamed streets. A near facade has its own movable pier indices.
  private shops = new Map<number, T.Mesh>()
  hideMall(i: number) {
    const m = this.shops.get(i)
    if (m) m.visible = false
    this.shops.delete(i)
  }
  updateMalls(g: Game, floor: (x: number, z: number) => number, details?: Map<number, T.Group>) {
    if (!this.root.visible) return
    for (const m of this.shops.values()) m.visible = false
    this.shops.clear()
    for (const b of malls.values()) {
      if (details?.has(b.index) || !g.sky[b.index] || g.taken.buildings[b.index]) continue
      if (Math.hypot(b.x - g.x, b.z - g.z) > Math.max(1250, g.visual * 9)) continue
      const mesh = this.shell(b.index, true)
      mesh.position.set(b.x, floor(b.x, b.z), b.z)
      mesh.visible = true
      this.shops.set(b.index, mesh)
    }
  }
  update(g: Game, floor: (x: number, z: number) => number, details?: Map<number, T.Group>) {
    const { x, z } = g,
      d = g.visual
    this.root.visible = !g.indoors && !g.won
    if (!this.root.visible) return
    for (const m of this.visible.values()) m.visible = false
    this.visible.clear()
    this.updateMalls(g, floor, details)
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
  private civicShell(name: string) {
    const mesh = standIns.get(name)!.makeFar()
    this.root.add(mesh)
    this.civic.set(name, mesh)
    return mesh
  }
  replaceCivic(name: string, visible: boolean, close: boolean, y: number) {
    const site = standIns.get(name)
    if (!site) return false
    let m = this.civic.get(name)
    const draw = visible && !close
    if (!m && draw) m = this.civicShell(name)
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
      // The camera can sit inside the outline and still be outside
      // the building, under the porte-cochère or on a covered driveway.
      if (b.arcade && Math.max(cam.y, target.y) <= floor + b.arcade.clearance) {
        m.visible = !b.arcade.parts.some((p) => crosses(p.wall, floor + b.arcade!.clearance))
        continue
      }
      m.visible = !(
        crosses(cbdTower(i)!, floor + b.height) ||
        (b.podiumHeight > 0 && crosses(cbdBase(i)!, floor + b.podiumHeight)) ||
        cbdWings(i)?.some((w) => crosses(w.points, floor + w.height))
      )
    }
    for (const [id, m] of this.shops) {
      const b = malls.get(id)!
      if (Math.abs(target.x - b.x) > length + d + 260 || Math.abs(target.z - b.z) > length + d + 260) continue
      m.visible =
        !crosses(b.points, b.podium + m.position.y) &&
        !b.sections.some((t) => crosses(t.points, t.height + m.position.y))
    }
    for (const [name, m] of this.civic) {
      if (!m.visible) continue
      const b = standIns.get(name)!
      if (
        Math.hypot(b.x - target.x, b.z - target.z) < length + d + b.radius &&
        crosses(b.points, b.height + m.position.y)
      )
        m.visible = false
    }
  }
}
