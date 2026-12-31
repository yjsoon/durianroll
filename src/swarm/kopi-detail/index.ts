import * as T from 'three'
import { Art, cream, mat, teal } from '../../art'

// Hall coordinates: U down the aisle, Y up, V across it. The fourth service
// rail under the canopy runs above this line of tables (hall.ts, canopy()).
export const rail = { y: 4.635, v: 1.428 }
/** Between the cross beams, and clear of the exit sign at U 31.4. */
export const spots = [-2.61, 4.038, 10.98, 17.334, 23.982, 30]
/** Above every lens height at which the hall still draws its roof. */
export const height = 4
/** Radians a second. The Soundwalk times its whirr to these, five blades a turn. */
export const speeds = [4.1, 3.7]

function rotor() {
  const a = new Art()
  for (let i = 0; i < 5; i++) {
    const t = i * Math.PI * 0.4,
      c = Math.cos(t),
      s = -Math.sin(t)
    a.box(0x377d76, 0.664 * c, 0, 0.664 * s, 1.101, 0.039, 0.17, t, 0, 0.091)
    a.box(0x94e0c9, 1.13 * c, 0, 1.13 * s, 0.114, 0.044, 0.17, t)
  }
  return a.cyl(teal, 0, -0.015, 0, 0.36, 0.156).cyl(cream, 0, -0.117, 0, 0.258, 0.076).geo()
}
function mounts() {
  const a = new Art()
  for (const u of spots) {
    a.box(0x5c726e, u, rail.y, rail.v, 0.15, 0.1, 0.1)
    a.cyl(cream, u, 4.555, rail.v, 0.13, 0.07)
    a.cyl(0x315b58, u, (rail.y + height) / 2, rail.v, 0.053, rail.y - height)
    a.cyl(cream, u, height + 0.085, rail.v, 0.15, 0.05)
  }
  const m = a.mesh(false)
  m.name = 'fan mounts'
  return m
}

/** The food centre's ceiling fans. Only the rotors turn; neither part casts a shadow. */
export class CeilingFans {
  readonly root = new T.Group()
  readonly rotors = new T.InstancedMesh(rotor(), mat, spots.length)
  private turn = new T.Matrix4()
  constructor() {
    this.root.name = 'ceiling fans'
    this.root.add(mounts(), this.rotors)
    this.update(0, false)
  }
  /** Steady mode leaves the blades where they stopped. */
  update(seconds: number, steady: boolean) {
    if (steady) return
    for (const [i, u] of spots.entries()) {
      // Start each at its own angle, so no two swing round in step.
      this.turn.makeRotationY(seconds * speeds[i % 2] + i * 0.47).setPosition(u, height, rail.v)
      this.rotors.setMatrixAt(i, this.turn)
    }
    this.rotors.instanceMatrix.needsUpdate = true
  }
}
