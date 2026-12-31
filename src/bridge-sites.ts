// Positions in the same metre grid as the road network. The landing
// looks at the span from its approach and keeps the player off the piers.
import type { Pt } from './geo'
import type { Item } from './items'

type Site = {
  name: string
  landing: Pt
  pitch: number
  story: string
  aliases: string[]
  angle: number
  caption: string
  cruise?: [string, string]
}
export const crossings = new Map<number, Site>([
  [
    474288924,
    {
      name: 'Orchard Gateway Bridge',
      landing: [-1927.3, -1812],
      pitch: -0.25,
      angle: 1.2,
      story:
        'The glass tube across Orchard Road connects the shopping centres on opposite sides of the street, above the bus lane.',
      aliases: ['Orchard Gateway link', 'Orchard Gateway tube', 'Emerald Hill bridge'],
      caption: 'Both sides of Orchard, lah!',
    },
  ],
  [
    41664963,
    {
      name: 'Alexandra Arch',
      landing: [-5970.2, 494.2],
      pitch: -0.25,
      angle: 0.4,
      story:
        'A tilted white arch curves like an open leaf above Alexandra Road. The 80 m crossing links the Southern Ridges to HortPark.',
      aliases: ['Alexandra bridge', 'HortPark bridge'],
      caption: 'The arch fits!',
    },
  ],
  [
    41665003,
    {
      name: 'Henderson Waves',
      landing: [-4468.6, 895.1],
      pitch: -0.47,
      angle: 0.49,
      story:
        'The timber ribs create little sheltered places to sit above Henderson Road. This 274 m walk links Mount Faber and Telok Blangah Hill.',
      aliases: ['Henderson Waves Bridge', 'Henderson bridge'],
      caption: 'Made waves at Henderson!',
    },
  ],
  [
    692643000,
    {
      name: 'Bukit Timah Truss Bridge',
      landing: [-8304, -5726],
      pitch: -0.22,
      angle: 1.1,
      story:
        'The Rail Corridor passes over Bukit Timah and Dunearn roads. The steel trusses carried the railway before the line became a walking route.',
      aliases: ['Bukit Timah railway bridge', 'Rail Corridor', 'Dunearn Road bridge'],
      caption: 'Old train line, new ride!',
    },
  ],
  [
    169382414,
    {
      name: 'Upper Bukit Timah Truss Bridge',
      landing: [-9835.8, -8013.2],
      pitch: -0.23,
      angle: 1.15,
      story:
        'The northern of the two conserved steel truss bridges carries the Rail Corridor across Upper Bukit Timah Road, near The Rail Mall.',
      aliases: ['Upper Bukit Timah railway bridge', 'Rail Mall bridge'],
      caption: 'Truss me, can fit!',
    },
  ],
  [
    164881537,
    {
      name: 'Helix Bridge',
      // Leave the full camera arm clear of the wall at NS Square.
      landing: [463, -370],
      pitch: -0.19,
      angle: 1.28,
      story:
        'Two steel spirals wrap around the path across Marina Bay. Look for the four viewing platforms facing the water.',
      aliases: ['The Helix', 'Helix', 'Double Helix Bridge'],
      caption: 'Double twist, shiok!',
    },
  ],
  [
    315739150,
    {
      name: 'Jubilee Bridge',
      landing: [-198, -196],
      pitch: -0.18,
      angle: 1.3,
      story:
        'The curved pedestrian bridge next to Esplanade Bridge links Merlion Park to the waterfront by the Esplanade.',
      aliases: ['Merlion Park bridge', 'Esplanade footbridge'],
      caption: 'Across the bay in one roll!',
    },
  ],
  [
    534684103,
    {
      name: 'Cavenagh Bridge',
      // Start on the grass with the suspension cables and the Fullerton ahead.
      landing: [-402, -232],
      pitch: -0.18,
      angle: 1.15,
      story:
        'The white stays and two portals at the river mouth once framed road traffic. The bridge now connects the Civic District to the Fullerton on foot.',
      aliases: ['Cavenagh', 'Fullerton footbridge'],
      caption: 'Durians allowed, right?',
    },
  ],
  [
    41524384,
    {
      name: 'Bedok Town Park Bridge',
      cruise: ['PIE', 'Tuas'],
      landing: [7501.1, -5429.6],
      pitch: -0.19,
      angle: 1.04,
      story:
        'A pair of arches spans both directions of the PIE on the way to Bedok Town Park. You can cruise underneath it towards Tuas.',
      aliases: ['Bedok arch', 'Bedok Town Park', 'PIE Bedok arch'],
      caption: 'PIE also can!',
    },
  ],
  [
    329103217,
    {
      name: 'J-Walk at Boon Lay Way',
      landing: [-12523.9, -5494.6],
      pitch: -0.21,
      angle: -0.5,
      story:
        'Sheltered connections tie Jurong East’s malls and transport hubs together. This span crosses Boon Lay Way by Jurong Gateway Road.',
      aliases: ['J-Walk', 'JWalk', 'Jurong East footbridge'],
      caption: 'Dry all the way!',
    },
  ],
  [
    502258427,
    {
      name: 'Eco-Link@BKE',
      cruise: ['BKE', 'Woodlands'],
      landing: [-8016.5, -7861.4],
      pitch: -0.17,
      angle: 1,
      story:
        'Two nature reserves meet on this hourglass-shaped bridge. The Sunda pangolin is one of the animals recorded crossing over the Bukit Timah Expressway.',
      aliases: [
        'BKE Eco Link',
        'Ecolink BKE',
        'BKE wildlife bridge',
        'Eco Link',
        'EcoLink',
        'Bukit Timah Eco Link',
      ],
      caption: 'Pangolin express!',
    },
  ],
  [
    937011211,
    {
      name: 'Mandai Wildlife Bridge',
      landing: [-8132.2, -13541.9],
      pitch: -0.17,
      angle: -0.74,
      story:
        'This 140 m crossing carries a strip of forest over Mandai Lake Road. Trees of different heights shelter animals on their way between the two sides.',
      aliases: ['Mandai Bridge', 'Eco Link Mandai', 'Mandai Ecolink', 'Mandai wildlife crossing'],
      caption: 'Forest got flyover!',
    },
  ],
  [
    1023095823,
    {
      name: 'Eco-Link @ Bidadari',
      landing: [1983.3, -6238.6],
      pitch: -0.16,
      angle: -0.49,
      story:
        'A planted strip crosses Bidadari Park Drive near Woodleigh. Follow the two carriageways underneath the greenery.',
      aliases: ['Bidadari Eco Link', 'Bidadari Bridge', 'Bidadari Ecolink', 'Bidadari wildlife bridge'],
      caption: 'Park upstairs, traffic downstairs!',
    },
  ],
])
const ids = new Map([...crossings].map(([id, s]) => ['overpass/w' + id, s]))
export const bridgeSite = (it: Pick<Item, 'id'>) =>
  it.id.startsWith('overpass/w') ? ids.get(it.id) : undefined
