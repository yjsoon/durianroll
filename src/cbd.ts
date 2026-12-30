/** Building IDs refer to the map snapshot. Metres east and south of 103.856 E, 1.285 N. See
 * /map/CBD.txt for site references and where a single ID covers a complex. */
import * as T from 'three'
import { decode, type Passage, type PassageRow } from './passages'
import entrances from './cbd-arcades.json'
import type { Sky } from './game'
import { plans, pairs, type PlanPoint } from './cbd-plans'
import { makeTower } from './cbd-shapes'
import { features } from './cbd-stories'
export { cbdWings } from './cbd-plans'
export { cbdStory } from './cbd-stories'

export type CbdTower = {
  index: number
  x: number
  z: number
  height: number
  name: string
  short: string
  accent: string
  roof: number
  angle: number
  podiumHeight: number
  arcade?: Passage
}
// prettier-ignore
const sites: [number, number, number, number, string, string, string, number][] = [
  [71393, -762, 671, 64.5, 'Afro Asia Building', 'Afro Asia', '#2e5553', 0x55918a],
  [71397, -718, 599, 87.6, 'Robinson Point', 'Robinson Point', '#246a67', 0xb3d1c4],
  [71403, -740, 634, 83.5, 'Robinson Centre', 'Robinson Centre', '#45638c', 0xaab9c5],
  [71404, -816, 840, 201, 'OUE Downtown', 'OUE Downtown', '#704230', 0xddbb99],
  [71484, -738, 839, 237, 'V on Shenton & UIC Building', 'V on Shenton', '#356573', 0xdbe8d7],
  [71488, -657, 710, 108, 'Shenton House', 'Shenton House', '#905229', 0xd3a679],
  [71394, -688, 633, 187, 'SGX Centre', 'SGX Centre', '#245491', 0x8eb0c0],
  [68359, -1298, 1008, 193, 'Oasia Hotel Downtown', 'Oasia', '#ba3c26', 0xcd4425],
  [68360, -1172, 883, 290, 'Guoco Tower', 'Guoco Tower', '#235891', 0x82b3ce],
  [70764, -537, -47, 162, 'UOB Plaza Two', 'UOB Plaza 2', '#225c84', 0xe2ddcb],
  [70766, -755, -2, 197.7, 'OCBC Centre', 'OCBC Centre', '#c02839', 0xeedcc8],
  [71018, -644, -53, 280, 'UOB Plaza One', 'UOB Plaza 1', '#244983', 0xf3e9ce],
  [71088, -569, 70, 280, 'One Raffles Place Tower 1', 'One Raffles', '#595481', 0xe6ded8],
  [71092, -580, 203, 280, 'Republic Plaza', 'Republic Plaza', '#98462c', 0xcb9278],
  [71373, -662, 345, 242, 'CapitaGreen', 'CapitaGreen', '#22754e', 0xe6624f],
  [71375, -589, 31, 209, 'One Raffles Place Tower 2', 'One Raffles 2', '#274378', 0x445e86],
  [71383, -664, 86, 280, 'CapitaSpring', 'CapitaSpring', '#24724b', 0x77af4f],
  [71396, -931, 812, 254, 'Capital Tower', 'Capital Tower', '#745137', 0xc89e82],
  [71480, -590, 606, 214, 'One Shenton Tower 1', 'One Shenton 1', '#91601e', 0xe8b14b],
  [71481, -614, 643, 178, 'One Shenton Tower 2', 'One Shenton 2', '#805029', 0xd79640],
  [71482, -517, 663, 229, 'Asia Square Tower 1', 'Asia Square 1', '#204a76', 0x5282a8],
  [71483, -578, 761, 221.5, 'Asia Square Tower 2', 'Asia Square 2', '#186565', 0x51878c],
  [71489, -960, 679, 235, 'Frasers Tower', 'Frasers Tower', '#1c668a', 0x88cde3],
  [71501, -973, 1014, 155, 'The Skywaters construction site', '8 Shenton Way', '#985012', 0xe4ab48],
  [74438, -387, -98, 175.3, 'Maybank Tower', 'Maybank', '#915d09', 0xffc126],
  [74439, -417, -77, 168, 'Bank of China Building', 'Bank of China', '#9d2c3a', 0xf1e8d8],
  [74440, -410, 9, 148, 'MYP Centre', 'MYP Centre', '#196556', 0x61a486],
  [74441, -462, -53, 174, 'Six Battery Road', '6 Battery Rd', '#70453f', 0x956861],
  [74451, -443, 32, 213, 'Singapore Land Tower', 'SingLand', '#245a75', 0xb4d2da],
  [74463, -431, 387, 245, 'One Raffles Quay North Tower', 'Raffles Quay N', '#126e6c', 0x569ea3],
  [74464, -443, 195, 245, 'Ocean Financial Centre', 'Ocean Financial', '#26647e', 0x91c0d2],
  [74465, -481, 454, 139.9, 'One Raffles Quay South Tower', 'Raffles Quay S', '#2d7062', 0x5b9e96],
  [74466, -370, 300, 163, 'NTUC Centre', 'NTUC Centre', '#b43437', 0x41748a],
  [74476, -340, 469, 215, 'The Sail @ Marina Bay · Central Park Tower', 'The Sail 2', '#357585', 0x9ac5d5],
  [74477, -345, 413, 245, 'The Sail @ Marina Bay · Marina Bay Tower', 'The Sail', '#236386', 0x7dc6d2],
  [74481, -381, 91, 179, '16 Collyer Quay', '16 Collyer', '#315381', 0x91acca],
  [74486, -354, 227, 100, 'OUE Bayfront', 'OUE Bayfront', '#3e4379', 0x5a6792],
  [74492, -199, 533, 192, 'Marina Bay Financial Centre Tower 1', 'MBFC 1', '#15714c', 0x729dbe],
  [74493, -171, 669, 239, 'Marina Bay Financial Centre Tower 3', 'MBFC 3', '#bd292d', 0x4675b3],
  [74494, -242, 599, 245, 'Marina Bay Financial Centre Tower 2', 'MBFC 2', '#1d5798', 0x466ca0],
  [74495, -91, 591, 227, 'Marina Bay Residences', 'Bay Residences', '#385f9a', 0x92bad2],
  [74500, -415, 521, 227, 'Marina Bay Suites', 'Bay Suites', '#4e437e', 0x8587b6],
  [74501, -368, 834, 225, 'Marina One Offices', 'Marina One', '#156658', 0x77ad76],
  [74514, -497, 574, 245, 'IOI Central Boulevard Towers', 'IOI Central', '#305880', 0x78bcb4],
  [68415, -1528, 1164, 207, 'Keppel South Central', 'Keppel South', '#197694', 0x74c2bc],
  [68416, -1363, 1307, 215, 'Newport Tower', 'Newport Tower', '#ad6e42', 0x7ab2ca],
]
export const cbd = new Map<number, CbdTower>(
  sites.map(([index, x, z, height, name, short, accent, roof]) => [
    index,
    {
      index,
      x,
      z,
      height,
      name,
      short,
      accent,
      roof,
      angle: features[index][0],
      podiumHeight: plans[index][0],
    },
  ]),
)
// Permanent through the streaming boundary, like each tower's podium.
for (const row of entrances as PassageRow[]) {
  const site = cbd.get(row[0])!
  site.arcade = decode(row, [site.x, site.z])
}
// Merge individual building parts into their parent sites, including the
// SGX, OUE Downtown and UIC tower pairs on their shared podiums.
export const cbdSkip = new Set([71374, 71387, 71019, 74496, 71401, 71402, 71479, 71487, 71477, 71478, 71486])

