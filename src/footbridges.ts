// OpenStreetMap paths over arterial roads, plus local bridge designs.
// Conversion, coverage and site references in /map/FOOTBRIDGES.txt.
import { crossings } from './bridge-sites'
import source from './footbridges.json'
import type { Pt } from './geo'
import type { Item } from './items'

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
    list.push({
      idx: list.length,
      id: 'overpass/w' + way,
      k,
      x,
      z,
      s,
      yaw: 0,
      name: crossings.get(way)?.name ?? 'Overhead bridge',
      r: Math.max(...points.map(([a, b]) => Math.hypot(x - a, z - b))),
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
