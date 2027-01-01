import { jelutongTower } from './forest-tower'
import { cableSites } from './cable-sites'
import { doors } from './changi'
import { cbd, cbdBase } from './cbd'
import { cityItems } from './districts'
import { laterCivic } from './civic'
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
  const ropes = new Set(cableSites.map((t) => t.name))
  const sites = cityItems()
  const all = sites.filter(
    (l) => !ropes.has(l.name) && l.name !== jelutongTower.name && !laterCivic.has(l.name),
  )
  // Saved picnic IDs contain their arrival index. Append each expansion
  // after the initial trips, even when the map lists the towers together.
  const shenton = new Set([71393, 71397, 71403, 71404, 71484, 71488, 71394])
  const downtown = downtownItems()
  return [
    ...all.filter((l) => !doors.has(l.name)),
    ...downtown.filter((l) => !shenton.has(l.idx!)),
    ...stationVisits(mrt),
    ...all.filter((l) => doors.has(l.name)),
    ...downtown.filter((l) => shenton.has(l.idx!)),
    ...sites.filter((l) => ropes.has(l.name)),
    ...sites.filter((l) => l.name === jelutongTower.name),
    ...sites.filter((l) => laterCivic.has(l.name)),
  ]
}
