import * as T from 'three'

export type V = [number, number, number]
// A flat convex piece. `from` names the triangle it was cut out of.
type Piece = { p: V[]; n: V[]; f: V; c: number; part: string; gain: number; from: number }

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: V): V => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const mix = (a: V, b: V, t: number): V => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
const span = (p: V[]) => {
  const sum: V = [0, 0, 0]
  for (let i = 1; i + 1 < p.length; i++)
    cross(sub(p[i], p[0]), sub(p[i + 1], p[0])).forEach((v, k) => (sum[k] += v))
  return Math.hypot(...sum)
}
const same = (a: V, b: V) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 3e-5
// Join two pieces of one triangle across a shared edge while still convex.
function join(a: Piece, b: Piece): Piece | undefined {
  const n = a.p.length,
    m = b.p.length
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      if (!same(a.p[i], b.p[(j + 1) % m]) || !same(a.p[(i + 1) % n], b.p[j])) continue
      const pick = <K>(x: K[], y: K[]) => [
        ...Array.from({ length: n }, (_, k) => x[(i + 1 + k) % n]),
        ...Array.from({ length: m - 2 }, (_, k) => y[(j + 2 + k) % m]),
      ]
      let p = pick(a.p, b.p),
        normals = pick(a.n, b.n)
      const turn = (k: number) => {
        const l = p.length,
          u = unit(sub(p[k], p[(k + l - 1) % l])),
          v = unit(sub(p[(k + 1) % l], p[k]))
        return dot(cross(u, v), a.f)
      }
      const bend = p.map((_, k) => turn(k))
      if (bend.some((t) => t < -1e-3)) return
      normals = normals.filter((_, k) => bend[k] > 1e-3)
      p = p.filter((_, k) => bend[k] > 1e-3)
      return p.length > 2 ? { ...a, p, n: normals } : undefined
    }
}
const planes = { x: [2, 1], y: [0, 2], z: [0, 1] } as const

// Closed solids whose paint is cut into the surface. Every piece carries
// one colour, so a livery edge is equally crisp in WebGL and LiteRenderer.
export class Shell {
  tris: Piece[] = []
  private made = 0

  solid(part: string, color: number, points: V[], faces: number[][], crease = 0.72) {
    const list = faces.filter(([a, b, c]) => {
      const n = cross(sub(points[b], points[a]), sub(points[c], points[a]))
      return Math.hypot(...n) > 1e-9
    })
    // Mirrored parts arrive inside out. The enclosed volume tells which.
    let volume = 0
    for (const [a, b, c] of list) volume += dot(points[a], cross(points[b], points[c]))
    if (volume < 0) for (const f of list) f.reverse()
    const raw = list.map(([a, b, c]) => cross(sub(points[b], points[a]), sub(points[c], points[a])))
    const flat = raw.map(unit)
    const key = (i: number) => points[i].map((v) => Math.round(v * 1e5)).join()
    const around = new Map<string, number[]>()
    list.forEach((f, i) => {
      for (const v of f) {
        const k = key(v)
        if (!around.has(k)) around.set(k, [])
        around.get(k)!.push(i)
      }
    })
    list.forEach((f, i) => {
      const n = f.map((v) => {
        const sum: V = [0, 0, 0]
        for (const j of around.get(key(v))!)
          if (dot(flat[i], flat[j]) > crease) for (let k = 0; k < 3; k++) sum[k] += raw[j][k]
        return unit(sum)
      })
      this.tris.push({
        p: f.map((v) => points[v]),
        n,
        f: flat[i],
        c: color,
        part,
        gain: 1,
        from: this.made++,
      })
    })
  }

  // Skin equal-length rings and close both ends.
  loft(part: string, color: number, rings: V[][], crease?: number) {
    const n = rings[0].length,
      faces: number[][] = []
    for (let r = 0; r + 1 < rings.length; r++)
      for (let i = 0; i < n; i++) {
        const a = r * n + i,
          b = r * n + ((i + 1) % n)
        faces.push([a, b, a + n], [b, b + n, a + n])
      }
    const last = (rings.length - 1) * n
    for (let i = 1; i + 1 < n; i++) faces.push([0, i + 1, i], [last, last + i, last + i + 1])
    this.solid(part, color, rings.flat(), faces, crease)
  }

