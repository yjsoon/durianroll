import * as T from 'three'
import { mulberry } from '../geo'

// A fixed set of stars, a moon with a lit rim, and blue light above the bay.
// The gradient is painted once on the skydome. Unlit meshes work in both
// renderers and don't need a depth buffer clear or a full-frame filter.
export const haze = 0x515988
export function nightSky() {
  const root = new T.Group()
  root.name = 'Moon over the strait'
  const geometry = new T.SphereGeometry(0.96, 40, 38)
  const point = geometry.getAttribute('position')
  const sky = new T.Color(0x0d1647)
  const mid = new T.Color(0x283e87)
  const edge = new T.Color(haze)
  const top = new T.Color(0x070d31)
  const glow = new T.Color(0x915780)
  const colour = new T.Color()
  const colours: number[] = []
  for (let i = 0; i < point.count; i++) {
    const y = point.getY(i)
    colour
      .copy(edge)
      .lerp(mid, T.MathUtils.smoothstep(y, -0.05, 0.16))
      .lerp(sky, T.MathUtils.smoothstep(y, 0.07, 0.47))
      .lerp(top, T.MathUtils.smoothstep(y, 0.37, 0.9))
    colour.lerp(
      glow,
      0.47 * Math.exp(-Math.abs(y) * 14) * (0.48 + 0.52 * Math.cos(point.getX(i) * 4.7 + point.getZ(i) * 2)),
    )
    colours.push(colour.r, colour.g, colour.b)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  // Lite paints its own gradient scanlines. It can draw the separate moon
  // and stars without clipping the many inside-out faces of the dome.
  const material = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    fog: false,
    vertexColors: true,
    depthTest: false,
    depthWrite: false,
  })
  const ceiling = new T.Mesh(geometry, material)
  ceiling.renderOrder = -19
  ceiling.name = 'Twilight'
  root.add(ceiling)
  const points: number[] = [],
    tones: number[] = [],
    indices: number[] = []
  const n = new T.Vector3(),
    across = new T.Vector3(),
    up = new T.Vector3()
  const moon = new T.Vector3(0.734, 0.349, -0.58).normalize()
  // Keep the whole sky behind the furthest cloud bank (radius < .970).
  // Lite writes reciprocal depth even on opaque sky meshes, while WebGL
  // paints in index order. Separate planes give both the same result.
  const distance = 0.982
  function place() {
    across.set(-n.z, 0, n.x).normalize()
    up.crossVectors(across, n).normalize()
  }
  const at = (x: number, y: number, d: number) => {
    points.push(
      (n.x + across.x * x + up.x * y) * d,
      (n.y + across.y * x + up.y * y) * d,
      (n.z + across.z * x + up.z * y) * d,
    )
    tones.push(colour.r, colour.g, colour.b)
  }
  // Scale each layer about the eye to keep the old angular radii. The
  // smallest craters need fewer wedges so Lite keeps them on phone screens.
  let layer = 0
  function disk(x: number, y: number, a: number, b: number, c: number) {
    const steps = a >= 0.04 ? 56 : a >= 0.008 ? 24 : 16
    const centre = points.length / 3
    const d = distance - 0.0005 * layer++
    colour.setHex(c)
    at(x / 0.87, y / 0.87, d)
    for (let j = 0; j < steps; j++) {
      const angle = (j / steps) * 2 * Math.PI
      at((x + a * Math.cos(angle)) / 0.87, (y + b * Math.sin(angle)) / 0.87, d)
      indices.push(centre, centre + 1 + j, centre + 1 + ((j + 1) % steps))
    }
  }
  n.copy(moon)
  place()
  disk(0, 0, 0.079, 0.079, 0x253c80)
  disk(0, 0, 0.059, 0.059, 0x345397)
  disk(0, 0, 0.049, 0.049, 0x6e94c4)
  disk(0, 0, 0.044, 0.044, 0xfff7cd)
  disk(-0.014, 0.016, 0.009, 0.008, 0xffeab9)
  disk(0.017, -0.008, 0.015, 0.012, 0xffeab9)
  disk(0.023, 0.008, 0.005, 0.005, 0xffeab9)
  const rand = mulberry(8219)
  for (let i = 0; i < 410; i++) {
    const angle = 2 * Math.PI * rand(),
      h = 0.07 + rand() ** 1.45 * 0.91,
      w = Math.sqrt(1 - h * h)
    n.set(w * Math.cos(angle), h, w * Math.sin(angle))
    if (n.dot(moon) > 0.994) continue
    place()
    const big = i % 13 === 0
    const r = (big ? 0.0042 : 0.0007 + rand() * 0.00124) / 0.91
    colour.setHex(big ? (i % 2 ? 0xffdf9d : 0xe5efff) : i % 3 ? 0x9fb8df : 0x7393ca)
    for (let j = 0; j < (big ? 2 : 1); j++) {
      const a = big && j ? r * 0.21 : r,
        b = big && !j ? r * 0.25 : r
      const k = points.length / 3
      at(-a, 0, distance)
      at(0, b, distance)
      at(a, 0, distance)
      at(0, -b, distance)
      indices.push(k, k + 1, k + 2, k + 2, k + 3, k)
    }
  }
  const glints = new T.BufferGeometry()
  glints.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  glints.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  glints.setIndex(indices)
  const lights = new T.Mesh(glints, material)
  lights.name = 'Moon and stars'
  lights.renderOrder = -18
  lights.frustumCulled = false
  root.add(lights)
  return root
}
