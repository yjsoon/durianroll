import * as T from 'three'
import { clamp, smooth } from './geo'
import type { Game } from './game'
import { hallLocal, hallFloor, heading } from './market'
import { sandFloor } from './beaches'
import { tileLevel } from './rows'
import { pitchAt } from './road-level'

// A little ambient occlusion reads better than a second, hard-edged
// directional shadow. The five rings have enough vertices to hug the
// hinges at both ends of the market exit, even in the software renderer.
const count = 32
const rings = [
  [0.001, 1],
  [0.14, 0.98],
  [0.27, 0.73],
  [0.415, 0.43],
  [0.55, 0.23],
  [0.65, 0],
]
function spot() {
  const a: number[] = [],
    c: number[] = [],
    i: number[] = []
  for (const [j, [r, alpha]] of rings.entries()) {
    for (let k = 0; k < count; k++) {
      const phi = (2 * Math.PI * k) / count
      a.push(r * Math.cos(phi), 0, r * Math.sin(phi))
      c.push(1, 1, 1, alpha)
      if (!j) continue
      const f = (j - 1) * count + k,
        n = (j - 1) * count + ((k + 1) % count)
      i.push(f, n, n + count, f, n + count, f + count)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(a, 3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('color', new T.Float32BufferAttribute(c, 4))
  geo.setIndex(i)
  geo.computeVertexNormals()
  const m = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ color: 0x282136, vertexColors: true, transparent: true, depthWrite: false }),
  )
  m.name = 'Contact shadow'
  m.frustumCulled = false
  return m
}
const sn = Math.sin(heading),
  cs = Math.cos(heading)
export class Grounding {
  readonly shadow = spot()
  private wasRamp = false
  floor = 0
  slopeX = 0
  slopeZ = 0
  ramp = false
  hallU = 0
  update(g: Game, d: number, terrain: number, wet: boolean, sand = false) {
    const m = this.shadow
    m.visible = !g.won
    if (!m.visible) return 0
    const hall = g.indoors
    const x = g.x,
      z = g.z,
      u = hall ? hallLocal(x, z).u : 0
    const slope = hall && u > 35 - 0.8 * d && u < 46 + 0.8 * d
    const arch = hall ? hallFloor(u) : g.highwayY
    // All ordinary props share a grade measured from the local footway.
    // The tile surface is at +63 mm and the raised ramp ribs at +94 mm.
    const base = g.underLink?.source.startsWith('five/')
      ? tileLevel
      : hall
        ? 0.063
        : g.carriage
          ? 0.022
          : g.underBlock
            ? 0.082
            : sand
              ? sandFloor
              : 0.039
    this.slopeX = this.slopeZ = 0
    this.ramp = slope
    this.hallU = u
    this.floor = terrain + arch + base + g.roof
    const relief = slope ? smooth(34.17, 35.14, u) * smooth(46.72, 45.92, u) : 0
    const radius = wet
      ? 0.85
      : g.slide.supported
        ? 0.61
        : clamp(1 + g.traction.compress(g.elapsed) * 0.26 - g.traction.falling * 0.18, 0.78, 1.19)
    const lift = d * 0.0021
    const shadowY = hall ? 0.077 + 0.027 * relief : g.underBlock ? 0.089 : g.carriage ? 0.052 : 0.086
    const obstruction = g.roof / d
    m.position.set(
      x,
      terrain + arch + (wet ? 0.001 : sand ? sandFloor + Math.max(0.002, lift) : Math.max(shadowY, lift)),
      z,
    )
    m.scale.setScalar(d * radius)
    m.material.opacity = wet
      ? 0.13
      : (0.57 - 0.34 * smooth(0.008, 0.51, obstruction)) * (1 - g.traction.falling * 0.35)
    if (slope || this.wasRamp) {
      const p = m.geometry.getAttribute('position') as T.BufferAttribute
      for (let i = 0; i < p.count; i++) {
        const offU = (p.getX(i) * sn - p.getZ(i) * cs) * d * radius
        p.setY(i, slope ? (hallFloor(u + offU) - arch) / (d * radius) : 0)
      }
      p.needsUpdate = true
      this.wasRamp = slope
    }
    if (g.carriage) {
      const { road, at, lateral } = g.carriage
      const grade = pitchAt(road, at, lateral),
        yaw = road.point(at).yaw
      this.slopeX = Math.sin(yaw) * Math.tan(grade)
      this.slopeZ = -Math.cos(yaw) * Math.tan(grade)
      m.rotation.set(grade, -yaw, 0, 'YXZ')
    } else m.rotation.set(0, 0, 0)
    // Correct for the perpendicular distance from a sphere to a ramp.
    return wet ? 0 : base + 0.021 * relief + 0.5 * d * (Math.sqrt(1 + (4.22 / 11) ** 2) - 1) * relief
  }
}
