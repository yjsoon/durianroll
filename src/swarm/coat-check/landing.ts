// A big durian can be resting on a roof immediately after a map jump.
// Starting the climb at ground level instead would kick it sideways by
// most of a radius on the first frame. Sample the same static faces as
// Game.blockHit without taking buildings, growing, or simulating a turn.
import { cbd, cbdTower, cbdWings } from '../../cbd'
import { box, polygon, support, type Contact } from '../../contact'
import { canTake, type Game } from '../../game'
import { malls } from '../../malls'

export function settleLanding(g: Game) {
  const { x, z, d } = g
  // At street level, use the existing address, void deck and road rules.
  // Fixed challenges and saved rolls have their own placement logic.
  if (d < 10 || g.sea || g.trial || g.spotting || g.cableRide || g.portRun || g.cinematic) return
  const r = d * 0.49
  // A fully buried sphere needs at least a diameter of travel to escape.
  // Keep the destination nearby and leave an impossible search unchanged.
  const limit = Math.min(100, 2 * d)
  const height = d * 0.81
  // Search only the landing and its immediate neighbours. Include oversized
  // buildings outside the normal 180 m cell margin, once each.
  const reach = d * 0.78 + limit
  const ids = new Set<number>(g.large)
  g.nearby(x, z, reach + 180, (i) => ids.add(i))
  const faces: ((u: number, v: number) => Contact)[] = []
  for (const i of ids) {
    if (g.taken.buildings[i] || canTake(d, g.buildingSize(i))) continue
    const [cx, cz, w, l, top, width, depth] = g.sky[i]
    const radius = Math.max(Math.hypot(w, l), Math.hypot(width || w, depth || l)) / 2 + 1
    if (Math.hypot(cx - x, cz - z) > reach + radius) continue
    const { points, yaw } = g.building(i)
    const tower = cbd.get(i),
      mall = malls.get(i)
    if (points && (d <= 58 || tower || mall))
      faces.push((u, v) => polygon(u, v, points, tower?.podiumHeight || mall?.podium || top))
    else faces.push((u, v) => box(u, v, cx, cz, yaw, width || w, depth || l, top))
    if (tower?.podiumHeight) {
      const upper = cbdTower(i)!
      faces.push((u, v) => polygon(u, v, upper, top))
      for (const wing of cbdWings(i) ?? []) faces.push((u, v) => polygon(u, v, wing.points, wing.height))
    }
    if (mall && d * 1.12 >= mall.podium)
      for (const part of mall.sections) faces.push((u, v) => polygon(u, v, part.points, part.height))
  }

  let u = x,
    v = z
  for (let n = 0; n < 8; n++) {
    let floor = 0
    let nearest: Contact | undefined
    for (const face of faces) {
      const hit = face(u, v)
      if (hit.top <= height) floor = Math.max(floor, support(hit.distance, r, hit.top))
      else if (hit.distance < r && (!nearest || hit.distance < nearest.distance)) nearest = hit
    }
    // Only move when a single wall contains the entire sphere. Preserve any valid
    // coordinate and never turn a failed search into a partial relocation.
    if (!n) g.roof = floor
    if (!nearest) {
      g.x = u
      g.z = v
      g.roof = floor
      return
    }
    if (!n && nearest.distance > -r) return
    const shift = r - nearest.distance + 0.05
    u += shift * nearest.nx
    v += shift * nearest.nz
    if (Math.hypot(u - x, v - z) > limit) return
  }
}
