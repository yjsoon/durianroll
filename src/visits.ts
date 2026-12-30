import { doors } from './changi'
import { cbd, cbdBase } from './cbd'
import { cityItems } from './districts'
import { railCode, type MRT } from './mrt-data'
import type { Item } from './items'
import type { Game } from './game'

export const landingPlace = (l: Item): [number, number] =>
  doors.get(l.name) ?? [l.x, l.z + Math.max(20, l.r * 1.3)]
export function downtownItems(g?: Game): Item[] {
  return [...cbd.values()].map((t) => {
    const points = cbdBase(t.index)!
    return {
      name: t.name,
      id: 'b' + t.index,
      k: -1,
      idx: t.index,
      s: g?.sky[t.index] ? g.buildingSize(t.index) : t.height,
      x: t.x,
      z: t.z,
      r: Math.max(...points.map(([u, v]) => Math.hypot(t.x - u, t.z - v))),
      yaw: t.angle,
      points,
    }
  })
}
export function stationVisits(mrt: MRT) {
  return [...mrt.stations, ...mrt.gates].map((t) => ({ ...t, code: railCode(t) }))
}
export function landmarksForTrips(mrt: MRT) {
  const all = cityItems()
  return [
    ...all.filter((l) => !doors.has(l.name)),
    ...downtownItems(),
    ...stationVisits(mrt),
    ...all.filter((l) => doors.has(l.name)),
  ]
}
