// Heights and outlines in street metres. OpenStreetMap contributors and
// Fly Around SG, ODbL 1.0. Sources and reconstruction notes in /map/MALLS.txt.
import { ionVisit } from './orchard'
import source from './mall-plans.json'
import type { Pt } from './geo'
import type { Sky } from './game'

type Plan = {
  key: string
  name: string
  x: number
  z: number
  base: number
  ring: number[]
  merged: number[]
  levels: [string, number, number, number[], string][]
}
type Section = {
  key: string
  low: number
  height: number
  points: Pt[]
  label: string
}
export type Mall = {
  index: number
  name: string
  short: string
  words: string
  story: string
  x: number
  z: number
  podium: number
  height: number
  points: Pt[]
  sections: Section[]
  landing: Pt
  yaw: number
  sign: string
  wall: number
  accent: number
  glass: number
  roof: number
}

// The approach point doubles as a guide for the sign painter. It is on
// the public street, never the middle of the building's footprint.
type Address = [number, Pt, string, string, number, number, number, string, string?, string?]
const directory: Address[] = [
  [
    74091,
    [-123, -1597],
    'Bugis+',
    'BUGIS+',
    0xf9f7e7,
    0xf85522,
    0x144262,
    'Once called Iluma, this mall pairs a white, faceted screen on Victoria Street with an orange block facing Queen Street.',
    'iluma bugis plus victoria street',
  ],
  [
    74109,
    [-70, -1680],
    'Bugis Street',
    'BUGIS STREET',
    0x7c1c22,
    0xe32925,
    0x38444a,
    'Follow the market stalls between Victoria Street and Queen Street. Even the canopy over the lane can stick to the durian.',
    'market canopy',
  ],
  [
    74137,
    [-120, -1596],
    'Bugis Arcade',
    'BUGIS JUNCTION',
    0xf5dfae,
    0xda7956,
    0x306d6b,
    'The west end of the covered shopping streets at Bugis Junction. Look for the pastel windows facing the link to Bugis+.',
    'bugis junction victoria street',
    'Bugis Junction arcade',
  ],
  [
    74112,
    [-71, -1690],
    'Bugis Junction',
    'BUGIS JUNCTION',
    0xffe8be,
    0xbb5850,
    0x4b737f,
    'Glass roofs shelter the old shopping streets of this Bugis complex. The covered arcade across from Bugis+ is a second find.',
    'rochor road',
  ],
  [
    56854,
    [-2712, -2230],
    'Shaw House',
    'SHAW HOUSE',
    0xddd6c5,
    0xd83342,
    0x235372,
    'Home of the Lido cinemas, at the crossroads of Scotts and Orchard. The tall office block rises behind the cinema frontage.',
    'lido isetan scotts road orchard',
  ],
  [
    60539,
    [-2584, -2156],
    'Tangs',
    'TANGS',
    0xf5d289,
    0x187154,
    0x4e756e,
    'Look for the green tiled eaves on Orchard Road and the octagonal hotel above them. The whole stack rolls up together.',
    'marriott tangs orchard road',
  ],
  [
    60537,
    [-2477, -2100],
    'Lucky Plaza',
    'LUCKY PLAZA',
    0xf5eacb,
    0xc88b32,
    0x396a78,
    'This Orchard Road landmark opened in 1978. The golden bubble lifts are a clue that there is more than shopping upstairs.',
    'orchard road',
  ],
  [
    60540,
    [-2540, -2134],
    'Wisma Atria',
    'WISMA ATRIA',
    0x2075c9,
    0x9bdfff,
    0x073a82,
    'The blue glass frontage catches the light between ION Orchard and Ngee Ann City. Its office tower steps back in three stages.',
    'orchard road',
  ],
  [
    60677,
    [-2328, -2023],
    'Ngee Ann City',
    'NGEE ANN CITY',
    0xb1644c,
    0xf6bc82,
    0x473c46,
    'Raymond Woo took inspiration from the Great Wall of China. Twin red towers frame the plaza in front of Takashimaya.',
    'takashimaya taka nac orchard road',
  ],
  [
    60538,
    [-2332, -2024],
    'Paragon',
    'PARAGON',
    0xd3cdc6,
    0x8f8d89,
    0x3b5a69,
    'Silver fins face Orchard Road at Bideford Road. The medical tower tucked behind the shops comes along for the ride.',
    'bideford orchard road paragon medical',
  ],
  [
    64267,
    [-1966, -1830],
    '313@Somerset',
    '313',
    0xd9dbce,
    0xd93735,
    0x344f5b,
    'One of the shopping centres above Somerset MRT. Head east along Orchard Road to find the glass bridge to Emerald.',
    '313 somerset orchard road',
  ],
  [
    64279,
    [-1897, -1800],
    'Orchard Gateway',
    'ORCHARDGATEWAY',
    0xbacbce,
    0x3f9cb7,
    0x1e536b,
    'A hotel and shops fill this long site between Orchard Road and Somerset Road. Look across the road for its smaller partner.',
    'orchardgateway jen orchard road',
  ],
  [
    64396,
    [-1907, -1804],
    'Gateway Emerald',
    'EMERALD',
    0xcee1df,
    0x258895,
    0x254f60,
    'The smaller half of Orchard Gateway stands at the foot of Emerald Hill. Both halves can fit on the same durian.',
    'orchardgateway emerald hill orchard road',
  ],
  [
    64260,
    [-1822, -1775],
    'Orchard Central',
    'ORCHARD CENTRAL',
    0x91a8b7,
    0x47975c,
    0x35546b,
    'Find the diagonal escalators and greenery on the tall frontage just east of Orchard Gateway.',
    'orchard road',
  ],
  [
    67276,
    [-1257, -1597],
    'Plaza Singapura',
    'PLAZA SINGAPURA',
    0xe4dfdb,
    0x64c6de,
    0x28536e,
    'The curved shopping frontage overlooks Dhoby Ghaut. The two blocks of The Atrium at the east end come with it.',
    'dhoby ghaut atrium orchard road',
  ],
  [
    74411,
    [-351, -896],
    'Raffles City',
    'RAFFLES CITY',
    0xeee0c6,
    0xbc8955,
    0x1f4d63,
    'Two hotels and an office tower share one podium. The round balconies of the Stamford hotel climb above City Hall MRT.',
    'stamford swissôtel swissotel fairmont city hall',
    'Raffles City',
  ],
  [
    77633,
    [138, -526],
    'Marina Square',
    'MARINA SQUARE',
    0xf8ead0,
    0x36a9cd,
    0x467897,
    'A wide spread of shops between Raffles Boulevard and the bay. Its footprint sets the pickup size.',
    'marina centre',
  ],
  [
    57079,
    [-2756, -926],
    'Great World',
    'GREAT WORLD',
    0xe2cea8,
    0xb97148,
    0x496581,
    'Twin office towers rise from the south end of this mall between Zion Road and Kim Seng Road. Its name recalls an amusement park.',
    'great world city zion road',
    'Great World',
  ],
  [
    53023,
    [-3198, -110],
    'Tiong Bahru Plaza',
    'TIONG BAHRU PLAZA',
    0xf7e8c9,
    0xdb4335,
    0x276681,
    'Roll west along Tiong Bahru Road from the market. The tower at the east end of this shopping centre comes with the shops.',
    'tiong bahru road',
  ],
  [
    34546,
    [-7574, -2252],
    'Rochester Mall',
    'ROCHESTER MALL',
    0xdedbd0,
    0x936244,
    0x345a62,
    'Rochester Drive goes right through the building. A small durian can slip under the upper floors on the way to Buona Vista.',
    'rochester drive buona vista',
  ],
  [
    105775,
    [5145, -2124],
    'Odeon Katong',
    'ODEON KATONG',
    0xeee5cb,
    0x9a3429,
    0x455c61,
    'Off East Coast Road, the covered stretch of Mugliston Road is short enough to miss on a fast roll.',
    'east coast road mugliston',
  ],
  [
    24815,
    [-10129, -3351],
    'Clementi Mall',
    'CLEMENTI MALL',
    0xede7d1,
    0x9f3471,
    0x327787,
    'Find the tower over the bus interchange beside Clementi MRT. The shopping podium is only a fraction of its height.',
    'commonwealth avenue west',
  ],
  [
    15989,
    [-12488, -5290],
    'Jem',
    'JEM',
    0xdfdfc6,
    0x60a236,
    0x38878d,
    'Jurong East MRT has neighbours on both sides of its walkways. Jem and Westgate are separate finds.',
    'jurong east jurong gateway road',
    'Jem',
  ],
  [
    15977,
    [-12610, -5523],
    'Westgate',
    'WESTGATE',
    0xd6d9ce,
    0x387e73,
    0x397493,
    'Look for the green terraces on the Jurong East shopping block facing Gateway Drive. Jem is just to the south-east.',
    'jurong east gateway drive',
  ],
  [
    9755,
    [-16780, -6104],
    'Jurong Point',
    'JURONG POINT',
    0xf3dec2,
    0xe56a20,
    0x4d627a,
    'Take Boon Lay MRT as your cue. Twelve residential blocks and a shopping centre share one enormous footprint here.',
    'boon lay jurong west',
  ],
  [
    102630,
    [4553, -3430],
    'Wisma Geylang',
    'WISMA GEYLANG SERAI',
    0xe6c78e,
    0x8d542e,
    0x3b5d5b,
    'The sloping eaves recall a Malay house. This community and cultural centre faces Geylang Road.',
    'geylang road',
  ],
  [
    121673,
    [9907, -7412],
    'Tampines Mall',
    'TAMPINES MALL',
    0xe8decf,
    0xf48128,
    0x237b99,
    'A short roll from Tampines MRT, the mall occupies a nearly square site with two raised sections on the roof.',
    'tampines avenue 4',
  ],
  [
    87551,
    [1887, -7291],
    'nex',
    'NEX',
    0xdcd9b2,
    0x74b735,
    0x436570,
    'Above Serangoon interchange, the shopping centre stretches towards Upper Serangoon Road. Look for the rooftop greenery.',
    'serangoon central',
  ],
  [
    101640,
    [4374, -11909],
    'Compass One',
    'COMPASS ONE',
    0xe3e0d3,
    0xc5374a,
    0x316582,
    'The Sengkang town centre mall used to be called Compass Point. The MRT, LRT and bus interchange all meet here.',
    'sengkang compass point',
  ],
]