  // A straight strut. `w` is across the run and level, `h` is upright.
  bar(part: string, color: number, a: V, b: V, w: number, h: number) {
    const d = unit(sub(b, a)),
      s = unit(Math.abs(d[1]) > 0.98 ? [1, 0, 0] : cross(d, [0, 1, 0])),
      u = cross(s, d)
    const ring = (p: V) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]): V => [0, 1, 2].map((k) => p[k] + (i * s[k] * w + j * u[k] * h) / 2) as V)
    this.loft(part, color, [ring(a), ring(b)])
  }

  box(part: string, color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.bar(part, color, [x, y, z - d / 2], [x, y, z + d / 2], w, h)
  }

  tube(part: string, color: number, path: V[], radius: number, sides: number, steps: number) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    const { normals, binormals } = curve.computeFrenetFrames(steps)
    const rings = normals.map((n, i) => {
      const at = curve.getPointAt(i / steps)
      return Array.from({ length: sides }, (_, j): V => {
        const a = (j / sides) * Math.PI * 2
        const p = at
          .clone()
          .addScaledVector(n, Math.cos(a) * radius)
          .addScaledVector(binormals[i], Math.sin(a) * radius)
        return [p.x, p.y, p.z]
      })
    })
    this.loft(part, color, rings, 0.3)
  }

  // Extrude an outline along x (drawn in z, y) or along y (drawn in x, z).
  plate(part: string, color: number, axis: 'x' | 'y', outline: number[][], at: number, thick: number) {
    const n = outline.length
    const points = [-0.5, 0.5].flatMap((s) =>
      outline.map(([a, b]): V => (axis === 'x' ? [at + s * thick, b, a] : [a, at + s * thick, b])),
    )
    const faces: number[][] = []
    const cap = T.ShapeUtils.triangulateShape(
      outline.map(([a, b]) => new T.Vector2(a, b)),
      [],
    )
    for (const [a, b, c] of cap) faces.push([a, c, b], [n + a, n + b, n + c])
    const clockwise = T.ShapeUtils.area(outline.map(([a, b]) => new T.Vector2(a, b))) < 0
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      if (clockwise) faces.push([i, n + i, j], [j, n + i, n + j])
      else faces.push([i, j, n + i], [j, n + j, n + i])
    }
    this.solid(part, color, points, faces)
  }

  // Cut a convex polygon through `part`, seen along an axis: side views use
  // z, y; plans use x, z; rear views use x, y. `facing` limits it to faces
  // turned that way along the axis.
  paint(part: string, axis: 'x' | 'y' | 'z', poly: number[][], color: number, facing = 0) {
    const [h, v] = planes[axis],
      k = { x: 0, y: 1, z: 2 }[axis]
    let area = 0
    poly.forEach(([x, y], i) => {
      const [a, b] = poly[(i + 1) % poly.length]
      area += x * b - a * y
    })
    const ring = area < 0 ? [...poly].reverse() : poly
    const edges = ring.map(([x, y], i) => {
      const [a, b] = ring[(i + 1) % ring.length],
        l = Math.hypot(a - x, b - y)
      return [x, y, (a - x) / l, (b - y) / l]
    })
    // Most pieces lie wholly outside one edge.
    const misses = (p: V[]) => {
      for (const [x, y, c, s] of edges) {
        let i = 0
        while (i < p.length && c * (p[i][v] - y) - s * (p[i][h] - x) < 1e-5) i++
        if (i === p.length) return true
      }
      return false
    }
    const out: Piece[] = []
    for (const t of this.tris) {
      if (t.part !== part || t.c === color || (facing && t.f[k] * facing < 0.12) || misses(t.p)) {
        out.push(t)
        continue
      }
      let inside = t.p.map((p, i) => ({ p, n: t.n[i] }))
      const rest: (typeof inside)[] = []
      for (let i = 0; i < ring.length && inside.length; i++) {
        const [x, y, cos, sin] = edges[i]
        const d = inside.map(({ p }) => {
          const s = cos * (p[v] - y) - sin * (p[h] - x)
          return Math.abs(s) < 1e-5 ? 0 : s
        })
        const keep: typeof inside = [],
          drop: typeof inside = []
        inside.forEach((q, j) => {
          const m = (j + 1) % inside.length
          if (d[j] >= 0) keep.push(q)
          if (d[j] <= 0) drop.push(q)
          if (d[j] * d[m] < 0) {
            const f = d[j] / (d[j] - d[m])
            const cut = { p: mix(q.p, inside[m].p, f), n: unit(mix(q.n, inside[m].n, f)) }
            keep.push(cut)
            drop.push(cut)
          }
        })
        if (d.some((s) => s < 0)) rest.push(drop)
        inside = d.some((s) => s > 0) ? keep : []
      }
      if (!inside.length) {
        out.push(t)
        continue
      }
      const emit = (shape: typeof inside, c: number) => {
        if (span(shape.map((q) => q.p)) > 1e-7)
          out.push({ ...t, p: shape.map((q) => q.p), n: shape.map((q) => q.n), c })
      }
      for (const r of rest) emit(r, t.c)
      emit(inside, color)
    }
    this.tris = out
  }

  // Turn the rear of a part towards the floodlights, so it stays readable in
  // shade without an unlit material.
  floodlight(part: string, gain = 1) {
    for (const t of this.tris)
      if (t.part === part && t.f[2] > 0.12) {
        t.gain = gain
        t.n = t.p.map((): V => [0, 1, 0])
      }
  }

  // Later cuts leave seams inside areas of one colour. Close them again.
  private merged() {
    const groups = new Map<string, Piece[]>()
    for (const t of this.tris) {
      const key = t.from + '/' + t.c,
        group = groups.get(key)
      if (group) group.push(t)
      else groups.set(key, [t])
    }
    for (const g of groups.values())
      for (let i = 0; i < g.length; i++)
        for (let j = i + 1; j < g.length; j++) {
          const one = join(g[i], g[j])
          if (!one) continue
          g[i] = one
          g.splice(j, 1)
          j = i
        }
    return [...groups.values()].flat()
  }

  geometry() {
    const p: number[] = [],
      n: number[] = [],
      c: number[] = [],
      index: number[] = []
    // Weld on a numeric hash. String keys took a third of the build time.
    const seen = new Map<number, number>(),
      keys: number[] = [],
      k = new Array<number>(8),
      tint = new T.Color()
    for (const t of this.merged()) {
      tint.set(t.c).multiplyScalar(t.gain)
      const at = t.p.map((v, i) => {
        for (let j = 0; j < 3; j++) {
          k[j] = Math.round(v[j] * 2e3)
          k[j + 3] = Math.round(t.n[i][j] * 2e2)
        }
        k[6] = t.c
        k[7] = t.gain * 100
        let hash = 17
        for (let j = 0; j < 8; j++) hash = (Math.imul(hash, 16777619) ^ k[j]) | 0
        for (;;) {
          const old = seen.get(hash)
          if (old === undefined) break
          let j = 0
          while (j < 8 && keys[old * 8 + j] === k[j]) j++
          if (j === 8) return old
          hash = (hash + 1) | 0
        }
        const next = p.length / 3
        seen.set(hash, next)
        keys.push(...k)
        p.push(...v)
        n.push(...t.n[i])
        c.push(tint.r, tint.g, tint.b)
        return next
      })
      for (let i = 1; i + 1 < at.length; i++) index.push(at[0], at[i], at[i + 1])
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
    g.setIndex(index)
    // Every part is a closed solid, so LiteRenderer may skip its back faces.
    g.userData.closed = true
    g.computeBoundingSphere()
    return g
  }
}
