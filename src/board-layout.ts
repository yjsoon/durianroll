// The junctions come from the map. Green advance boards are modelled.
// Choose their stations before splitting a road into view patches, so
// approaching from the other side never moves a sign or makes a duplicate.
import type { Carriageway, Expressways, Junction } from './expressways'
import type { Game } from './game'
import type { RailItem } from './mrt-data'
import { level, openEdges, portalDistance } from './road-level'

export type Board = { at: number; exit?: Junction }
type Obstacles = Pick<Game, 'mrt' | 'footbridges' | 'gantries'>

export function underRail(rails: RailItem[], x: number, z: number, y: number) {
  for (const a of rails) {
    if (a.k !== -7 && a.k !== -6) continue
    if (a.box.bottom > y + 11.6 || a.box.bottom + a.box.height < y) continue
    const u = x - a.x,
      v = z - a.z,
      c = Math.cos(a.yaw),
      s = Math.sin(a.yaw)
    if (Math.abs(u * c - v * s) < a.s * 0.5 + 3 && Math.abs(u * s + v * c) < a.box.width * 0.5 + 3)
      return true
  }
  return false
}

export function boardSpace(r: Carriageway, at: number, data: Expressways, scene: Obstacles) {
  if (at < 8 || at >= r.length - 6 || Math.abs(portalDistance(r, at)) <= 28 || openEdges(r, at)) return false
  if (r.span(at).grade < 0) return true
  const y = level(r, at),
    w = r.width(at) + 1.08
  const p = r.point(at)
  for (const b of scene.footbridges) {
    if (y < b.height + 0.8 && b.clearance < y + 10.7 && Math.hypot(b.x - p.x, b.z - p.z) < b.r + w + 3.5)
      return false
  }
  for (const b of scene.gantries) {
    if (Math.abs(b.clearance - y) < 11.6 && Math.hypot(b.x - p.x, b.z - p.z) < b.span * 0.5 + w + 6)
      return false
  }
  const rail = scene.mrt?.near(p.x, p.z, 130, false) ?? []
  const samples = Math.max(4, Math.ceil(w * 0.65))
  for (let i = 0; i <= samples; i++) {
    const q = r.point(at, w * ((2 * i) / samples - 1))
    if (underRail(rail, q.x, q.z, y)) return false
    let clash = false
    data.around(
      q.x,
      q.z,
      21,
      ({ road: other }, s, lateral, gap) => {
        if (clash || other === r || other.span(s).grade < 0 || gap > other.width(s) + 4) return
        const dy = level(other, s, lateral) - y
        // Reserve space for the beam, the posts and the width occupied
        // by traffic. Higher roads can still pass over the whole frame.
        if (
          (dy > 1.8 && dy < 11.3) ||
          ((i === 0 || i === samples) && dy > -0.25 && dy < 1.81 && gap < other.width(s) - 0.16)
        )
          clash = true
      },
      true,
    )
    if (clash) return false
  }
  return true
}

export function boardsFor(r: Carriageway, data: Expressways, scene: Obstacles) {
  const boards: Board[] = []
  if ((r.link && r.link.mode !== 'approach') || r.arterial) return boards
  const first = r.next?.exits[0]
  const exits = first?.at === 0 ? r.exits.concat({ ...first, at: r.length }) : r.exits
  for (const exit of exits) {
    if (!exit.ref && !exit.towards[0] && !exit.name) continue
    for (const metres of [170, 215, 130, 250, 95, 285, 335, 65, 390, 450, 500]) {
      const at = exit.at - metres
      if (boards.some((q) => Math.abs(at - q.at) < 39)) continue
      if (!boardSpace(r, at, data, scene)) continue
      boards.push({ at, exit })
      break
    }
  }
  if (r.link) return boards
  for (let s = 600; s < r.length; s += 600) {
    if (Math.abs(portalDistance(r, s)) < 45 || boards.some((q) => Math.abs(q.at - s) < 150)) continue
    if (boardSpace(r, s, data, scene)) boards.push({ at: s })
  }
  return boards.sort((a, b) => a.at - b.at)
}
