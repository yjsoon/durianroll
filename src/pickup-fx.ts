import * as T from 'three'
import { kopiDuration, pullRadius } from './combo'
import { mulberry, smooth } from './geo'
import type { Game } from './game'

const palette = [0xffdb43, 0xffffff, 0xff685d, 0x23ffee].map((c) => new T.Color(c))
const capacity = 60

/** One draw for the little diamonds above a pickup. The live prefix of
 * the pool is dense, even when an older, longer burst outlasts a new one. */
export class Sparks {
  readonly mesh = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), capacity)
  private readonly pool = Array.from({ length: capacity }, () => ({
    at: new T.Vector3(),
    v: new T.Vector3(),
    life: 0,
    angle: 0,
    tint: 0,
  }))
  private random = mulberry(814)
  private transform = new T.Object3D()
  constructor() {
    const m = this.mesh
    m.name = 'Pickup sparks'
    m.frustumCulled = false
    m.setColorAt(0, palette[0])
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.instanceColor!.setUsage(T.DynamicDrawUsage)
    this.clear()
  }
  clear() {
    this.mesh.count = 0
    this.mesh.visible = false
  }
  burst(g: Game, crest: number, hero: boolean) {
    const d = g.visual,
      speed = d * (hero ? 1.5 : 1.12)
    const m = this.mesh
    const n = Math.min(capacity - m.count, hero ? 15 : 6)
    for (let i = 0; i < n; i++) {
      const p = this.pool[m.count++]
      p.at.set(g.x, crest + d * 0.71, g.z)
      p.v.set(Math.sin(i * 2.4), this.random() * 1.55, Math.cos(i * 2.4)).multiplyScalar(speed)
      p.life = hero ? 0.61 : 0.41
      p.angle = 0
      p.tint = i % palette.length
    }
  }
  update(dt: number, d: number) {
    const m = this.mesh,
      o = this.transform
    for (let i = m.count - 1; i >= 0; i--) {
      const p = this.pool[i]
      p.life -= dt
      if (p.life <= 0) {
        this.pool[i] = this.pool[--m.count]
        this.pool[m.count] = p
        continue
      }
      p.v.y -= dt * d * 4
      p.at.addScaledVector(p.v, dt)
      p.angle += dt * 7
    }
    m.visible = m.count > 0
    if (!m.visible) return
    for (let i = 0; i < m.count; i++) {
      const p = this.pool[i]
      const size = d * 0.085 * p.life
      o.position.copy(p.at)
      o.scale.set(size, size * 1.8, size)
      o.rotation.z = p.angle
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, palette[p.tint])
    }
    m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true
  }
}

// Three tapered ribbons curl from the pickup radius to the fruit. Their
// cross sections have a coloured shadow, a gold band and a cream edge.
// Store one static mesh, independent of the rotation of the durian.
function currents() {
  const xyz: number[] = [],
    rgb: number[] = [],
    index: number[] = []
  const bands = [0xd96211, 0xff9d13, 0xffdf17, 0xfffee2].map((c) => new T.Color(c))
  const vertex = (x: number, y: number, z: number, band: number) => {
    xyz.push(x, y, z)
    const c = bands[band]
    rgb.push(c.r, c.g, c.b)
  }
  const n = 36
  for (let arm = 0; arm < 3; arm++) {
    const angle = (arm * Math.PI * 2) / 3
    for (let i = 0; i <= n; i++) {
      const f = i / n
      const a = angle + f * 2.64
      const r = 1 - 0.26 * f
      const height = 0.072 + 0.04 * f + 0.225 * f * f * f
      const width = Math.sin(Math.PI * f) ** 0.65 * (0.017 + 0.042 * f)
      const c = Math.cos(a),
        s = Math.sin(a)
      const at = xyz.length / 3
      for (let k = 0; k < 4; k++) {
        const h = k / 3 - 0.5
        vertex(c * (r - width * h * 0.73), height + width * h, s * (r - width * h * 0.73), k)
        if (i && k) index.push(at + k - 5, at + k - 1, at + k, at + k - 5, at + k, at + k - 4)
      }
    }
    // Shorter, detached flicks higher up, with a four-point sparkle.
    for (let j = 0; j < 3; j++) {
      const a = angle + 2.69 + j * 0.285
      const s = Math.sin(a),
        c = Math.cos(a)
      const r = 0.74 - 0.03 * j,
        height = 0.337 + 0.092 * j
      const w = [0.026, 0.076, 0.032][j]
      const at = xyz.length / 3
      vertex(c * r, height, s * r, 3)
      for (let k = 0; k < 8; k++) {
        const rad = k % 2 === 0 ? w : w * 0.33,
          phase = (k * Math.PI) / 4
        // A radial star reads from the front. Tilt it out over the
        // table edge to keep it visible from the high market camera.
        const x = rad * Math.cos(phase),
          y = rad * Math.sin(phase) * 1.35
        vertex(c * (r - y * 0.44) - s * x, height + y, s * (r - y * 0.44) + c * x, k % 2 ? 3 : 2)
        index.push(at, at + k + 1, at + ((k + 1) % 8) + 1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(index)
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  return geo
}

export class KopiPull {
  readonly mesh = new T.Mesh(currents(), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  constructor() {
    this.mesh.name = 'Golden kopi'
    this.mesh.visible = false
  }
  update(g: Game, d: number, floor: number) {
    const m = this.mesh,
      left = g.kopiLeft
    m.visible = left > 0 && g.indoors && g.roof <= 0.12
    if (!m.visible) return
    const t = kopiDuration - left
    const pulse = g.steady ? 0 : Math.sin(t * 7) * 0.016
    const r = Math.min(d * 0.986, pullRadius(g.d)) * (0.94 + pulse)
    const reveal = smooth(0, 0.23, t) * smooth(0, 0.52, left)
    m.rotation.y = g.steady ? 0.1 : -t * 2.55
    m.position.set(g.x, floor + 0.06, g.z)
    m.scale.set(r * (0.42 + 0.58 * reveal), d * reveal, r * (0.42 + 0.58 * reveal))
  }
}
