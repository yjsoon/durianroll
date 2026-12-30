import { walkingLimit } from './rows'
import { box, type Pt } from './geo'
import { polygon, type Contact } from './contact'
import type { Sky } from './game'
import type { Shop } from './shopfronts'

type Kind = 'glass' | 'link' | 'arcade' | 'station' | 'canopy' | 'raised' | 'shelter'
export type PassageRow = [number, number, Kind, string, number[][], number[][]?]
export type Solid = ReturnType<typeof box> & { wall: Pt[] }
export type Passage = {
  kind: Kind
  source: string
  clearance: number
  limit: number
  parts: Solid[]
  mouths: [Pt, Pt][]
}

// Headroom reserved for trim and protruding cargo. The game uses the posted
// road limit under the link at Bugis, S4, BIZ2, Staff Centre Link and S14.
const posted: Record<string, number> = {
  w351305507: 4.5,
  w49967806: 2.6,
  w54619697: 5,
  w104661172: 2.8,
  w140087728: 4.5,
}
export function decode(row: PassageRow, centre: Sky | Pt): Passage {
  const [, cm, kind, source, foot, edges = []] = row
  const clearance = cm / 100
  // Limit growth by usable walking width as well as vertical clearance.
  // Otherwise a fruit can outgrow both gaps between the columns.
  const limit = source.startsWith('five/')
    ? walkingLimit
    : (posted[source] ?? (cm - Math.max(30, Math.round(cm * 0.06))) / 100)
  const cx = centre[0] * 100,
    cz = centre[1] * 100
  const point = (x: number, z: number): Pt => [(cx + x) / 100, (cz + z) / 100]
  const parts = foot.map((p) => {
    const wall: Pt[] = []
    if (p.length === 3) {
      const [x, z, r] = p
      wall.push(point(x, z), point(x, z + r), point(x + r, z + r), point(x + r, z))
    } else {
      let x = 0,
        z = 0
      for (let i = 0; i < p.length; i += 2) wall.push(point((x += p[i]), (z += p[i + 1])))
    }
    return { wall, ...box(wall) }
  })
  const mouths = edges.map(([x, z, u, v]): [Pt, Pt] => [point(x, z), point(u, v)])
  return { source, kind, clearance, limit, parts, mouths }
}

/** Share the ground-level contours across physics, spawn checks and drawing.
 * Keep only the compact rows for areas the player hasn't visited. */
export class Passages {
  private rows = new Map<number, PassageRow>()
  private plans = new Map<number, Passage>()
  constructor(
    rows: PassageRow[] = [],
    private sky: Sky[] = [],
  ) {
    for (const row of rows) this.rows.set(row[0], row)
  }
  has(i: number) {
    return this.rows.has(i)
  }
  get(i: number) {
    const row = this.rows.get(i)
    if (!row) return
    let plan = this.plans.get(i)
    if (!plan) {
      plan = decode(row, this.sky[i])
      this.plans.set(i, plan)
    }
    return plan
  }
  release(i: number) {
    this.plans.delete(i)
  }
  // Requiring backing along the width of the shop keeps its awning, goods
  // and collision pane together, and prevents windows across a driveway.
  backs([i, x, z, yaw, w]: Shop) {
    const plan = this.get(i)
    if (!plan) return true
    if (plan.kind === 'canopy' || plan.kind === 'shelter') return false
    for (const t of [-0.46, -0.23, 0, 0.23, 0.46]) {
      const u = x + Math.cos(yaw) * t * w,
        v = z - Math.sin(yaw) * t * w
      if (!plan.parts.some((p) => nearPart(p, u, v, 0.7) && polygon(u, v, p.wall, 0).distance <= 0.7))
        return false
    }
    return true
  }
}

export function nearPart(p: Solid, x: number, z: number, margin: number) {
  return x >= p.x0 - margin && z >= p.z0 - margin && x <= p.x1 + margin && z <= p.z1 + margin
}

export function passageContacts(
  plan: Passage,
  x: number,
  z: number,
  margin: number,
  hit: (h: Contact) => void,
) {
  for (const part of plan.parts) {
    if (!nearPart(part, x, z, margin)) continue
    const h = polygon(x, z, part.wall, plan.clearance)
    if (h.distance <= margin) hit(h)
  }
}
