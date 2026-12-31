import * as T from 'three'
import { Art, cream, ink, white } from '../../art'
import type { View } from '../../view'

// A sealed tumbler. Leave open windows between the ribs rather than
// sorting dozens of transparent faces against the spikes in both renderers.
function tumbler(tint: number) {
  const a = new Art()
  a.cyl(ink, 0, 0.025, 0, 0.67, 0.05)
  a.cyl(tint, 0, 0.065, 0, 0.69, 0.052)
  a.cyl(cream, 0, 0.104, 0, 0.68, 0.026)
  for (let i = 0; i < 6; i++) {
    const t = (i * Math.PI) / 3
    a.box(0xb7f4fe, 0.327 * Math.sin(t), 0.413, 0.327 * Math.cos(t), 0.026, 0.61, 0.018, t)
    a.box(white, 0.34 * Math.sin(t), 0.572, 0.34 * Math.cos(t), 0.041, 0.16, 0.018, t)
  }
  a.cyl(ink, 0, 0.719, 0, 0.73, 0.043)
  a.cyl(tint, 0, 0.759, 0, 0.76, 0.056)
  a.cyl(cream, 0, 0.794, 0, 0.678, 0.034)
  a.cyl(tint, 0, 0.818, 0, 0.526, 0.021)
  for (let i = 0; i < 5; i++) a.cyl(i % 2 ? white : 0xe72e43, 0.1, 0.836 + i * 0.036, 0, 0.087, 0.037)
  const glass = a.mesh(false)
  // Enamel-sized souvenir, like the other small favourites on the shell.
  glass.scale.setScalar(1.24)
  return glass
}

// Clip each face of a 12-sided glass to the moving waterline. The cut
// edges also form the foam cap, even sideways or completely upside down.
const bottom = Array.from({ length: 12 }, (_, i) =>
  new T.Vector3(0.32 * Math.sin(i * Math.PI / 6), 0.11, 0.32 * Math.cos(i * Math.PI / 6)),
)
const top = bottom.map(p => p.clone().setY(0.71))
const faces = [bottom, top, ...bottom.map((p, i) => [p, bottom[(i + 1) % 12], top[(i + 1) % 12], top[i]])]
const cut = [new T.Vector3(), new T.Vector3()], anchor = new T.Vector3(), up = new T.Vector3()
const polygon: T.Vector3[] = []
const impulse = new T.Quaternion(), rotation = new T.Quaternion()
const inverse = new T.Quaternion(), foam = new T.Color(0xffedb0)
const unlit = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })

export class Cup {
  readonly glass: T.Mesh
  private readonly surface = new T.Vector3(0, 1, 0)
  private readonly tint: T.Color
  private readonly fill = new T.BufferGeometry()
  // Twelve clipped quads, two clipped ends and at most fourteen cap edges.
  private readonly xyz = new T.BufferAttribute(new Float32Array(72 * 9), 3)
  private readonly rgb = new T.BufferAttribute(new Float32Array(72 * 9), 3)
  private level = 0
  private count = 0
  constructor(color: number) {
    this.glass = tumbler(color)
    this.tint = new T.Color(color)
    const g = this.fill
    g.setAttribute('position', this.xyz.setUsage(T.DynamicDrawUsage))
    g.setAttribute('color', this.rgb.setUsage(T.DynamicDrawUsage))
    // Fixed conservative envelope, inside the lid and foot. A finite
    // draw range keeps this changing mesh out of the static pile sheet.
    g.boundingBox = new T.Box3(new T.Vector3(-0.32, 0.11, -0.32), new T.Vector3(0.32, 0.71, 0.32))
    g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere())
    g.setDrawRange(0, 0)
    const liquid = new T.Mesh(g, unlit)
    liquid.name = 'Kopi • pour'
    this.glass.add(liquid)
  }
  private vertex(v: T.Vector3, color: T.Color, shade: number) {
    this.xyz.setXYZ(this.count, v.x, v.y, v.z)
    this.rgb.setXYZ(this.count++, color.r * shade, color.g * shade, color.b * shade)
  }
  update(view: View, parts: number, dt: number, hot?: { tint: number; level: number }) {
    const pivot = this.glass.parent!
    const { steady, traction } = view.game
    inverse.multiplyQuaternions(view.shell.quaternion, pivot.quaternion).invert()
    // Lag roll and bank a little on hard steering. Orbit alone has no effect.
    up.set(steady ? 0 : 0.38 * traction.lean, 1, steady ? 0 : 0.42 * traction.brake)
      .normalize().applyQuaternion(inverse)
    if (hot) this.tint.setHex(hot.tint)
    const target = hot?.level ?? 0.24 + parts * 0.31
    const snap = steady || !dt
    // Lerp can leave a suddenly inverted drink stuck at the base. Rotate
    // along the shortest arc, including a half-turn after a hard tumble.
    if (snap) this.surface.copy(up)
    else {
      impulse.setFromUnitVectors(this.surface, up)
      rotation.identity().slerp(impulse, 1 - Math.exp(-13 * dt))
      this.surface.applyQuaternion(rotation).normalize()
    }
    this.level += (target - this.level) * (snap ? 1 : 1 - Math.exp(-9 * dt))
    // Approximate the volume with the projected half-depth of an inscribed
    // ellipsoid. Unlike a local-Y scale this stays filled on inversion.
    const n = this.surface
    const offset = 0.41 * n.y + (2 * this.level - 1) * (0.32 - 0.02 * n.y * n.y)
    let first = true
    this.count = 0
    for (let i = 0; i < faces.length; i++) {
      const face = faces[i]
      let a = face.at(-1)!, h = n.dot(a) - offset, ends = 0
      polygon.length = 0
      for (const b of face) {
        const k = n.dot(b) - offset
        if ((h < 0) !== (k < 0)) polygon.push(cut[ends++].lerpVectors(a, b, h / (h - k)))
        if (k < 0) polygon.push(b)
        a = b
        h = k
      }
      if (ends === 2) {
        if (first) {
          anchor.copy(cut[0])
          first = false
        } else if (!anchor.equals(cut[0]) && !anchor.equals(cut[1])) {
          this.vertex(anchor, foam, 1)
          this.vertex(cut[0], foam, 1)
          this.vertex(cut[1], foam, 1)
        }
      }
      const shade = i < 2 ? 0.72 : 0.81 + Math.sin(i * Math.PI / 6) * 0.19
      for (let j = 2; j < polygon.length; j++) {
        this.vertex(polygon[0], this.tint, shade)
        this.vertex(polygon[j - 1], this.tint, shade)
        this.vertex(polygon[j], this.tint, shade)
      }
    }
    this.fill.setDrawRange(0, this.count)
    this.xyz.needsUpdate = this.rgb.needsUpdate = true
  }
}
