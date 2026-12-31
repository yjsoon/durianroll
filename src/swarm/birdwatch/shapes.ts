import * as T from 'three'

// Closed solids with outward winding, so the portable renderer can cull
// their far sides as it does for the built-in spheres.
export type Ring = [x: number, y: number, height: number, width: number, top: number, under?: number]
const ink = new T.Color()

function solid(p: number[], index: number[], c?: number[], n?: number[]) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  if (c) g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  g.setIndex(index)
  if (n) g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)).normalizeNormals()
  else g.computeVertexNormals()
  g.userData.closed = true
  return g
}

/** Taper oval half-widths along a spine in the bird's own XY plane. */
export function loft(rings: Ring[], sides: number) {
  const p: number[] = [], c: number[] = [], index: number[] = []
  const last = rings.length - 1
  for (const [i, [x, y, height, width, top, under = top]] of rings.entries()) {
    const a = rings[Math.max(0, i - 1)], b = rings[Math.min(last, i + 1)]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    const ux = (a[1] - b[1]) / l, uy = (b[0] - a[0]) / l
    for (let j = 0; j < sides; j++) {
      const t = (2 * Math.PI * j) / sides, up = Math.cos(t)
      p.push(x + ux * height * up, y + uy * height * up, width * Math.sin(t))
      ink.set(up > -0.3 ? top : under).toArray(c, c.length)
      if (i === last) continue
      const v = i * sides + j, w = i * sides + ((j + 1) % sides)
      index.push(v, w, v + sides, w, w + sides, v + sides)
    }
  }
  for (const i of [0, last]) {
    const pole = p.length / 3, first = i * sides
    p.push(rings[i][0], rings[i][1], 0)
    ink.set(rings[i][4]).toArray(c, c.length)
    for (let j = 0; j < sides; j++) {
      const v = first + j, w = first + ((j + 1) % sides)
      if (i) index.push(pole, v, w)
      else index.push(pole, w, v)
    }
  }
  return solid(p, index, c)
}

/** A thin lens around an outline in XZ, with a crisp edge between its faces. */
export function vane(outline: [number, number][]) {
  const p: number[] = [], n: number[] = [], index: number[] = []
  const count = outline.length
  const cx = outline.reduce((s, v) => s + v[0], 0) / count,
    cz = outline.reduce((s, v) => s + v[1], 0) / count
  const area = outline.reduce((s, [x, z], i) => {
    const [u, v] = outline[(i + 1) % count]
    return s + z * u - x * v
  }, 0)
  for (const face of [1, -1]) {
    const o = p.length / 3
    p.push(cx, face * 0.5, cz)
    n.push(0, face, 0)
    for (const [x, z] of outline) {
      p.push(x, 0, z)
      n.push((x - cx) * 0.5, face, (z - cz) * 0.5)
    }
    for (let j = 0; j < count; j++) {
      const v = o + 1 + j, w = o + 1 + ((j + 1) % count)
      if (area * face > 0) index.push(o, v, w)
      else index.push(o, w, v)
    }
  }
  return solid(p, index, undefined, n)
}
