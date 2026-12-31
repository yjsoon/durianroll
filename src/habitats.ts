import { hash, mulberry } from './geo'
import { makeProp, type Item } from './items'
import { motor, pathFor, patrol } from './motion'
import { communityCats, villageDog, corgi, pigeon, mynah, rooster, hen } from './neighbours'
import type { Art } from './art'
import { stride } from './swarm/paw-steps/gait'

// Paths follow surveys. Crowds and wildlife are simulated for the game.
// See /map/HABITATS.txt for data sources and positioning rules.
export type Habitat = { c: number[]; p: number[][] }
export const scenes = [
  'street',
  'estate',
  'park',
  'shops',
  'hawker',
  'station',
  'Orchard',
  'industry',
  'reserve',
  'dog run',
  'waterfront',
] as const
const cat = 1,
  dog = 2,
  flock = 3,
  mynas = 4,
  fowl = 5,
  otters = 6,
  pups = 7
// Commuters by the MRT, neighbours carrying groceries near markets and
// joggers on connectors. Every path can take a mix of walking styles.
const everyday = [0, 1, 2, 3, 4, 5, 5]
const garden = [1, 4, 5, 1, 4, 3, 2, 0, 1, 4]
const retail = [5, 2, 3, 5, 0, 2, 5, 3, 5, 2, 0, 5, 4, 1]
const housing = [0, 1, 2, 3, 0, 5, 3, 2, 4, 0, 3]
const commuters = [5, 5, 5, 3, 4, 2, 5, 0, 1]
const styles = [
  everyday,
  housing,
  garden,
  retail,
  housing,
  commuters,
  retail,
  commuters,
  garden,
  garden,
  garden,
]

// A five-integer record is one straight, screened walking corridor. No
// per-person data is fetched. Only instantiate local 96 m pavement cells.
export function addNeighbours(
  key: string,
  { c }: Habitat,
  add: (x: number, z: number, make: () => Item[]) => void,
) {
  const [x, z] = key.split('_').map((i) => Number(i) * 2048)
  for (let j = 0; j < c.length; j += 5) {
    add(x + (c[j] + c[j + 2]) * 0.05, z + (c[j + 1] + c[j + 3]) * 0.05, () => corridor(c, j, x, z))
  }
}

