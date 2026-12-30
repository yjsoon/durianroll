/** Use short local forms on the enamel only. Names in search, history
 * and the album retain the original spelling and turn indications. */
const short: Record<string, string> = {
  Avenue: 'Ave',
  Boulevard: 'Blvd',
  Bukit: 'Bt',
  Central: 'Ctrl',
  Crescent: 'Cres',
  Close: 'Cl',
  Court: 'Ct',
  Drive: 'Dr',
  Estate: 'Est',
  Expressway: 'Expwy',
  Gardens: 'Gdns',
  Heights: 'Hts',
  Highway: 'Hwy',
  Industrial: 'Ind',
  Jalan: 'Jln',
  Lorong: 'Lor',
  North: 'Nth',
  Parkway: 'Pkwy',
  Place: 'Pl',
  Road: 'Rd',
  Saint: 'St',
  South: 'Sth',
  Street: 'St',
  Tanjong: 'Tg',
  Tanjung: 'Tg',
  Terrace: 'Ter',
  Upper: 'Upp',
}
const arrows = '←→↑↔'
const cache = new Map<string, Blade>()
export type Blade = {
  name: string
  arrow: string
  width: number
  height: number
  halfText: number
  centre: number
  post: number
  shape: number
  ink: number
  y: number
  upper: number
}

// Metres in the street, normalised at the final mesh. A small set of
// standard blanks share geometry across thousands of different names.
export function blade(word = 'Shenton Way', brown = 0) {
  const tag = brown ? 'B/' + word : word
  const hit = cache.get(tag)
  if (hit) return hit
  const arrow = arrows.includes(word[0]) ? word[0] : ''
  const name = (arrow ? word.slice(1).trim() : word).replace(/[A-Za-z]+/g, (w) => short[w] ?? w)
  let length = 0
  for (const c of name) length += /[iIfltj1 .']/u.test(c) ? 0.56 : /[wMWm]/u.test(c) ? 1.35 : 1
  const size = length <= 9 ? 0 : length <= 12 ? 1 : length <= 15 ? 2 : 3
  const width = arrow ? 3.08 : [1.63, 2.04, 2.42, 2.94][size]
  const height = arrow ? 0.495 : 0.332
  const post = width > 2.5 && !arrow ? 0.595 : 0
  const centre = arrow === '←' || arrow === '↑' ? 0.198 : arrow === '→' ? -0.198 : 0
  // The forward arrow only faces its approach. For a turn the glyph
  // has the same world direction on both sides of the panel.
  const b = {
    name,
    arrow,
    width,
    height,
    post,
    centre,
    halfText: width / 2 - (arrow ? (arrow === '↔' ? 0.464 : 0.288) : 0.098),
    shape: (arrow ? 4 + arrows.indexOf(arrow) : size) + (brown ? 8 : 0),
    ink: brown ? 0x964927 : arrow ? 0x006745 : 0x009055,
    y: 3.16 - height * 0.5,
    upper: 3.16 - height,
  }
  cache.set(tag, b)
  return b
}
