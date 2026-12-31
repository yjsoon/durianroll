import * as T from 'three'
import { clamp, lerp, mulberry } from '../../geo'

// Each cloud is a stack of flat, single-colour discs on parallel planes facing
// the player. The planes never cross, so neither renderer has to resolve two
// puffs at the same depth. WebGL paints them in index order without a depth
// test. Lite keeps the nearer plane.
const step = 0.0001
/** Azimuth of the painted sun in src/tropics.ts. */
const sunlit = Math.atan2(-0.41, 0.87)

type Kind = 'veil' | 'row' | 'tower' | 'loaf' | 'puff'
/** Radians. `az` runs from +x towards +z, `base` is the elevation of the underside. */
export type Cloud = { kind: Kind; az: number; base: number; wide: number; high: number }
type Tones = [shade: number, body: number, crown: number]

const tones: Record<Kind, Tones> = {
  // Air in front of the farthest clouds lends them some of its blue.
  veil: [0x74c2fb, 0x93d0fc, 0x93d0fc],
  row: [0xb0d9f6, 0xd3ebfb, 0xe9f6fd],
  tower: [0xa8cff3, 0xe0effd, 0xfffffb],
  loaf: [0xa8cff3, 0xe0effd, 0xfffffb],
  puff: [0xb9daf7, 0xe8f4fe, 0xfffffb],
}

/** Radians per second for the three banks. The nearest crosses about one CSS pixel a second on a phone. */
export const drifts = [0.0012, 0.0008, 0.0026]
const radii = [0.95, 0.92, 0.88]
const names = ['High veil', 'Horizon cumulus', 'Trade cumulus']

/** Fixed forecast. Clouds in a bank never overlap one another. */
export function forecast(): Cloud[][] {
  const random = mulberry(1965)
  const between = (a: number, b: number) => lerp(a, b, random())
  const ring = (kinds: Kind[], turn: number, shape: (kind: Kind) => Omit<Cloud, 'kind' | 'az'>) =>
    kinds.map((kind, i) => ({
      kind,
      az: ((i + turn + between(-0.07, 0.07)) * Math.PI * 2) / kinds.length,
      ...shape(kind),
    }))
  const trade = [
    ...ring(['tower', 'loaf', 'tower', 'loaf', 'loaf', 'tower', 'loaf'], 0.35, (kind) =>
      kind === 'tower'
        ? { base: between(0.075, 0.095), wide: between(0.36, 0.46), high: between(0.2, 0.26) }
        : { base: between(0.1, 0.17), wide: between(0.36, 0.5), high: between(0.1, 0.14) },
    ),
    ...ring(['loaf', 'loaf', 'loaf', 'loaf', 'loaf'], 0.62, () => ({
      base: between(0.42, 0.52),
      wide: between(0.5, 0.68),
      high: between(0.14, 0.19),
    })),
  ]
  // Loose puffs fill whatever gaps are left.
  for (let tries = 0, left = 9; left && tries < 400; tries++) {
    const puff: Cloud = {
      kind: 'puff',
      az: between(0, Math.PI * 2),
      base: between(0.13, 0.4),
      wide: between(0.1, 0.17),
      high: between(0.04, 0.06),
    }
    if (trade.some((c) => overlap(c, puff, 0.05))) continue
    trade.push(puff)
    left--
  }
  return [
    ring(Array(9).fill('veil'), 0.1, () => ({ base: between(0.24, 0.42), wide: between(0.3, 0.46), high: between(0.05, 0.075) })),
    ring(Array(17).fill('row'), 0.5, () => ({ base: between(0.012, 0.024), wide: between(0.18, 0.3), high: between(0.055, 0.11) })),
    trade,
  ]
}

/** Whether two clouds come within `gap` radians, measured across the sky. */
export function overlap(a: Cloud, b: Cloud, gap = 0) {
  const turn = Math.abs(Math.atan2(Math.sin(a.az - b.az), Math.cos(a.az - b.az)))
  const lift = Math.cos(Math.max(a.base + a.high, b.base + b.high))
  return (
    turn * lift < (a.wide + b.wide) / 2 + gap &&
    a.base < b.base + b.high + gap &&
    b.base < a.base + a.high + gap
  )
}

