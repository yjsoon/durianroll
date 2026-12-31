import * as T from 'three'

export type Treat = 0 | 1 | 2
type Point = [x: number, y: number, z: number]

// Unlit, so light is baked into the colours and stays bright at night.
const paint = new T.MeshBasicMaterial({ vertexColors: true })
const shared: (T.BufferGeometry | undefined)[] = []

const mix = T.MathUtils.lerp
const v = new T.Vector3(),
  a = new T.Vector3(),
  b = new T.Vector3(),
  col = new T.Color()

class Snack {
  p: number[] = []
  c: number[] = []
  i: number[] = []

  // A grid of points, painted by smooth normals. Points that coincide share a
  // normal, which closes seams and poles. Faces turn away from `inside`.
  skin(
    rows: number,
    cols: number,
    at: (u: number, v: number) => Point,
    color: (u: number, v: number) => number,
    gloss = 0.3,
    inside?: Point,
  ) {
    const base = this.p.length / 3
    const pts: T.Vector3[] = []
    for (let r = 0; r <= rows; r++) for (let k = 0; k <= cols; k++) pts.push(new T.Vector3(...at(r / rows, k / cols)))
    const middle = inside
      ? new T.Vector3(...inside)
      : pts.reduce((sum, q) => sum.add(q), new T.Vector3()).divideScalar(pts.length)
    const key = (q: T.Vector3) => q.toArray().map((n) => Math.round(n * 1e4)).join()
    const keys = pts.map(key)
    const faces: number[][] = []
    let volume = 0
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < cols; k++) {
        const q = r * (cols + 1) + k,
          s = q + cols + 1
        for (const f of [[q, s, q + 1], [q + 1, s, s + 1]]) {
          if (new Set(f.map((n) => keys[n])).size < 3) continue
          faces.push(f)
          a.subVectors(pts[f[0]], middle)
          b.subVectors(pts[f[1]], middle)
          v.subVectors(pts[f[2]], middle)
          volume += a.dot(b.cross(v))
        }
      }
    const normals = new Map<string, T.Vector3>()
    for (const f of faces) {
      if (volume < 0) f.reverse()
      a.subVectors(pts[f[1]], pts[f[0]])
      b.subVectors(pts[f[2]], pts[f[0]])
      a.cross(b)
      for (const n of f) normals.set(keys[n], (normals.get(keys[n]) ?? new T.Vector3()).add(a))
      this.i.push(...f.map((n) => n + base))
    }
    pts.forEach((q, n) => {
      const N = v.copy(normals.get(keys[n]) ?? a.set(0, 1, 0)).normalize()
      // Light from above and from both faces, so no side goes dark in a spin.
      const light = T.MathUtils.clamp(0.62 + 0.36 * N.y + 0.2 * Math.abs(N.z), 0, 1)
      const shine = gloss * Math.max(0, N.y * 0.72 + Math.abs(N.z) * 0.6 - N.x * 0.35) ** 9
      col.set(color(Math.floor(n / (cols + 1)) / rows, (n % (cols + 1)) / cols))
      this.p.push(q.x, q.y, q.z)
      // Shadows keep more red than blue, which reads as warm food.
      this.c.push(
        mix(col.r * mix(0.62, 1, light), 1, shine),
        mix(col.g * mix(0.4, 1, light), 1, shine),
        mix(col.b * mix(0.42, 1, light), 1, shine),
      )
    })
  }
  ball(color: number, at: Point, size: Point, turn: T.Euler, rows = 4, cols = 6, gloss = 0.3) {
    this.skin(
      rows,
      cols,
      (u, k) => {
        const r = Math.sin(u * Math.PI)
        v.set(size[0] * r * Math.cos(k * 2 * Math.PI), size[1] * Math.cos(u * Math.PI), size[2] * r * Math.sin(k * 2 * Math.PI))
        v.applyEuler(turn)
        return [v.x + at[0], v.y + at[1], v.z + at[2]]
      },
      () => color,
      gloss,
    )
  }
}

