import * as T from 'three'
import { aircraft, previousPosition, type Aircraft } from './aviation'
import { smooth } from './geo'

// Split a tapered, translucent stroke along the aircraft's last few
// seconds of motion. All geometry is shared by both wings of one plane.
const slices = 12
export class JetWake {
  private pos = new T.BufferAttribute(new Float32Array(3 * (slices + 1) * 4), 3)
  private material = new T.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    fog: false,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  mesh: T.Mesh
  constructor() {
    const geo = new T.BufferGeometry()
    const colors: number[] = [],
      indices: number[] = []
    for (let side = 0; side < 2; side++)
      for (let i = 0; i <= slices; i++) {
        const j = (side * (slices + 1) + i) * 2
        const alpha = (1 - i / slices) ** 1.32
        for (let n = 0; n < 2; n++) colors.push(0.85, 0.95, 1, alpha)
        if (i < slices) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
      }
    this.material.forceSinglePass = true
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
    geo.setAttribute('position', this.pos.setUsage(T.DynamicDrawUsage))
    geo.setIndex(indices)
    this.mesh = new T.Mesh(geo, this.material)
    this.mesh.name = 'Wing trails'
    this.mesh.frustumCulled = false
  }
  update(t: Aircraft, range: number, d: number) {
    this.material.opacity =
      0.88 * smooth(180, 490, t.lift) * (1 - smooth(5900, 8200, range)) * (1 - smooth(580, 1450, d))
    this.mesh.visible = this.material.opacity > 0.004
    if (!this.mesh.visible) return
    const { length, span, h } = aircraft[t.idx]
    const cx = Math.sin(t.yaw),
      cz = Math.cos(t.yaw)
    const radius = span * 0.443
    const time = (length * 0.25) / Math.max(1, t.speed)
    const dur = 1.45 + 2.75 * smooth(650, 4910, range)
    const w = 1.16 + 4 * smooth(450, 4900, range)
    for (let i = 0; i <= slices; i++) {
      const k = i / slices
      const p = previousPosition(t, time + k * dur)
      for (let side = 0; side < 2; side++) {
        const j = (side * (slices + 1) + i) * 2,
          off = side ? radius : -radius
        const y = p.h + h + off * Math.sin(t.roll) + span * 0.01
        const r = (0.62 + k * 0.69) * w
        this.pos.setXYZ(j, p.x + cx * (off + r), y + r * 0.42, p.z + cz * (off + r))
        this.pos.setXYZ(j + 1, p.x + cx * (off - r), y - r * 0.42, p.z + cz * (off - r))
      }
    }
    this.pos.needsUpdate = true
  }
}
