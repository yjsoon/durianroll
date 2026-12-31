import { clamp, lerp, polygonCuts, type Pt } from '../../geo'
import { overpasses } from '../../wayfinding'

export type Survey = {
  left: Pt[]
  right: Pt[]
  channel: Pt[]
  roads: [string, number, number, number, number, number, number][]
  shops: [number, number, number][]
  towers: number[][]
}
export type Point = { x: number; z: number }
export type Pose = Point & { yaw: number }
export const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z)
export const shift = ({ x, z, yaw }: Pose, along: number, right: number) => ({
  x: x + along * Math.sin(yaw) + right * Math.cos(yaw),
  z: z - along * Math.cos(yaw) + right * Math.sin(yaw),
  yaw,
})
export function local(p: Pose, q: Point) {
  const x = q.x - p.x,
    z = q.z - p.z,
    s = Math.sin(p.yaw),
    c = Math.cos(p.yaw)
  return { along: x * s - z * c, right: x * c + z * s }
}

// Cut corners by at most 12 m per pass. Unlike a spline through the
// vertices this never overshoots the sharp inside bend beside Ord.
export class Path {
  points: Pt[]
  metres = [0]
  length = 0
  constructor(
    points: Pt[],
    readonly side = 0,
  ) {
    for (let pass = 0; pass < 3; pass++) {
      const rounded = [points[0]]
      for (let i = 1; i < points.length - 1; i++) {
        const [x, z] = points[i]
        for (const [a, b] of [points[i - 1], points[i + 1]]) {
          const t = Math.min(0.265, (side ? 8 : 12) / Math.hypot(x - a, z - b))
          rounded.push([lerp(x, a, t), lerp(z, b, t)])
        }
      }
      points = [...rounded, points.at(-1)!]
    }
    this.points = points
    for (let i = 1; i < points.length; i++) {
      this.length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
      this.metres.push(this.length)
    }
  }
  private sample(s: number) {
    let i = 0,
      j = this.points.length - 1
    while (i + 1 < j) {
      const mid = (i + j) >> 1
      if (this.metres[mid] <= s) i = mid
      else j = mid
    }
    const [x, z] = this.points[i],
      [a, b] = this.points[j]
    const t = (s - this.metres[i]) / (this.metres[j] - this.metres[i])
    return { x: lerp(x, a, t), z: lerp(z, b, t) }
  }
  at(s: number, offset = 0): Pose {
    const yaw = bearing(this.sample(s - 2), this.sample(s + 2))
    return shift({ ...this.sample(s), yaw }, 0, offset)
  }
  project(p: Point) {
    let best = Infinity,
      s = 0
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1],
        b = this.points[i]
      const x = p.x - a[0],
        z = p.z - a[1],
        dx = b[0] - a[0],
        dz = b[1] - a[1]
      if (x * x + z * z > 2 * (best + dx * dx + dz * dz)) continue
      const f = clamp((x * dx + z * dz) / (dx * dx + dz * dz), 0, 1)
      const d = (x - f * dx) ** 2 + (z - f * dz) ** 2
      if (d < best) {
        best = d
        s = lerp(this.metres[i - 1], this.metres[i], f)
      }
    }
    const pose = this.at(s)
    return { path: this, s, ...pose, ...local(pose, p), distance: Math.sqrt(best) }
  }
}

export const cavenagh = overpasses.find((b) => b.design?.style === 'cavenagh')!
export type Bridge = Pose & {
  name: string
  width: number
  height: number
  length: number
  s: number
  piers: Point[]
}
export const paving = 0.56
export const lane = 3.3
export const quayNames = ['Robertson Quay', 'Clarke Quay', 'Boat Quay', 'The Fullerton']

