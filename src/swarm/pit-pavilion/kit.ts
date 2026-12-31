import * as T from 'three'
import { Art } from '../../art'

export type P3 = [x: number, y: number, z: number]
export type P2 = [number, number]
/** Front of the building at a given height. The upper storeys lean out over the pit lane. */
export type Face = (y: number) => number

const tint = new T.Color(),
  a = new T.Vector3(),
  b = new T.Vector3(),
  n = new T.Vector3()

// Art writes boxes and cylinders. The shells, raked walls and lamps also need
// loose quads in the same buffers, with one colour per face so the portable
// renderer, which samples one vertex per triangle, matches WebGL.
export class Kit extends Art {
  quad(color: number, p: P3, q: P3, r: P3, s: P3) {
    const i = this.p.length / 3
    a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2])
    b.set(s[0] - p[0], s[1] - p[1], s[2] - p[2])
    n.crossVectors(a, b).normalize()
    tint.set(color)
    this.p.push(...p, ...q, ...r, ...s)
    for (let k = 0; k < 4; k++) {
      this.n.push(n.x, n.y, n.z)
      this.c.push(tint.r, tint.g, tint.b)
    }
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  /** Upright rectangle facing the track, or the paddock when used on the back wall. */
  front(color: number, x: number, y0: number, y1: number, z0: number, z1: number) {
    this.quad(color, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0])
  }
  flat(color: number, y: number, x0: number, x1: number, z0: number, z1: number) {
    this.quad(color, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1])
  }
  /** Axis-aligned box from its corners. */
  block(color: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
    this.box(color, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, Math.abs(z1 - z0))
  }
  /** The five visible sides of an unlit box, shaded by hand. */
  lit(color: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
    const dim = (k: number) => new T.Color(color).multiplyScalar(k).getHex()
    this.front(dim(0.8), x1, y0, y1, z0, z1)
    this.flat(color, y1, x0, x1, z0, z1)
    for (const z of [z0, z1]) this.quad(dim(0.5), [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z])
  }
  /** Square tube between two points. Its ends are always buried in something. */
  beam(color: number, p: P3, q: P3, w: number, h = w) {
    const dir = new T.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize()
    const side = new T.Vector3(0, 1, 0).cross(dir)
    if (side.lengthSq() < 0.001) side.set(1, 0, 0)
    side.normalize()
    const up = dir.clone().cross(side).multiplyScalar(h / 2)
    side.multiplyScalar(w / 2)
    const at = (o: P3, s: number, u: number): P3 => [
      o[0] + side.x * s + up.x * u,
      o[1] + side.y * s + up.y * u,
      o[2] + side.z * s + up.z * u,
    ]
    const ring: P2[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    ring.forEach(([s, u], j) => {
      const [t, v] = ring[(j + 1) % 4]
      this.quad(color, at(p, s, u), at(p, t, v), at(q, t, v), at(q, s, u))
    })
  }
  /** A folded roof: a [z, y] path swept across the building in standing-seam strips. */
  sheet(colors: number[], path: P2[], back: number, face: Face, strips: number) {
    for (let j = 1; j < path.length; j++) {
      const [z0, y0] = path[j - 1],
        [z1, y1] = path[j]
      const x = (y: number, k: number) => back + ((face(y) - back) * k) / strips
      for (let k = 0; k < strips; k++)
        this.quad(colors[k % colors.length], [x(y0, k), y0, z0], [x(y0, k + 1), y0, z0], [x(y1, k + 1), y1, z1], [x(y1, k), y1, z1])
    }
  }
  /** A white rim following the same path, set in from the edge, with a visible return. */
  rim(color: number, path: P2[], face: Face, width: number, depth: number) {
    const inner = path.map((p, j): P2 => {
      const [z0, y0] = path[Math.max(0, j - 1)],
        [z1, y1] = path[Math.min(path.length - 1, j + 1)]
      const l = Math.hypot(z1 - z0, y1 - y0)
      return [p[0] - ((y1 - y0) / l) * width, p[1] + ((z1 - z0) / l) * width]
    })
    const at = ([z, y]: P2, d = 0): P3 => [face(y) - d, y, z]
    for (let j = 1; j < path.length; j++) {
      this.quad(color, at(path[j - 1]), at(path[j]), at(inner[j]), at(inner[j - 1]))
      if (depth) this.quad(color, at(inner[j - 1]), at(inner[j]), at(inner[j], depth), at(inner[j - 1], depth))
    }
  }
  /** Fill a [z, y] outline on a raked face. */
  fill(color: number, outline: P2[], face: Face) {
    const points = outline.map(([z, y]) => new T.Vector2(z, y))
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(points, [])) {
      const [p, q, r] = [i, j, k].map((v): P3 => [face(outline[v][1]), outline[v][1], outline[v][0]])
      this.tri(color, p, q, r)
    }
  }
  tri(color: number, p: P3, q: P3, r: P3) {
    const i = this.p.length / 3
    a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2])
    b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2])
    n.crossVectors(a, b).normalize()
    tint.set(color)
    this.p.push(...p, ...q, ...r)
    for (let k = 0; k < 3; k++) {
      this.n.push(n.x, n.y, n.z)
      this.c.push(tint.r, tint.g, tint.b)
    }
    this.i.push(i, i + 1, i + 2)
  }
  /** Bay numbers, cut from seven strips each. Read from the track, so text runs towards −Z. */
  digits(color: number, value: number, x: number, y: number, z: number, h: number) {
    const w = h * 0.5,
      t = h * 0.17,
      text = String(value)
    text.split('').forEach((d, k) => {
      const left = z + ((text.length - 1) / 2 - k) * (w + t * 1.3) + w / 2
      const bar = (u0: number, u1: number, v0: number, v1: number) =>
        this.front(color, x, y + v0 - h / 2, y + v1 - h / 2, left - u0, left - u1)
      const on = segments[Number(d)],
        mid = h / 2
      if (on.includes('a')) bar(0, w, h - t, h)
      if (on.includes('b')) bar(w - t, w, mid, h)
      if (on.includes('c')) bar(w - t, w, 0, mid)
      if (on.includes('d')) bar(0, w, 0, t)
      if (on.includes('e')) bar(0, t, 0, mid)
      if (on.includes('f')) bar(0, t, mid, h)
      if (on.includes('g')) bar(0, w, mid - t / 2, mid + t / 2)
    })
  }
}
const segments = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg']

/** Stepped translucent light. Flat steps suit the cel shading and avoid blended textures. */
export class Haze {
  p: number[] = []
  c: number[] = []
  i: number[] = []
  quad(color: number, alpha: number, ...corners: [P3, P3, P3, P3]) {
    const i = this.p.length / 3
    tint.set(color)
    for (const p of corners) {
      this.p.push(...p)
      this.c.push(tint.r, tint.g, tint.b, alpha)
    }
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  front(color: number, alpha: number, x: number, y0: number, y1: number, z0: number, z1: number) {
    this.quad(color, alpha, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0])
  }
  geo() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 4))
    return g.setIndex(this.i)
  }
}
