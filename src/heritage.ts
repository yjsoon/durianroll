/** URA Master Plan 2025, NParks and NHB via data.gov.sg. Conversions
 * and dates are documented in public/map/NEIGHBOURHOODS.txt. */
import zones from './neighbourhoods.json'
import rows from './heritage.json'
import { PolyIndex, type Pt } from './geo'
import type { Item } from './items'

const ring = (row: number[]) => {
  const p: Pt[] = []
  for (let j = 0; j < row.length; j += 2) p.push([row[j], row[j + 1]])
  return p
}
type Subzone = [string, string, number[], ...number[][]]
const index = new PolyIndex(
  (zones as Subzone[]).map(([name, area, coords, ...holes]) => ({
    name,
    area,
    poly: ring(coords),
    holes: holes.map(ring),
  })),
  1024,
)
export function neighbourhood(x: number, z: number) {
  const zone = index.find(x, z)
  if (!zone) return
  const { name, area } = zone
  return { name, area, title: name === area ? name : name + ' · ' + area }
}

export const heritageTree = 62
export const heritageHeight = 22
type HeritageRow = [number, number, string, string, string, Pt | [], Pt]
export const heritage = (rows as HeritageRow[]).map(([x, z, name, note, slug, tree, approach], idx) => {
  const kind = tree.length ? ('tree' as const) : ('monument' as const)
  const id = kind === 'tree' ? 'tree/' + slug : undefined
  const url =
    kind === 'tree'
      ? 'https://heritagetrees.nparks.gov.sg/' + slug + '/'
      : 'https://www.roots.gov.sg/places/places-landing/Places/national-monuments/' + slug
  const [u, v] = tree.length ? tree : [x, z]
  const yaw = Math.atan2(u - approach[0], approach[1] - v)
  const locality = neighbourhood(x, z)
  const where = locality?.title ?? ''
  const detail = note.replace(/ · (in|at)?[. ]*$/i, '') || where || 'Singapore'
  const text = [name, detail, where, slug].join(' ').toLowerCase()
  return { x, z, name, note: detail, slug, kind, id, url, approach, yaw, idx, u, v, where, text }
})
export type HeritageSite = (typeof heritage)[number]
export const trees: Item[] = heritage
  .filter((p) => p.kind === 'tree')
  .map(({ id, idx, u, v, approach }) => ({
    x: u,
    z: v,
    yaw: Math.atan2(approach[0] - u, approach[1] - v),
    k: heritageTree,
    idx,
    id: id!,
    name: 'Heritage tree',
    s: heritageHeight,
    r: heritageHeight * 0.081,
  }))
export function treeName(t: Item) {
  return t.k === heritageTree ? heritage[t.idx!]?.name : undefined
}
export function heritageRainTree(t: Item) {
  if (t.k !== heritageTree) return false
  const name = treeName(t)
  return name === 'Rain Tree' || name === 'Samanea saman'
}
// Avoid two separate trunks where the canopy survey has an estimate
// for an individual tree already listed in the NParks register.
const treeCells = new Map<number, Item[]>()
const cell = (x: number, z: number) => Math.floor(x / 24) * 10000 + Math.floor(z / 24)
for (const t of trees)
  for (const u of [-3, 3])
    for (const v of [-3, 3]) {
      const key = cell(t.x + u, t.z + v)
      if (!treeCells.has(key)) treeCells.set(key, [])
      const a = treeCells.get(key)!
      if (!a.includes(t)) a.push(t)
    }
export const byTrunk = (x: number, z: number) =>
  treeCells.get(cell(x, z))?.some((t) => (x - t.x) ** 2 + (z - t.z) ** 2 < 8.5)
