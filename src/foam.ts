import * as T from 'three'

// One translucent draw for the trails, bow wave and expanding ripples.
// Positions are world space. An old ripple keeps its original centre and size.
const aqua = new T.Color(0x92f4ed),
  white = new T.Color(0xfafff8)
const cap = 670
export class Foam {
  private position = new T.BufferAttribute(new Float32Array(cap * 4 * 3), 3).setUsage(T.DynamicDrawUsage)
  private tint = new T.BufferAttribute(new Uint8Array(cap * 4 * 4), 4, true).setUsage(T.DynamicDrawUsage)
  readonly mesh = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
  )
  private n = 0
  constructor() {
    const indices = new Uint16Array(6 * cap)
    for (let i = 0; i < cap; i++) {
      const k = i * 4
      indices.set([k, k + 1, k + 2, k + 2, k + 1, k + 3], i * 6)
    }
    const g = this.mesh.geometry
    g.setIndex(new T.BufferAttribute(indices, 1))
    g.setAttribute('position', this.position)
    g.setAttribute('color', this.tint)
    g.boundingSphere = new T.Sphere(new T.Vector3(), 1e6)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
    this.mesh.visible = false
  }
  begin() {
    this.n = 0
  }
  // Each edge is a cross section, from its inner transparent edge to the white crest.
  band(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    wx: number,
    wz: number,
    u: number,
    v: number,
    w: number,
    du: number,
    dw: number,
    wu: number,
    ww: number,
    opacity: number,
    rim = false,
    tint?: T.Color,
  ) {
    if (this.n >= cap * 4 || opacity < 0.018) return
    const i = this.n
    const p = this.position,
      c = this.tint
    p.setXYZ(i, x + dx, y, z + dz)
    p.setXYZ(i + 1, x + dx + wx, y, z + dz + wz)
    p.setXYZ(i + 2, u + du, v, w + dw)
    p.setXYZ(i + 3, u + du + wu, v, w + dw + ww)
    const a = tint ?? (rim ? white : aqua),
      b = tint ?? white
    const fade = (rim ? 0.86 : 0.095) * opacity
    c.setXYZW(i, a.r, a.g, a.b, fade)
    c.setXYZW(i + 1, b.r, b.g, b.b, opacity)
    c.setXYZW(i + 2, a.r, a.g, a.b, fade)
    c.setXYZW(i + 3, b.r, b.g, b.b, opacity)
    this.n += 4
  }
  ring(
    x: number,
    y: number,
    z: number,
    r: number,
    thickness: number,
    alpha: number,
    phase: number,
    broken = false,
  ) {
    let c = 1,
      s = 0
    const segments = 40
    for (let i = 1; i <= segments; i++) {
      const a = (i * 2 * Math.PI) / segments,
        ca = Math.cos(a),
        sa = Math.sin(a)
      const t = thickness * (0.75 + 0.25 * Math.sin(i * 1.73 + phase))
      if (!broken || Math.cos(i * 1.08 + phase) < 0.75)
        this.band(x, y, z, c * r, s * r, c * t, s * t, x, y, z, ca * r, sa * r, ca * t, sa * t, alpha, true)
      c = ca
      s = sa
    }
  }
  end() {
    this.mesh.visible = this.n > 0
    this.mesh.geometry.setDrawRange(0, this.n * 1.5)
    if (!this.n) return
    for (const att of [this.position, this.tint]) {
      att.clearUpdateRanges()
      att.addUpdateRange(0, this.n * att.itemSize)
      att.needsUpdate = true
    }
  }
}