// Golden half-moon with a rope crimp, cut open on spiced potato and egg.
function curryPuff(s: Snack) {
  const rise = (x: number) => 0.64 * Math.max(0, 1 - 4 * x * x) ** 0.5
  const cut = 0.24,
    slant = 0.95,
    rows = 13,
    cols = 14
  const shell = (u: number, k: number): Point => {
    const f = k * 2 * Math.PI,
      lean = slant * u ** 3
    const along = -0.5 + (cut + 0.5) * (1 - Math.cos((u * Math.PI) / 1.6)) / (1 - Math.cos(Math.PI / 1.6))
    let x = along,
      z = 0
    // Later sections lean until the last one lies in the cut.
    for (let n = 0; n < 8; n++) {
      z = 0.24 * (rise(x) / 0.64) ** 0.8 * Math.sin(f) * (1.05 - 0.42 * Math.cos(f))
      x = Math.max(-0.5, along - lean * z)
    }
    return [x, rise(x) * (0.5 + 0.5 * Math.cos(f)), z]
  }
  const crust = [0xffa51f, 0xff9a14, 0xffb02e, 0xf08c12]
  s.skin(rows, cols, shell, (u, k) => crust[(Math.round(u * rows) * 7 + (Math.round(k * cols) % cols) * 5) % 4], 0.22)

  const pleats = 12
  for (let n = 0; n < pleats; n++) {
    const t = mix(Math.PI * 0.985, Math.PI * 0.335, n / (pleats - 1))
    const x = 0.5 * Math.cos(t),
      y = 0.64 * Math.sin(t)
    s.ball(n % 2 ? 0xffc04a : 0xffa928, [x, y, 0], [0.052, 0.095, 0.07], new T.Euler(0.25, 0, t - Math.PI / 2 - 0.62), 4, 6, 0.35)
  }

  const back: Point = [-0.4, 0.2, 0]
  const heart = new T.Vector3()
  for (let k = 0; k < cols; k++) heart.add(v.set(...shell(1, k / cols)))
  heart.divideScalar(cols)
  const inward = (k: number, f: number): Point => v.set(...shell(1, k)).lerp(heart, f).toArray() as Point
  s.skin(1, cols, (u, k) => inward(k, u * 0.17), () => 0xffe3a0, 0, back)
  s.skin(1, cols, (u, k) => inward(k, 0.17 + u * 0.83), (u) => (u ? 0xff8a1c : 0xe8590c), 0, back)

  // Filling sits in the plane of the cut: across it, up, then out of it.
  const out = new T.Vector3(1, 0, slant).normalize(),
    across = new T.Vector3(slant, 0, -1).normalize()
  const turn = new T.Euler(0, Math.atan2(out.x, out.z), 0)
  const on = (x: number, y: number, z: number): Point =>
    v.copy(heart).addScaledVector(across, x).addScaledVector(out, z).add(a.set(0, y, 0)).toArray() as Point
  const disc = (color: number, x: number, y: number, z: number, w: number, h: number, n: number) =>
    s.skin(1, n, (u, k) => on(x + (1 - u) * w * Math.cos(k * 2 * Math.PI), y + (1 - u) * h * Math.sin(k * 2 * Math.PI), z), () => color, 0, back)
  disc(0xfffbea, 0.01, -0.095, 0.012, 0.15, 0.125, 10)
  disc(0xffc400, 0.02, -0.095, 0.02, 0.083, 0.072, 8)
  s.ball(0xffdc4a, on(-0.075, 0.085, 0), [0.075, 0.062, 0.04], turn, 2, 4, 0)
  s.ball(0xffdc4a, on(0.075, 0.085, 0), [0.068, 0.066, 0.04], turn, 2, 4, 0)
  s.ball(0x4fc22f, on(0, 0.165, 0), [0.045, 0.042, 0.035], turn, 2, 4, 0)
}

