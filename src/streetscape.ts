import * as T from 'three'
import { Art, cream, gold, red, teal, ink, orb, gem, label, white } from './art'
import { mulberry } from './geo'

const wood = 0xa15c33,
  trim = 0xffcd88,
  fruit = [0xffac22, 0x92ce46, 0xf05c37, 0x73bf72]
const pot = new T.CylinderGeometry(0.23, 0.168, 0.41, 10)
function planter(a: Art, x: number, y: number, z: number, seed: number) {
  a.add(pot, 0xcb6b42, x, y + 0.217, z)
  a.cyl(0xa54834, x, y + 0.398, z, 0.5, 0.094)
  a.cyl(0x674436, x, y + 0.447, z, 0.427, 0.032)
  const r = mulberry(seed)
  for (let i = 0; i < 12; i++) {
    const t = i * 2.4,
      k = r() * 0.22 + 0.08
    a.add(
      gem,
      [0x36875f, 0x1b7959, 0x87c62c, 0x5caa48][i % 4],
      x + Math.cos(t) * k,
      y + 0.701 + r() * 0.27,
      z + Math.sin(t) * k,
      0.109,
      0.65 + r() * 0.3,
      0.164,
      -t,
      -k * 3.8,
    )
  }
}
export function lantern(a: Art, x: number, y: number, z: number) {
  a.cyl(0x9b2c23, x, y + 0.45, z, 0.026, 0.466)
  a.cyl(gold, x, y, z, 0.228, 0.695)
  a.cyl(0xb8221c, x, y - 0.46, z, 0.065, 0.314)
  a.sphere(0xf64530, x, y, z, 0.581, 0.671, 0.581)
  for (let i = -2; i <= 2; i++) {
    const d = Math.sqrt(1 - i * i * 0.084) * 0.592
    a.cyl(i === 0 ? 0xffac35 : 0xbd2d26, x, y + i * 0.099, z, d, 0.017)
  }
  a.cyl(0xe9741d, x, y - 0.338, z, 0.241, 0.042)
}
function valance(a: Art, x: number, y: number, z: number, n: number, tint: number) {
  for (let i = 0; i < n; i++) {
    const u = x + 0.37 * i,
      c = i % 2 === 0 ? tint : cream
    a.box(c, u, y + 0.128, z - 0.36, 0.373, 0.095, 1.221, 0, 0, 0.26)
    a.box(c, u, y - 0.153, z + 0.22, 0.373, 0.271, 0.1)
    a.add(orb, c, u, y - 0.275, z + 0.22, 0.367, 0.214, 0.095)
  }
}
// The circular pavilion opens into the covered wet market. Street furniture
// and signs in this section are illustrative rather than vendor records.
export function stalls(parent: T.Group, a: Art) {
  const group = new T.Group()
  group.position.set(3.16, 0, -8.365)
  group.rotation.y = 0.055
  const b = new Art(),
    r = mulberry(293)
  b.box(0x25444c, 0, 1.9, -0.54, 7.7, 3.8, 1.04)
  b.box(0x753f2e, 0, 0.638, 0.357, 7.72, 1.121, 0.987)
  for (let j = 0; j < 4; j++) {
    const u = -2.829 + j * 1.89
    b.box([teal, 0xe57136, teal, 0xe57136][j], u, 0.7, 0.757, 1.841, 0.877, 0.335)
    b.box(cream, u, 0.97, 0.904, 1.848, 0.165, 0.11)
    for (let v = 0; v < 4; v++) b.box(wood, u, 0.38 + 0.182 * v, 0.944, 1.78, 0.021, 0.024)
    b.box(0xb96933, u, 1.176, 0.645, 1.849, 0.194, 0.867)
    b.box(trim, u, 1.327, 1.08, 1.824, 0.142, 0.055)
    for (const side of [-1, 1]) b.box(trim, u + side * 0.903, 1.31, 0.681, 0.054, 0.146, 0.833)
    for (let i = 0; i < 25; i++) {
      const x = u - 0.725 + (i % 7) * 0.236 + (r() - 0.5) * 0.062,
        z = 0.93 - Math.floor(i / 7) * 0.152
      b.add(
        gem,
        fruit[j],
        x,
        1.45 + Math.sin((i % 7) * 0.52) * 0.078 + r() * 0.101,
        z,
        0.263,
        0.293,
        0.291,
        i * 0.23,
      )
      if (i % 3 === 0) b.add(gem, 0x46863b, x + 0.055, 1.683, z, 0.149, 0.047, 0.081, 0.23, 0.38)
    }
    b.box(cream, u - 0.51, 1.753, 1.081, 0.44, 0.266, 0.038)
    label(group, '$' + [2, 3, 4, 2][j], u - 0.51, 1.753, 1.108, 0.42, 0.238, '#fff7cc', '#b63426')
    b.box(0x986233, u, 2.016, -0.038, 1.936, 0.093, 0.36)
    for (let i = 0; i < 6; i++) {
      const x = u - 0.78 + i * 0.286
      b.cyl([red, gold, teal][i % 3], x, 2.247, 0.058, 0.203, 0.36)
      b.cyl(cream, x, 2.43, 0.058, 0.191, 0.06)
    }
  }
  for (let i = 0; i < 6; i++) b.box(trim, -3.83 + i * 1.535, 1.94, 0.103, 0.09, 3.79, 0.113)
  b.box(cream, 0, 1.118, 0.622, 7.841, 0.121, 1.342)
  valance(b, -3.711, 2.999, 0.772, 21, teal)
  b.box(cream, 0, 3.604, -0.012, 7.86, 0.726, 0.212)
  label(group, 'FRESH FRUIT   •   新 鲜 水 果', 0, 3.606, 0.109, 7.716, 0.619, '#16867e', '#fff8d0')
  for (const x of [-3.66, 3.66]) lantern(b, x, 2.43, 1.17)
  group.add(b.mesh())
  parent.add(group)
  // Rounded kiosk, horizontal sunshades and fluted Art Deco pilasters
  const drum = new T.CylinderGeometry(0.5, 0.5, 1, 64)
  for (const y of [0.38, 0.575, 3.61, 3.73, 4.853, 5.18, 8.39, 8.56, 10.45]) {
    a.add(
      drum,
      y < 1 ? teal : y < 4 ? 0xef9a54 : y < 5 ? 0xf2c984 : cream,
      -3.5,
      y,
      -19.1,
      24.21,
      0.081,
      24.21,
    )
  }
  for (let i = -5; i <= 3; i++) {
    const t = (i * Math.PI) / 18
    const point = (dist: number, k: number) => [
      -3.5 + Math.sin(t) * dist + Math.cos(t) * k,
      -19.1 + Math.cos(t) * dist - Math.sin(t) * k,
    ]
    for (const side of [-1, 1]) {
      const [x, z] = point(12.13, side * 0.11)
      a.box(0xd1af82, x, 2.015, z, 0.047, 3.37, 0.096, t)
    }
    const [x, z] = point(11.88, 1.035)
    a.box(0x29726e, x, 1.035, z, 1.73, 0.993, 0.213, t)
    a.box(0x8ac7ba, x, 1.573, z, 1.748, 0.084, 0.281, t)
    a.box(0xffaf49, x, 3.134, z, 1.699, 0.493, 0.163, t)
    const [tx, tz] = point(12.006, 1.035)
    label(
      parent,
      ['KOPI', 'TEH', 'KAYA', 'KUEH', 'KOPI O', 'DINING', 'TEH C', 'KOPI', 'KAYA'][i + 5],
      tx,
      3.134,
      tz,
      1.561,
      0.41,
      '#a4362b',
      '#ffeda9',
      t,
    )
    for (let j = 0; j < 5; j++) {
      const [u, v] = point(11.985, 0.451 + j * 0.282)
      a.cyl(j % 2 ? 0xae4a35 : cream, u, 1.785, v, 0.174, 0.31)
      a.cyl(white, u, 1.945, v, 0.178, 0.035)
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = 10.1 + 4.2 * i
    a.box(0x365959, x, 2.195, -8.735, 3.52, 0.757, 0.2)
    label(
      parent,
      ['FISHBALLS', 'MEE POK', 'WANTON MEE', 'KOPI', 'KUEH', 'TEH TARIK', 'POPIAH'][i],
      x,
      2.188,
      -8.6,
      3.345,
      0.643,
      '#265359',
      '#ffe7ae',
    )
  }
}
export function balconies(a: Art, x: number) {
  // Small changes of colour and depth keep the repeated flats readable.
  for (let j = 0; j < 8; j++) {
    const u = x + 7.25 + j * 6.6
    for (const y of [4.82, 8.14]) {
      a.box(0xaccbc7, u, y - 0.1, 11.69, 6.55, 0.06, 0.078)
      a.box(0xfef9e7, u, y + 0.218, 11.69, 6.55, 0.079, 0.095)
      for (let k = 0; k < 20; k++)
        a.box(0x5b8c8b, u - 3.121 + k * 0.325, y + 0.05, 11.69, 0.036, 0.4, 0.055)
      if ((j % 3 === 0) !== y > 6) {
        a.box(0xb4c0ba, u - 1.76, y + 0.54, 12.11, 0.873, 0.55, 0.434)
        a.cyl(0x45605f, u - 1.85, y + 0.54, 11.89, 0.387, 0.045, 0.387, Math.PI / 2)
        for (let i = 0; i < 6; i++) a.box(cream, u - 1.85, y + 0.39 + i * 0.061, 11.86, 0.32, 0.021, 0.021)
      } else {
        a.box(ink, u + 0.15, y + 1.42, 11.735, 3.411, 0.029, 0.024)
        for (let i = 0; i < 4; i++) {
          const c = [0xff7a66, 0xfbf8e0, 0x69b8e6, 0xffcb41][(i + j) % 4]
          a.box(c, u - 1 + i * 0.742, y + 1.048, 11.71, 0.502, 0.719, 0.052)
          a.box(c, u - 1 + i * 0.742, y + 1.264, 11.71, 0.697, 0.226, 0.051)
        }
      }
    }
    for (const side of [-1, 1]) {
      a.box(0x7cabb1, u + side * 1.639, 1.389, 12.573, 2.919, 2.6, 0.123)
      for (let t = 0; t < 4; t++)
        a.box(0x1b525b, u + side * (0.233 + t * 0.858), 1.37, 12.472, 0.071, 2.75, 0.092)
      a.box(0x2f686b, u + side * 1.63, 0.662, 12.47, 3, 0.156, 0.096)
    }
    if (j % 2 === 0) planter(a, u - 2.846, 0.028, 11.498, j)
  }
}
export function curb(a: Art) {
  const rand = mulberry(777)
  for (let i = -1; i < 15; i++) {
    const x = 7 * i + 1
    if (x >= 33 && x < 66) continue
    a.box(0x565b5e, x, 0.025, -3.41, 1.018, 0.011, 0.219)
    for (let j = 0; j < 14; j++) a.box(0x2e3f49, x - 0.437 + j * 0.067, 0.032, -3.41, 0.036, 0.005, 0.157)
    for (let j = 0; j < 5; j++) {
      const u = x + rand() * 5,
        z = 1.489 + rand() * 0.746
      for (let v = 0; v < 5; v++)
        a.add(
          gem,
          [0xff83a7, 0xef3770, 0xfff7e0][j % 3],
          u + 0.059 * Math.cos(v * 1.2566),
          0.565 + rand() * 0.068,
          z + 0.059 * Math.sin(v * 1.2566),
          0.124,
          0.121,
          0.131,
          v,
        )
      a.add(gem, gold, u, 0.645, z, 0.08, 0.076, 0.08)
    }
  }
  // Damp stains along the drain, long narrow concrete joints and a manhole.
  a.box(0x747b81, 9, 0.021, -3.41, 48, 0.002, 0.212)
  a.cyl(0x5c656e, 1.5, 0.021, -2.319, 0.689, 0.006)
  a.cyl(0x848b8c, 1.5, 0.025, -2.319, 0.628, 0.005)
  for (let i = -3; i <= 3; i++)
    a.box(0x515f67, 1.5 + i * 0.072, 0.029, -2.319, 0.034, 0.003, 0.47 - Math.abs(i) * 0.055)
}

// Lines strung from the market parapet to Blocks 71 and 58. A growing
// roller lifts a stretch of cord and the flags drop back into place behind
// it. Only this small mesh ever changes, not the surrounding street.
export function pennants() {
  const lines = [21, 72],
    n = 30,
    start = -8.72,
    step = 0.708
  const a = new Art()
  const cloth = new T.BufferGeometry().setFromPoints([
    new T.Vector3(0, 0, -0.32),
    new T.Vector3(0, 0, 0.32),
    new T.Vector3(0, -0.72, 0),
  ])
  cloth.computeVertexNormals()
  const rest = Array.from({ length: n + 1 }, (_, i) => 9.68 - 3.41 * Math.sin((Math.PI * i) / n))
  for (const f of lines) {
    for (let j = 0; j < n; j++) {
      const z = start + step * (j + 0.5)
      a.box(ink, f, 0, z, 0.031, 0.032, step)
      a.add(cloth, [0xff6154, 0xffc82a, 0x1ebcac, cream][j % 4], f, 0, z)
    }
  }
  const mesh = a.mesh(false)
  mesh.name = 'Seng Poh pennants'
  const p = mesh.geometry.attributes.position as T.BufferAttribute
  p.setUsage(T.DynamicDrawUsage)
  const original = p.array.slice()
  const previous = new Float64Array(rest.length * lines.length).fill(-1)
  const count = p.count / (lines.length * n)
  function lift(f: number, r: number, y: number, d: number) {
    mesh.visible = d < 12
    if (!mesh.visible) return
    let changed = false
    // A shallow parabola sits just outside the sphere and has no sharp
    // edge at first contact. Allow room for spikes, cargo and the flag tips.
    const radius = d * 0.73
    for (let row = 0; row < lines.length; row++) {
      const dx = f - lines[row]
      let left = rest[0]
      for (let i = 1; i <= n; i++) {
        const index = row * rest.length + i
        const dz = start + step * i - r
        const right =
          i === n || radius < 1 || Math.abs(dx) > 2 * radius
            ? rest[i]
            : Math.max(rest[i], y + 0.78 + radius - (dx * dx + dz * dz) / (2 * radius))
        if (left !== previous[index - 1] || right !== previous[index]) {
          changed = true
          const at = (row * n + i - 1) * count,
            z = start + (i - 1) * step
          for (let k = at; k < at + count; k++) {
            const fraction = (p.getZ(k) - z) / step
            p.setY(k, original[k * 3 + 1] + left + fraction * (right - left))
          }
        }
        previous[index - 1] = left
        left = right
      }
      previous[(row + 1) * rest.length - 1] = left
    }
    if (changed) p.needsUpdate = true
  }
  lift(0, 0, 0, 0)
  mesh.geometry.computeBoundingSphere()
  mesh.geometry.boundingSphere!.radius += 5
  return { mesh, lift }
}
