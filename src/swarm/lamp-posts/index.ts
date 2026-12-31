import * as T from 'three'
import { Art, mat } from '../../art'

// One trackside floodlight bay. The mast stands at the origin and the lamps
// hang over the road towards -X. Bays repeat every `pitch` metres along Z.
export const pitch = 24
const steel = 0xb9c8d6,
  pale = 0xdce7ef,
  dark = 0x4a5d70
const reach = -5.2,
  heads = [-10, -6, -2, 2, 6, 10],
  end = 11.7
type Point = [x: number, y: number, z: number]

// Both renderers draw one flat alpha per halo disc. Lite has no additive
// blending, so normal blending keeps the two looking alike.
const light = new T.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  fog: false,
  toneMapped: false,
})
light.name = 'lamp-posts-light'

/** A tube with `sides` faces through points in one plane, facing outwards. */
function tube(a: Art, color: number, path: Point[], radii: number[], sides: number) {
  const points = path.map((p) => new T.Vector3(...p))
  const across = new T.Vector3(),
    out = new T.Vector3(),
    n = new T.Vector3()
  const p: number[] = [],
    normals: number[] = [],
    index: number[] = []
  points.forEach((at, i) => {
    const along = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize()
    // The mast bends in XY, so Z is always across it. Truss chords run along Z.
    across.set(0, 0, 1)
    if (Math.abs(along.z) > 0.9) across.set(1, 0, 0)
    out.crossVectors(across, along).normalize()
    for (let k = 0; k < sides; k++) {
      const t = (k / sides) * Math.PI * 2
      n.copy(across).multiplyScalar(Math.cos(t)).addScaledVector(out, -Math.sin(t))
      p.push(at.x + n.x * radii[i], at.y + n.y * radii[i], at.z + n.z * radii[i])
      normals.push(n.x, n.y, n.z)
      if (!i) continue
      const b = (i - 1) * sides + k,
        c = (i - 1) * sides + ((k + 1) % sides)
      index.push(b, c, b + sides, c, c + sides, b + sides)
    }
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  g.setIndex(index)
  a.add(g, color, 0, 0, 0)
}

/** A flat lattice bar. The shared toon material is double sided. */
function bar(a: Art, color: number, from: Point, to: Point, wide: Point) {
  const g = new T.BufferGeometry(),
    [x, y, z] = wide
  const p = [from, to].flatMap(([u, v, w]) => [u - x, v - y, w - z, u + x, v + y, w + z])
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex([0, 1, 2, 2, 1, 3])
  g.computeVertexNormals()
  a.add(g, color, 0, 0, 0)
}

function frame(far: boolean) {
  const a = new Art()
  const top = 10.95,
    low = 10.4
  a.box(dark, 0, 0.2, 0, 0.9, 0.4, 0.9)
  if (far) {
    tube(a, steel, [[0, 0.3, 0], [0, 7.6, 0], [-1.3, 10.1, 0], [reach, 10.6, 0]], [0.2, 0.17, 0.14, 0.1], 3)
    a.box(steel, reach, 10.65, 0, 0.3, 0.42, end * 2)
    return a.geo()
  }
  tube(
    a,
    steel,
    [[0, 0.3, 0], [0, 7.4, 0], [-0.35, 8.9, 0], [-1.35, 10.05, 0], [-2.9, 10.55, 0], [reach + 0.3, 10.62, 0]],
    [0.21, 0.17, 0.16, 0.15, 0.13, 0.1],
    6,
  )
  // Triangular truss: one top chord over two lower ones, laced on both faces.
  const chords: Point[] = [[reach, top, 0], [reach - 0.36, low, 0], [reach + 0.36, low, 0]]
  for (const [x, y] of chords) tube(a, pale, [[x, y, -end], [x, y, end]], [0.065, 0.065], 3)
  const bays = 12,
    step = (end * 2) / bays
  for (const side of [-0.36, 0.36]) {
    for (let i = 0; i < bays; i++) {
      const z = -end + i * step
      const up: Point = [reach, top, z + (i % 2 ? 0 : step)],
        down: Point = [reach + side, low, z + (i % 2 ? step : 0)]
      bar(a, steel, down, up, [0, 0, 0.045])
    }
    for (const z of [-end, end]) bar(a, pale, [reach + side, low, z], [reach, top, z], [0.05, 0.03, 0])
  }
  for (const z of [-end, end]) bar(a, pale, [reach - 0.36, low, z], [reach + 0.36, low, z], [0, 0.05, 0])
  for (const z of heads) {
    bar(a, dark, [reach, low, z], [reach - 0.12, 10.05, z], [0, 0, 0.16])
    a.box(dark, reach - 0.15, 9.98, z, 0.86, 0.26, 1.02, 0, tilt)
  }
  return a.geo()
}

// Aim inwards and down: the lens normal is (-sin, -cos) of this angle.
const tilt = -0.5

function lamp(far: boolean) {
  const p: number[] = [],
    c: number[] = [],
    index: number[] = []
  const color = new T.Color()
  const face = (points: T.Vector3[], hex: number, alpha: number) => {
    const b = p.length / 3
    color.set(hex)
    for (const v of points) {
      p.push(v.x, v.y, v.z)
      c.push(color.r, color.g, color.b, alpha)
    }
    for (let i = 2; i < points.length; i++) index.push(b, b + i - 1, b + i)
  }
  // Turn each halo mostly up the track, and a little to the road below, so one
  // disc reads from the driving seat, the far side and an overhead replay.
  const toward = new T.Vector3(-0.35, -0.35, 0.87).normalize()
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), toward)
  const rings = far
    ? [[0.95, 0.22]]
    : [[1.5, 0.08], [0.98, 0.16], [0.6, 0.34]]
  const sides = far ? 8 : 12
  for (const z of heads)
    for (const [r, alpha] of rings) {
      const disc = Array.from({ length: sides }, (_, i) => {
        const t = ((i + 0.5) / sides) * Math.PI * 2
        return new T.Vector3(Math.cos(t) * r, Math.sin(t) * r, 0.25)
          .applyQuaternion(q)
          .add(new T.Vector3(reach - 0.25, 9.8, z))
      })
      face(disc, 0xa9d2ff, alpha)
    }
  // The opaque lenses follow every halo in the index, so they stay crisp.
  const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), tilt)
  for (const z of heads) {
    const at = (x: number, y: number, w: number) =>
      new T.Vector3(x, y, w).applyQuaternion(turn).add(new T.Vector3(reach - 0.15, 9.98, z))
    const ring = (y: number, s: number) => [
      at(-0.41 * s, y, -0.49 * s),
      at(0.41 * s, y, -0.49 * s),
      at(0.41 * s, y, 0.49 * s),
      at(-0.41 * s, y, 0.49 * s),
    ]
    const back = ring(-0.12, 1),
      front = ring(-0.34, 0.86)
    if (!far)
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        face([back[i], back[j], front[j], front[i]], 0xe2f1ff, 1)
      }
    face(front, 0xffffff, 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(c, 4))
  g.setIndex(index)
  return g
}

const cache = new Map<boolean, [T.BufferGeometry, T.BufferGeometry]>()

/**
 * A 24 m floodlight bay in metres, for the +X side of a road running along Z.
 * Yaw it by π for the other side. Every call shares geometry and materials,
 * so instance the two child meshes and do not dispose them per bay.
 */
export function lamps(far = false): T.Group {
  let parts = cache.get(far)
  if (!parts) cache.set(far, (parts = [frame(far), lamp(far)]))
  const group = new T.Group()
  const metal = new T.Mesh(parts[0], mat),
    glow = new T.Mesh(parts[1], light)
  metal.name = 'steel'
  glow.name = 'glow'
  glow.renderOrder = 2
  group.name = far ? 'lamp-posts-far' : 'lamp-posts'
  group.add(metal, glow)
  return group
}