// Nine steamed layers, with the top one peeling away as children eat it.
function rainbowKueh(s: Snack) {
  const layers = [0xff3d7f, 0xfff6ea, 0x35c95a, 0xffd21f, 0xfff6ea, 0xff7a2b, 0xffd21f, 0x35c95a]
  const thick = 0.066,
    w = 0.46,
    d = 0.27,
    round = 0.07
  // Rounded corners, four points each.
  const outline = (k: number, grow: number): [number, number] => {
    const n = Math.round(k * 16) % 16,
      q = Math.floor(n / 4),
      t = ((q + (n % 4) / 3) * Math.PI) / 2
    const sx = q === 0 || q === 3 ? 1 : -1,
      sz = q < 2 ? 1 : -1
    return [sx * (w - round) + (round + grow) * Math.cos(t), sz * (d - round) + (round + grow) * Math.sin(t)]
  }
  layers.forEach((color, n) =>
    s.skin(
      2,
      16,
      (u, k) => {
        const [x, z] = outline(k, u === 0.5 ? 0.012 : -0.006)
        return [x, (n + u) * thick, z]
      },
      () => color,
      0.5,
    ),
  )
  const top = layers.length * thick
  s.skin(1, 16, (u, k) => {
    const [x, z] = outline(k, -0.006)
    return [x * (1 - u), 0, z * (1 - u)]
  }, () => layers[0], 0, [0, 1, 0])
  s.skin(1, 16, (u, k) => {
    const [x, z] = outline(k, -0.006)
    return [x * (1 - u), top, z * (1 - u)]
  }, () => layers[layers.length - 1], 0.2, [0, -1, 0])

  // The sheet lies flat on the left, then rolls up and back on the right.
  const sheet = (u: number, k: number, up: number): Point => {
    const z = mix(-d, d, k),
      far = u * 2 * w,
      lift = 0.44,
      radius = 0.2
    const t = Math.max(0, far - lift) / radius
    const x = -w + Math.min(far, lift) + (radius - up) * Math.sin(t)
    return [x, top + radius - (radius - up) * Math.cos(t), z]
  }
  // One closed ring around the sheet, so its thickness shows from every side.
  const edge = [[0.03, 0.004], [0, 0.033], [0.03, 0.062], [0.5, 0.066], [0.97, 0.062], [1, 0.033], [0.97, 0.004], [0.5, 0]]
  const ring = (u: number, k: number, shrink = 0) => {
    const [across, up] = edge[Math.round(k * 8) % 8]
    return sheet(u, mix(across, 0.5, shrink), mix(up, 0.033, shrink))
  }
  const upper = (k: number) => Math.round(k * 8) % 8 > 1 && Math.round(k * 8) % 8 < 5
  s.skin(12, 8, ring, (_, k) => (upper(k) ? 0xf0246b : 0xff5c96), 0.45)
  for (const end of [0, 1]) s.skin(1, 8, (u, k) => ring(end, k, u), () => 0xff5c96, 0, sheet(0.5, 0.5, 0.03))
}

// A tiny biscuit under a tall twist of piped icing.
function icedGem(s: Snack) {
  const spline = (list: [number, number][]) => new T.SplineCurve(list.map((q) => new T.Vector2(...q)))
  const biscuit = spline([[0, 0], [0.3, 0], [0.42, 0.05], [0.445, 0.13], [0.4, 0.21], [0.27, 0.23]])
  const bake = [0xd67a22, 0xe08a2c, 0xf0a03a, 0xffc05a, 0xffcd70, 0xffcd70]
  s.skin(
    5,
    24,
    (u, k) => {
      const q = biscuit.getPoint(u),
        t = k * 2 * Math.PI
      const r = q.x * (1 + 0.035 * Math.cos(t * 12))
      return [r * Math.sin(t), q.y, r * Math.cos(t)]
    },
    (u) => bake[Math.round(u * 5)],
    0.15,
  )
  const icing = spline([[0.33, 0.2], [0.39, 0.27], [0.375, 0.36], [0.29, 0.47], [0.2, 0.58], [0.125, 0.69], [0.06, 0.8], [0, 0.87]])
  const lobes = 7,
    cols = lobes * 4
  s.skin(
    9,
    cols,
    (u, k) => {
      const q = icing.getPoint(u),
        t = k * 2 * Math.PI + u * 1.5
      const r = q.x * (1 + 0.17 * Math.cos(k * 2 * Math.PI * lobes))
      // The tip flicks over where the nozzle pulled away.
      return [r * Math.sin(t) + 0.05 * u ** 6, q.y, r * Math.cos(t)]
    },
    (_, k) => [0xff9ccb, 0xff5fab, 0xf0207f, 0xff5fab][Math.round(k * cols) % 4],
    0.75,
  )
}