export const malls = new Map<number, Mall>()
export const mallSkip = new Set<number>()
for (const [index, landing, short, sign, wall, accent, glass, story, aliases, override] of directory) {
  const { x, z, base, ring, merged, levels, ...row } = (source as unknown as Record<number, Plan>)[index]
  for (const id of merged) mallSkip.add(id)
  function unpack(p: number[]): Pt[] {
    const plan: Pt[] = []
    for (let i = 0; i < p.length; i += 2) plan.push([(x * 100 + p[i]) / 100, (z * 100 + p[i + 1]) / 100])
    return plan
  }
  const name = override ?? row.name
  const yaw = Math.atan2(x - landing[0], landing[1] - z)
  const sections = levels.map(([key, low, height, p, label]) => ({
    key,
    low,
    height,
    points: unpack(p),
    label,
  }))
  malls.set(index, {
    index,
    name,
    short,
    story,
    landing,
    x,
    z,
    sign,
    yaw,
    wall,
    accent,
    glass,
    roof: index === 60677 ? 0xe79669 : 0xefe6cb,
    words: [name, short, sign, aliases, 'mall shopping', ...sections.map((s) => s.label)]
      .join(' ')
      .toLowerCase(),
    points: unpack(ring),
    podium: base,
    sections,
    height: Math.max(base, ...sections.map((l) => l.height)),
  })
}
// An exact place name starts a separate outing. A partial or ambiguous
// search should leave the player's main roll alone.
export function findMall(query: string | null) {
  if (!query?.trim()) return
  const key = query.trim().toLowerCase()
  if (key === 'ion orchard' || key === 'ion') return ionVisit
  for (const m of malls.values()) if (m.name.toLowerCase() === key) return m
  for (const m of malls.values()) {
    if ([m.short, m.sign].some((n) => n.toLowerCase() === key)) return m
  }
  if (key === 'bugis plus') return malls.get(74091)
  if (key === 'takashimaya') return malls.get(60677)
}
export function setMallHeights(sky: Sky[]) {
  for (const m of malls.values()) {
    const v = sky[m.index]
    if (v && v[0] === m.x && v[1] === m.z) v[4] = m.height
  }
}
