import corrections from './flat-heights.json'
import type { Sky } from './game'

// See public/map/HDB.txt. Coordinates are in the game's metre grid. Yaw
// points out of the wall, with zero facing south as in Three.js.
export type Flat = [
  index: number,
  block: string,
  street: string,
  postal: string,
  floors: number,
  year: number,
  x: number,
  z: number,
  fromX: number,
  fromZ: number,
  outward: number,
  through?: number,
]

// Keep collision and selection deterministic even if the optional address
// directory is still loading. Never apply an estimate to a different height.
export function setFlatHeights(sky: Sky[]) {
  for (const [i, x, z, base, h] of corrections) {
    const block = sky[i]
    if (block?.[0] === x && block[1] === z && block[4] === base) block[4] = h
  }
}
export const blockId = (i: number) => (i === 57235 ? '58' : i === 57247 ? '71' : 'b' + i)
export const flatName = (home: Flat) => 'Blk ' + home[1] + ' ' + home[2]
const abbreviations = new Map(
  Object.entries({
    ave: 'avenue',
    bt: 'bukit',
    dr: 'drive',
    cl: 'close',
    cres: 'crescent',
    ctrl: 'central',
    jln: 'jalan',
    lor: 'lorong',
    nth: 'north',
    pl: 'place',
    pk: 'park',
    rd: 'road',
    st: 'street',
    sth: 'south',
    ter: 'terrace',
    upp: 'upper',
    hts: 'heights',
    gdns: 'gardens',
    kg: 'kampong',
    tg: 'tanjong',
    tpy: 'toa payoh',
    amk: 'ang mo kio',
    cck: 'choa chu kang',
    ctr: 'centre',
    cct: 'circuit',
    sq: 'square',
    cir: 'circle',
    gdn: 'garden',
    pt: 'point',
    gr: 'grove',
    est: 'estate',
    blvd: 'boulevard',
    cwealth: 'commonwealth',
  }),
)

export class Housing {
  byIndex = new Map<number, Flat>()
  byPostal = new Map<string, Flat>()
  private street = new Map<string, string>()
  constructor(public rows: Flat[]) {
    for (const r of rows) {
      this.byIndex.set(r[0], r)
      this.byPostal.set(r[3], r)
      if (!this.street.has(r[2])) this.street.set(r[2], r[2].toLowerCase().replace(/['’]/g, ''))
    }
  }
  // Match a whole block number. "17 Tiong Bahru" must never resolve to
  // number 117, and "street 61" names a road, not the building number.
  matches(query: string) {
    const q = query.toLowerCase().replace(/['’]/g, '').replace(/[.,#]/g, ' ').trim()
    const code = q.match(/^(?:(?:singapore|s|sg)\s*)?(\d{6})$/)
    if (code) {
      const hit = this.byPostal.get(code[1])
      return hit ? [hit] : []
    }
    const words = q
      .replace(/\b(?:hdb|block|blk)(?=\d|\b)\s*/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
    const ident = words[0]?.match(/^\d{1,3}[a-z]?$/) ? words.shift()!.toUpperCase() : undefined
    const parts = words.map((w, i) =>
      !i && w === 'st' && !/^\d/.test(words[i + 1] ?? '') ? 'saint' : (abbreviations.get(w) ?? w),
    )
    return this.rows.filter(([, number, street, postal, , year]) => {
      if (ident && ident !== number) return false
      const text = this.street.get(street)!
      return parts.every((w, i) => {
        if (/^\d+$/.test(w)) {
          if (w.length >= 5) return postal.startsWith(w)
          if (w.length === 4) return String(year) === w
          if (i && /^(street|avenue|drive|lorong|road|close|ring)$/.test(parts[i - 1]))
            return text.split(' ').includes(w)
          return number === w || text.split(' ').includes(w)
        }
        return number.toLowerCase() === w || text.includes(w)
      })
    })
  }
}
