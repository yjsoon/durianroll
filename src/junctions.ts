// A supplement to the central SingaRide survey, loaded by the existing
// map worker. See /map/JUNCTIONS.txt. Only materialise heads for street
// tiles in memory. A collected head is omitted from both light and brake tests.
import type { Item } from './items'
import type { CornerLayer } from './corners'
import { crossing, signal, beacon } from './wayfinding'
export type Head = [
  x: number,
  z: number,
  azimuth: number,
  kind: 0 | 1 | 2 | 3,
  serial: number,
  school: number,
]
export type JunctionData = { poles: Record<string, Head[]>; corners: CornerLayer }
export type LampCells = Map<number, Item[]>
const key = (x: number, z: number) => Math.floor(x / 64) * 10000 + Math.floor(z / 64)

export function headItem([x, z, bearing, kind, no, school]: Head): Item {
  const flashing = kind === 3
  return {
    id: 'lta/' + no,
    x,
    z,
    s: flashing ? 3.18 : kind ? 2.84 : 3.85,
    k: flashing ? beacon : kind ? crossing : signal,
    name: flashing ? 'Zebra beacon' : kind ? 'Crossing signal' : 'Traffic light',
    yaw: Math.PI - (bearing * Math.PI) / 180,
    r: flashing ? 0.178 : 0.25,
    timer: kind === 2,
    school: !!school,
  }
}

export class Junctions {
  cells: LampCells = new Map()
  private loaded = new Map<string, Item[]>()
  private raw: JunctionData['poles'] = {}
  load(poles: JunctionData['poles']) {
    this.raw = poles
  }
  add(tile: string) {
    const old = this.loaded.get(tile)
    if (old) return old
    const rows = this.raw[tile]
    if (!rows) return []
    const list = rows.map(headItem)
    for (const lamp of list) {
      const i = key(lamp.x, lamp.z)
      const a = this.cells.get(i)
      if (a) a.push(lamp)
      else this.cells.set(i, [lamp])
    }
    this.loaded.set(tile, list)
    return list
  }
  remove(tile: string) {
    for (const lamp of this.loaded.get(tile) ?? []) {
      const i = key(lamp.x, lamp.z),
        a = this.cells.get(i)!
      a.splice(a.indexOf(lamp), 1)
      if (!a.length) this.cells.delete(i)
    }
    this.loaded.delete(tile)
  }
}
