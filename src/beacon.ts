import * as T from 'three'
import type { Game } from './game'

/** One marker shared by aircraft, harbour and collection targets. The ring
 * is depth tested against the district so it doesn't cover the fruit. */
export class Beacon {
  private beacon?: T.Group
  hide() {
    if (this.beacon) this.beacon.visible = false
  }
  point(root: T.Group | T.Scene, g: Game, x: number, z: number, y: number) {
    if (!this.beacon) {
      const group = (this.beacon = new T.Group())
      root.add(group)
      const gold = new T.MeshBasicMaterial({ color: 0xffd02c, fog: false })
      const line = new T.MeshBasicMaterial({ color: 0x493048, fog: false })
      const shaft = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.72, 9), gold)
      shaft.position.y = 1.06
      group.add(shaft)
      const tip = new T.Mesh(new T.ConeGeometry(0.63, 0.89, 9), gold)
      tip.rotation.x = Math.PI
      tip.position.y = 0.53
      group.add(tip)
      const rim = new T.Mesh(new T.ConeGeometry(0.67, 0.96, 9), line)
      rim.rotation.x = Math.PI
      rim.position.y = 0.415
      group.add(rim)
      rim.material.side = T.BackSide
      const ring = new T.Mesh(new T.TorusGeometry(1.5, 0.089, 6, 30), gold)
      ring.rotation.x = Math.PI * 0.5
      ring.position.y = -0.34
      group.add(ring)
    }
    this.beacon.visible = true
    const s = g.visual * 0.15 + Math.hypot(g.x - x, g.z - z) * 0.017
    this.beacon.position.set(x, y + s * (0.47 + (g.steady ? 0 : 0.14 * Math.sin(5 * g.streetTime))), z)
    this.beacon.scale.setScalar(s)
  }
}