export class River {
  banks: Path[]
  course: Path
  trade: Path
  ramps: number[]
  bridges: Bridge[]
  docks: (Pose & { bank: Path; at: number; s: number })[]
  read: Bridge
  water: { land: number[][]; water: number[][] }
  constructor(readonly survey: Survey) {
    const left = new Path(survey.left, -1),
      right = new Path(survey.right, 1)
    this.banks = [left, right]
    this.course = new Path(survey.channel)
    const ring = [...left.points, ...right.points.slice().reverse()]
    this.water = { land: [[-3000, -2000, 500, -2000, 500, 500, -3000, 500]], water: [ring.flat()] }
    this.bridges = survey.roads
      .map(([name, x, z, u, v, width, height]) => {
        const line = { x, z, yaw: bearing({ x, z }, { x: u, z: v }) }
        const a = shift(line, -85, 0),
          b = shift(line, 170, 0),
          cuts: number[] = []
        polygonCuts([a.x, a.z], [b.x, b.z], ring, cuts)
        cuts.sort((a, b) => a - b)
        if (cuts.length !== 2) throw Error(name + ': cannot find both banks')
        const middle = shift(a, (cuts[0] + cuts[1]) * 127.5, 0)
        const length = (cuts[1] - cuts[0]) * 255 + 13
        const piers = [-1, 1].map((side) => shift(middle, side * (length / 2 - 6), 0))
        return { ...middle, name, width, height, length, s: this.course.project(middle).s, piers }
      })
      .sort((a, b) => a.s - b.s)
    const [a, b] = cavenagh.design!.line.map(([x, z]) => ({ x, z }))
    this.bridges.push({
      name: 'Cavenagh',
      x: cavenagh.x,
      z: cavenagh.z,
      yaw: bearing(a, b),
      width: cavenagh.design!.width,
      height: cavenagh.clearance,
      length: gap(a, b),
      s: this.course.project(cavenagh).s,
      piers: cavenagh.piers.map(([x, z]) => ({ x, z })),
    })
    this.read = this.bridges.find((b) => b.name === 'Read')!
    const route: Pt[] = []
    const ends = this.banks.map((bank, i) => bank.project(this.read.piers[i]).s)
    for (const [i, path] of this.banks.entries()) {
      const a = i ? ends[1] : 0,
        b = i ? path.length : ends[0]
      const steps = Math.ceil((b - a) / 7)
      for (let j = 0; j <= steps; j++) {
        const p = path.at(lerp(a, b, j / steps), path.side * lane)
        route.push([p.x, p.z])
      }
    }
    this.trade = new Path(route, 1)
    // Each 16 m slope reaches deck height before the turn through
    // the side rail. The road mesh and collision use the same toes.
    this.ramps = this.read.piers.map((p, i) => this.trade.project(p).s + (i ? 23 : -23))
    this.docks = [
      [-1880, -504],
      [-1638, -650],
      [-1257, -572],
      [-1130, -510],
      [-729, -275],
      [-500, -82],
    ].map(([x, z], i) => {
      const bank = this.banks[+(i >= 4)],
        at = bank.project({ x, z }).s
      const p = bank.at(at)
      return { ...p, bank, at, s: this.course.project(p).s }
    })
  }
  nearest(p: Point) {
    const a = this.banks[0].project(p),
      b = this.banks[1].project(p)
    return a.distance < b.distance ? a : b
  }
  tradeHeight(s: number) {
    return (
      paving +
      (this.read.height + 0.51 - paving) * clamp(Math.min(s - this.ramps[0], this.ramps[1] - s) / 16, 0, 1)
    )
  }
  ground(p: Point) {
    const near = this.nearest(p)
    const inland = near.right * near.path.side
    let y = clamp(inland / 1.8, 0, 1) * paving
    for (const dock of this.docks) {
      if (dock.bank !== near.path || Math.abs(near.s - dock.at) > 10) continue
      const { along, right } = local(dock, p),
        depth = -right * dock.bank.side
      if (Math.abs(along) <= 7 && depth >= -1.8 && depth <= 5) {
        // Sloped jetty in the middle, short river steps on the west end.
        const portion = clamp((5 - depth) / 6.8, 0, 1)
        y = Math.max(y, paving * (along < -3 ? Math.ceil(portion * 5) / 5 : portion))
      }
    }
    return { near, y }
  }
  district(s: number) {
    return s < this.bridges[1].s ? 0 : s < this.bridges[4].s ? 1 : s < this.bridges[6].s - 38 ? 2 : 3
  }
}
