import { cableSites } from './cable-sites'
import { gondola } from './ropeway'
import { bridgeSite } from './bridge-sites'
import { isPort } from './harbour'
import { isAir } from './aviation'
import { terminals } from './terminals'
import { civic } from './civic'
import { jelutongTower } from './forest-tower'
import { Batch, landmarks, lauPaSatSite } from './landmarks'
import { parkKind, parkSpecies } from './groves'
import type { Item } from './items'
import { ionBase, ionRadius } from './orchard'
import { malls } from './malls'
import { cbd } from './cbd'
import { isMrt } from './mrt-data'
import { height, outline, temple } from './swarm/temple-roofs'

const sites = [...civic, ...terminals, ...cableSites, jelutongTower]
export const attractions = [...landmarks, ...sites]
export const civicByName = new Map(sites.map((s) => [s.name, s]))
// Sites that swap to a cheap model at a distance.
const templeSite = landmarks.find((l) => l.name === 'Buddha Tooth Relic Temple')!
type StandIn = Pick<(typeof sites)[number], 'x' | 'z' | 'radius' | 'height' | 'points' | 'makeFar'>
export const standIns = new Map<string, StandIn>([
  ...civicByName,
  [lauPaSatSite.name, lauPaSatSite],
  [
    templeSite.name,
    {
      ...templeSite,
      height,
      points: outline.map(([x, z]) => [x + templeSite.x, z + templeSite.z]),
      makeFar: () => {
        const b = new Batch()
        temple(b, true)
        return b.build(templeSite.name)
      },
    },
  ],
])
// T5 is still under construction. Its two main outlines are worksites.
export const cityReplacements = new Set([...sites.flatMap((s) => s.replace), 129136, 129043])

export function cityItems(): Item[] {
  return attractions.map((l) => {
    const site = civicByName.get(l.name)
    // The map uses the original radius as a lookup key for walking arrivals.
    // Only the contact outline follows Lau Pa Sat's smaller plinth.
    const detail = l === lauPaSatSite ? lauPaSatSite : site
    const radius =
      l.name === 'Marina Bay Sands'
        ? 185
        : l.name === 'The Pinnacle@Duxton'
          ? 166
          : Math.max(l.radius, l.size * 0.61)
    return {
      id: 'L' + l.name,
      k: -2,
      x: l.x,
      z: l.z,
      s: l.size,
      r: l.name === 'ION Orchard' ? ionRadius : (site?.radius ?? radius),
      name: l.name,
      yaw: 0,
      points: l.name === 'ION Orchard' ? ionBase.points : detail?.points,
      height: l.name === 'ION Orchard' ? ionBase.high : detail?.height,
    }
  })
}
export const isSite = (it: Item) =>
  it.k === -2 ||
  (it.k === 61 && !!bridgeSite(it)) ||
  (it.k === -1 && (cbd.has(it.idx!) || malls.has(it.idx!)))
export const isFind = (it: Item) =>
  it.k === gondola ||
  isPort(it) ||
  isAir(it) ||
  it.k === -3 ||
  it.k >= 45 ||
  (it.k === 28 && it.id.startsWith('satay/')) ||
  isSite(it) ||
  isMrt(it) ||
  [
    1, 2, 3, 5, 6, 9, 10, 11, 13, 15, 16, 17, 18, 19, 21, 22, 23, 24, 25, 26, 27, 29, 35, 39, 42, 43, 44,
  ].includes(it.k)
export function shortName(t: Item) {
  const kind = parkKind(t)
  if (kind !== undefined) return parkSpecies[kind - 10]
  if (t.k === -1) return cbd.get(t.idx!)?.short ?? malls.get(t.idx!)?.short ?? t.name
  if (t.k === -2) return civicByName.get(t.name)?.short ?? t.name
  if (t.k === 19 && t.route) return 'Bus ' + t.route
  if (t.k === -5) return t.name.replace(' MRT · Exit ', ' ')
  if (t.k === -7) return 'MRT track'
  if (t.k === -8) return 'MRT carriage'
  return t.name
}

export function souvenirKey(t: Item) {
  const kind = parkKind(t)
  if (kind !== undefined && kind !== 10) return t.name
  if (t.k === gondola || t.k === -7 || t.k === -8 || isAir(t) || isPort(t)) return t.name
  if (t.k === 19 && t.route) return 'bus/' + t.route + '/' + t.dest
  if (t.k === 35) return t.name
  if (t.k === 61 && bridgeSite(t)) return t.id
  if (t.k >= 0) return 'p' + t.k
  return t.id
}
// Item instances may carry a large lane graph or the full coastline. Store
// only the immutable information needed to reconstruct a find on reload.
export function keepsake(i: Item): Item {
  const { k, id, x, z, name, yaw, s, r, sign, rail, route, dest, idx, stop, lift, crown } = i
  if (i.cabTrim) return { k, id, x, z, name, yaw, s, r, cabTrim: i.cabTrim, height: i.height }
  return { k, id, x, z, name, yaw, s, r, sign, rail, route, dest, idx, stop, lift, crown }
}