class Bank {
  private p: number[] = []
  private c: number[] = []
  private i: number[] = []
  private order = 0
  private color = new T.Color()
  private right = new T.Vector3()
  private up = new T.Vector3()
  private out = new T.Vector3()
  constructor(private radius: number) {}
  face(az: number, el: number) {
    this.order = 0
    const c = Math.cos(az),
      s = Math.sin(az)
    this.out.set(c * Math.cos(el), Math.sin(el), s * Math.cos(el))
    this.right.set(-s, 0, c)
    this.up.set(-c * Math.sin(el), Math.cos(el), -s * Math.sin(el))
  }
  /** Undersides are flat in the middle and curl up at the ends of the cloud. */
  half = 1
  curl = 0
  private under(u: number) {
    return this.curl * Math.min(1, Math.abs(u / this.half)) ** 3
  }
  /** An ellipse with everything under `floor` pressed onto the underside. */
  disc(color: number, x: number, y: number, w: number, h = w, floor = -Infinity) {
    // Anything smaller twinkles between pixels as it drifts.
    if (w < 0.007 || y + h - Math.max(floor, y - h) < 0.005) return
    const n = clamp(Math.round(6 + w * 150), 9, 18)
    const start = this.p.length / 3,
      depth = 1 - this.order++ * step
    this.color.set(color)
    let corners = 0
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n) * Math.PI * 2
      const u = x + Math.cos(a) * w,
        shelf = floor + this.under(u)
      // Trim the tip where the whole ellipse has sunk below the underside.
      if (y + Math.abs(Math.sin(a)) * h < shelf) continue
      const v = Math.max(shelf, y + Math.sin(a) * h)
      for (const axis of ['x', 'y', 'z'] as const)
        this.p.push((this.out[axis] + this.right[axis] * u + this.up[axis] * v) * depth * this.radius)
      this.c.push(this.color.r, this.color.g, this.color.b)
      if (++corners > 2) this.i.push(start, start + corners - 2, start + corners - 1)
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.setIndex(this.i)
    return g
  }
}

