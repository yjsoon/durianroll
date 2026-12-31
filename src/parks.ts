import areas from './parks.json'
import { PolyIndex, type Pt } from './geo'

// URA parks and NParks path names, simplified to metres in build_parks.py.
// A label can cover multiple parcels. Only clear, tested approaches get pins.
type Area = [string, [number, number, number] | [], number[][][]]
const data = areas as Area[]
function path(values: number[]) {
  const out: Pt[] = []
  for (let i = 0; i < values.length; i += 2) out.push([values[i], values[i + 1]])
  return out
}
const parks = new PolyIndex(
  data.flatMap(([name, , plots]) =>
    plots.map(([edge, ...islands]) => ({ name, poly: path(edge), holes: islands.map(path) })),
  ),
  384,
)
export function parkName(x: number, z: number) {
  return parks.find(x, z)?.name
}

const names: Record<string, string> = {
  'Bishan–Ang Mo Kio Park': 'Bishan AMK',
  'Singapore Botanic Gardens': 'Botanical Gardens SBG',
  'East Coast Park': 'ECP',
  'MacRitchie Reservoir Park': 'Mac Ritchie',
  'Lakeside Garden': 'Jurong Lake Gardens',
  'Chinese Garden': 'Jurong Lake Gardens',
  'Japanese Garden': 'Jurong Lake Gardens',
  HortPark: 'Hort Park Southern Ridges',
  'Hindhede Nature Park': 'Bukit Timah',
  'Mount Faber Park': 'Mt Faber Southern Ridges',
  'Kent Ridge Park': 'Southern Ridges',
  'Telok Blangah Hill Park': 'Southern Ridges',
}
const key = (q: string) =>
  q.toLowerCase().trim().replace(/['’]/g, '').replace(/[–-]/g, ' ').replace(/\s+/g, ' ')
// A slightly higher look down the path shows the first windfalls over the stem.
export const parkPitch = 0.272
export const parkVisits = data.flatMap(([name, start]) => {
  if (!start.length) return []
  const [x, z, yaw] = start
  const words = key(name + ' ' + (names[name] ?? ''))
  return [
    {
      name,
      x,
      z,
      yaw,
      words: name.toLowerCase() + ' ' + words + ' ' + words.replaceAll(' ', '-'),
      d: 0.6,
      hall: false,
    },
  ]
})
export function findPark(s: string | null) {
  if (!s) return
  const query = key(s)
  return parkVisits.find((p) => key(p.name) === query)
}