export function corridor(c: number[], j: number, x: number, z: number) {
  const a = { x: x + c[j] * 0.1, z: z + c[j + 1] * 0.1 },
    b = { x: x + c[j + 2] * 0.1, z: z + c[j + 3] * 0.1 }
  const label = c[j + 4],
    count = label & 7,
    pack = (label >> 3) & 7,
    place = (label >> 6) & 15
  const id = 'walk/' + (x * 20 + c[j] + c[j + 2]) + '/' + (z * 20 + c[j + 1] + c[j + 3]) + '/'
  const rand = mulberry(hash(id))
  const step = Math.hypot(b.x - a.x, b.z - a.z)
  const offset = rand() * step * 2
  const playlist = styles[place]
  const result: Item[] = []
  const pet = pack === dog || pack === pups
  const side = rand() < 0.5 ? -1 : 1
  const sharedPace = 0.91 + 0.46 * rand()
  // Maintain spacing through turns. Walkers on opposite legs pass on
  // their left. Dog and walker use the same phase at the turnaround.
  let prev = -1
  for (let n = 0; n < count; n++) {
    const leader = pet && n === 0
    let style = playlist[Math.floor(rand() * playlist.length)]
    if (style === prev) style = (style + 1 + Math.floor(rand() * 5)) % 6
    if (leader) style = [0, 3, 5][Math.floor(rand() * 3)]
    prev = style
    const base =
      style === 1 || style === 4 ? 1.88 + rand() * 0.46 : style === 2 ? 0.89 + rand() * 0.11 : sharedPace
    const speed = leader || count > 2 ? sharedPace : base
    const t = patrol(id + n, a, b, style, speed, offset + (step * 2 * n) / count, false)
    const m = t.motion!
    if (!pet) m.passLeft = count > 1 ? 0.298 : 0.13 + rand() * 0.16
    else if (n === 0) m.path.offset = -side * 0.32
    else m.passLeft = 0.32
    result.push(t)
  }
  if (!pack) return result
  const size =
    pack === cat || pack === dog
      ? 1
      : pack === otters
        ? 2 + Math.floor(rand() * 3)
        : pack === flock
          ? 3 + Math.floor(rand() * 3)
          : 2 + Math.floor(rand() * 2)
  // A family sets off together. Differences in step length and
  // pause phase should not separate a brood over a long session.
  let cadence = 0,
    peckTime = 0
  for (let n = 0; n < size; n++) {
    const k =
      pack === cat
        ? communityCats[Math.floor(rand() * communityCats.length)]
        : pet
          ? rand() < 0.44
            ? corgi
            : villageDog
          : pack === otters
            ? 10
            : pack === flock
              ? pigeon
              : pack === mynas
                ? mynah
                : n === 0
                  ? rooster
                  : hen
    const t = makeProp(id + 'a' + n, k, a.x, a.z)
    const small = pack === mynas || pack === flock
    let speed =
      pack === otters
        ? 1.26
        : pet
          ? n === 0
            ? sharedPace
            : 1.41 + rand() * 0.64
          : pack === cat
            ? 0.42 + rand() * 0.23
            : small
              ? 0.42 + rand() * 0.31
              : 0.65 + rand() * 0.13
    if (!n) cadence = speed
    if (!pet) speed = cadence
    const lane = pet && n === 0 ? side * 0.34 : (n % 2 ? -1 : 1) * (0.13 + 0.22 * rand())
    const start = offset + n * Math.min((step * 1.55) / size, pack === otters ? 1.31 : pet ? 2.08 : 0.67)
    t.motion = motor(
      pathFor([a, b], lane),
      speed,
      start,
      t.s * (small ? 0.68 : pet ? stride(k) : pack === otters ? 0.57 : 0.78),
      true,
    )
    if (!pet && pack !== otters) {
      const seed = rand() * 6.71
      if (!n) peckTime = seed
      t.motion.foraging = peckTime
    }
    result.push(t)
  }
  return result
}

type Span = (points: number[], draw: (art: Art) => void, compact?: boolean) => void

// Add only missing NParks footpaths, park connectors and boardwalks.
// They sit below existing lane, walkway and pavement paint.
export function paintHabitat(key: string, data: Habitat, span: Span) {
  const [a, b] = key.split('_').map((n) => Number(n) * 2048)
  for (const [style, ...xy] of data.p) {
    const p = xy.map((v, k) => v * 0.1 + (k % 2 ? b : a))
    const width = style === 2 ? 1.82 : style === 3 ? 2.85 : 1.72
    const surface = style === 3 ? 0xb96962 : style === 4 ? 0xb78258 : 0xdec9aa
    const lip = style === 4 ? 0x805239 : 0xffedd2
    span(
      p,
      (art) => {
        for (let i = 2; i < p.length; i += 2) {
          const x = (p[i] + p[i - 2]) * 0.5,
            z = (p[i + 1] + p[i - 1]) * 0.5
          const dx = p[i] - p[i - 2],
            dz = p[i + 1] - p[i - 1]
          const h = Math.atan2(-dz, dx),
            length = Math.hypot(dx, dz)
          art.ground(lip, x, -0.032, z, length + 0.17, width + 0.18, h)
          art.ground(surface, x, -0.03, z, length + 0.21, width, h)
          if (style === 3) {
            for (let j = 1.41; j < length; j += 3.4) {
              art.ground(
                lip,
                p[i - 2] + (dx * j) / length,
                -0.028,
                p[i - 1] + (dz * j) / length,
                1.5,
                0.064,
                h,
              )
            }
          }
        }
      },
      true,
    )
  }
}