function sculpt(bank: Bank, cloud: Cloud, random: () => number) {
  const { kind, az, base, wide, high } = cloud
  const [shade, body, crown] = tones[kind]
  const between = (a: number, b: number) => lerp(a, b, random())
  const half = wide / 2
  bank.face(az, base + high / 2)
  const floor = -high / 2
  bank.half = half
  bank.curl = high * 0.15
  if (kind === 'veil') {
    // Far, flattened cloud barely lighter than the air behind it.
    const shreds = [-0.62, -0.24, 0.16, 0.6].map((u) => ({
      x: (u + between(-0.07, 0.07)) * half,
      w: half * (Math.abs(u) > 0.5 ? between(0.28, 0.38) : between(0.36, 0.48)),
      h: high * (Math.abs(u) > 0.5 ? between(0.4, 0.55) : between(0.7, 0.95)),
    }))
    for (const { x, w, h } of shreds) bank.disc(shade, x, floor + high * 0.05, w, h, floor)
    for (const { x, w, h } of shreds)
      bank.disc(body, x + w * 0.04, floor + high * 0.1, w * 0.86, h * 0.78, floor + high * 0.2)
    return
  }
  // Light falls from above and leans towards the sun.
  const lean = 0.16 * Math.sin(sunlit - az)
  type Lobe = { x: number; y: number; r: number }
  // Small and distant clouds are squatter.
  const squat = { tower: 1, loaf: 1.12, row: 1.35, puff: 1.35, veil: 1 }[kind]
  // One tone at a time, so neighbouring puffs share a single lit mass and only
  // the outline and the next tier down show separate billows.
  function tier(lobes: Lobe[], shelf: number, bright: number) {
    for (const { x, y, r } of lobes) bank.disc(shade, x, y, r * squat, r, floor)
    for (const { x, y, r } of lobes)
      bank.disc(body, x + lean * r * 0.5, y + r * 0.1, r * 0.9 * squat, r * 0.9, floor + high * (shelf + between(0, 0.05)))
    if (bright)
      for (const { x, y, r } of lobes)
        bank.disc(crown, x + lean * r, y + r * 0.22, r * bright * squat, r * bright, floor + high * (shelf + between(0.12, 0.24)))
  }
  const peak = between(0.12, 0.34) * (random() < 0.5 ? -1 : 1),
    shoulder = peak - Math.sign(peak) * between(0.6, 0.75)
  const tall = kind === 'tower'
  const swell = tall ? 0.42 : 0.55
  const profile = (u: number) =>
    Math.max(
      { tower: 0.3, loaf: 0.42, row: 0.42, puff: 0.68, veil: 0 }[kind] * Math.sqrt(1 - Math.min(1, Math.abs(u)) ** 3),
      Math.exp(-(((u - peak) / swell) ** 2)) * (1 - 0.35 * u * u),
      (tall ? 0.6 : 0.8) * Math.exp(-(((u - shoulder) / 0.27) ** 2)),
    )
  const n = { row: 5, tower: 7, loaf: 7, puff: 3 }[kind]
  const crowns: Lobe[] = [],
    billows: Lobe[] = []
  for (let k = 0; k < n; k++) {
    const u = (((k + 0.5) / n) * 2 - 1) * 0.97 + between(-0.04, 0.04)
    const top = high * profile(u) * between(0.9, 1)
    const r = clamp(top * between(0.44, 0.54), high * 0.2, (half / n) * between(1.6, 2))
    const x = clamp(u * half, r * squat - half, half - r * squat)
    crowns.push({ x, y: floor + top - r, r })
    // Fill a column down to the shelf, a little wider at each step.
    for (let y = top - r * 1.9, w = r * 1.08; y > w * 0.5; y -= w * 1.1, w *= 1.08)
      billows.push({ x: clamp(x + between(-0.25, 0.25) * w, w - half, half - w), y: floor + y, r: w })
  }
  // A solid heart closes gaps between the puffs.
  bank.disc(shade, 0, floor + high * 0.12, half * 0.74, high * 0.24, floor)
  tier([...billows, ...crowns], 0.13, 0.76)
  if (kind === 'puff' || kind === 'row') return
  const front: Lobe[] = []
  const skirt = tall ? 5 : 4
  for (let k = 0; k < skirt; k++) {
    const u = (((k + 0.5) / skirt) * 2 - 1) * 0.78 + between(-0.09, 0.09)
    const r = Math.min(high * (tall ? between(0.15, 0.24) : between(0.22, 0.32)), half * 0.25)
    front.push({ x: u * half, y: floor + high * 0.09 + r * between(0.3, 0.6), r })
  }
  tier(front, 0.1, 0.74)
}

/** The three moving banks behind the city, farthest first. */
export function cloudParade() {
  const material = new T.MeshBasicMaterial({ fog: false, vertexColors: true, depthTest: false, depthWrite: false })
  const random = mulberry(809)
  return forecast().map((clouds, i) => {
    const bank = new Bank(radii[i])
    for (const cloud of clouds) sculpt(bank, cloud, random)
    const mesh = new T.Mesh(bank.geometry(), material)
    mesh.name = names[i]
    mesh.renderOrder = i - 12
    return mesh
  })
}

/**
 * Carry the banks on the trade wind. `sky` holds the sun dome and then the
 * banks. A stall, a new scene clock or Reduced motion holds them in place.
 */
export function drift(sky: T.Object3D, time: number, steady: boolean) {
  const dt = clamp(time - (sky.userData.driftedAt ?? time), 0, 0.1)
  sky.userData.driftedAt = time
  if (steady || !dt) return
  for (let i = 0; i < drifts.length; i++) sky.children[i + 1].rotation.y -= drifts[i] * dt
}