// These small rings remain available when a larger chunk has streamed out.
// A multi-part site can have a narrower tower on a much lower podium.
const towers = new Map<number, PlanPoint[]>()
const bases = new Map<number, PlanPoint[]>()
for (const index of cbd.keys()) {
  const [, upper, base] = plans[index]
  const tower = pairs(upper)
  towers.set(index, tower)
  bases.set(index, base ? pairs(base) : tower)
}
export const cbdTower = (index: number) => towers.get(index)
export const cbdBase = (index: number) => bases.get(index)

export function setCbdHeights(sky: Sky[]) {
  for (const t of cbd.values()) {
    const site = sky[t.index]
    if (site && site[0] === t.x && site[1] === t.z) site[4] = t.height
  }
}

const cache = new Map<number, T.Mesh>()
/** Reuses shared buffers and a single material. Local origin at the base
 * of the mapped site. The model already includes the map bearing. */
export function cbdModel(index: number, far = false): T.Mesh {
  const key = far ? -index : index
  let mesh = cache.get(key)
  if (!mesh) {
    const tower = cbd.get(index)!
    mesh = makeTower(tower, far)
    mesh.name = tower.name
    mesh.castShadow = !far
    mesh.receiveShadow = !far
    cache.set(key, mesh)
  }
  return mesh.clone()
}

export function cbdSticker(index: number): T.Mesh {
  const result = cbdModel(index, true)
  result.scale.setScalar(1 / cbd.get(index)!.height)
  return result
}