// Front then back star: where the light catches, and the longest ray.
const makers = [curryPuff, rainbowKueh, icedGem]
const stars: { at: Point; back: Point; size: number }[] = [
  { at: [-0.2, 0.15, 0.27], back: [0.2, 0.13, -0.27], size: 0.15 },
  { at: [-0.3, 0.17, 0.32], back: [0.3, 0.12, -0.32], size: 0.15 },
  { at: [-0.15, 0.13, 0.36], back: [0.15, 0.13, -0.36], size: 0.15 },
]
const rays = 8,
  starPoints = 2 * (rays + 1)

function setStar(p: Float32Array, kind: number, scale: number, spin: number) {
  const { at, back, size } = stars[kind]
  let n = p.length - starPoints * 3
  for (const [x, y, z] of [at, back]) {
    const side = Math.sign(z)
    p[n++] = x
    p[n++] = y
    p[n++] = z
    for (let k = 0; k < rays; k++) {
      const t = spin + (k * 2 * Math.PI) / rays,
        r = size * scale * (k % 2 ? 0.24 : 1)
      p[n++] = x + side * r * Math.sin(t)
      p[n++] = y + r * Math.cos(t)
      p[n++] = z
    }
  }
}

function build(kind: Treat) {
  const s = new Snack()
  makers[kind](s)
  const box = new T.Box3().setFromArray(s.p),
    centre = box.getCenter(new T.Vector3()),
    size = box.getSize(new T.Vector3())
  const scale = 0.98 / Math.max(size.x, size.y)
  const at = s.p.length / 3
  const p = new Float32Array(s.p.length + starPoints * 3)
  for (let n = 0; n < s.p.length; n++) p[n] = (s.p[n] - centre.getComponent(n % 3)) * scale
  for (let side = 0; side < 2; side++)
    for (let k = 0; k <= rays; k++) {
      s.c.push(1, 1, k ? 0.86 : 1)
      const hub = at + side * (rays + 1)
      if (k) s.i.push(hub, hub + (k % rays) + 1, hub + k)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(p, 3))
  g.setAttribute('color', new T.BufferAttribute(new Float32Array(s.c), 3))
  g.setIndex(s.i)
  // Measured at full size, so culling holds through the whole glint.
  setStar(p, kind, 1, 0)
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

/** 0 curry puff, 1 rainbow kueh, 2 iced gem. Never dispose the shared geometry or material. */
export function treat(kind: Treat): T.Mesh {
  const mesh = new T.Mesh((shared[kind] ??= build(kind)), paint)
  mesh.name = ['Curry puff', 'Rainbow kueh', 'Iced gem'][kind]
  return mesh
}

/** Call once a frame to twinkle every treat. `steady` holds the star still. */
export function glint(seconds: number, steady = false): void {
  shared.forEach((g, kind) => {
    if (!g) return
    // One quick flash every 1.8 s, with the three snacks taking turns.
    const t = steady ? 0.5 : T.MathUtils.euclideanModulo(seconds / 1.8 + kind / 3, 1)
    const flash = Math.sin(Math.PI * t) ** 4
    const p = g.attributes.position as T.BufferAttribute
    setStar(p.array as Float32Array, kind, 0.25 + 0.75 * flash, (t - 0.5) * 1.2)
    p.clearUpdateRanges()
    p.addUpdateRange(p.array.length - starPoints * 3, starPoints * 3)
    p.needsUpdate = true
  })
}
