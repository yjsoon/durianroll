// OpenStreetMap paths over arterial roads, plus local bridge designs.
// Conversion, coverage and site references in /map/FOOTBRIDGES.txt.
import { crossings } from './bridge-sites'
import source from './footbridges.json'
import { inPoly, segDist, type Pt } from './geo'
import { decks } from './ecolinks.json'
import type { Item } from './items'

const reserves = decks.map((d) => ({ centre: d.centre, polygons: [d.points, ...d.banks] as Pt[][] }))
/** Keep ground-level lamps and tree crowns clear of planted roofs and banks. */
export function underWildlife(x: number, z: number, margin = 0) {
  for (const d of reserves) {
    if (Math.abs(x - d.centre[0]) > 103 + margin || Math.abs(z - d.centre[1]) > 103 + margin) continue
    for (const p of d.polygons) {
      if (inPoly(x, z, p)) return true
      if (margin > 0)
        for (let i = 0; i < p.length; i++)
          if (segDist(x, z, p[i], p[(i + 1) % p.length]) < margin) return true
    }
  }
  return false
}

export type SpanStyle =
  | 'walk'
  | 'shelter'
  | 'helix'
  | 'waves'
  | 'cavenagh'
  | 'jubilee'
  | 'orchard'
  | 'alexandra'
  | 'bedok'
  | 'jwalk'
  | 'rail'
  | 'reserve'
type Piece = [
  way: number,
  centre: Pt,
  size: number,
  clearance: number,
  style: SpanStyle,
  width: number,
  supports: Pt[],
  outline: Pt[],
  line: Pt[],
  parts: number[],
  roads: string[],
  extension: Pt,
]

export type Overpass = Item & {
  idx: number
  points: Pt[]
  height: number
  banks?: Pt[][]
  piers: Pt[]
  clearance: number
  posted: number
  roof: number
  design?: { style: SpanStyle; width: number; line: Pt[]; way: number; roads: string[] }
}
export const designs: Record<SpanStyle, number> = {
  walk: 1.61,
  shelter: 3.48,
  helix: 10.1,
  waves: 5.3,
  cavenagh: 10.1,
  jubilee: 1.8,
  orchard: 5.4,
  alexandra: 15.5,
  bedok: 11.6,
  jwalk: 4.2,
  rail: 6.9,
  reserve: 14.6,
}
export function addFootbridges(list: Overpass[], k: number) {
  for (const [
    way,
    [x, z],
    s,
    clearance,
    style,
    width,
    piers,
    points,
    line,
    ,
    roads,
  ] of source as unknown as Piece[]) {
    const banks = decks.find((d) => d.way === way)?.banks as Pt[][] | undefined
    const extent = banks ? [...points, ...banks.flat()] : points
    list.push({
      idx: list.length,
      id: 'overpass/w' + way,
      k,
      x,
      z,
      s,
      yaw: 0,
      name: crossings.get(way)?.name ?? 'Overhead bridge',
      banks,
      r: Math.max(...extent.map(([a, b]) => Math.hypot(x - a, z - b))),
      piers,
      points,
      height: clearance + designs[style],
      clearance,
      posted: clearance,
      roof: +(style === 'shelter' || style === 'jwalk' || style === 'orchard'),
      design: { style, width, line, way, roads },
    })
  }
}
