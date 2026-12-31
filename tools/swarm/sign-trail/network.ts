import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import type { Pt } from '../../../src/geo'
import type { SurveyData } from '../../../src/survey'
import rail from '../../../src/mrt.json'

const streets = (key: string): SurveyData =>
  JSON.parse(gunzipSync(readFileSync(`public/map/streets/${key}.bin`)).toString())
const bugis = streets('-1_-1'),
  tiong = streets('-2_-1'),
  cbd = streets('-1_0')
function point(p: number[], i = 0): Pt {
  return [p[2 * i], p[2 * i + 1]]
}
// In the game the stairs open at local +X, five metres from the centre.
function landing(code: string, exit: string): Pt {
  const [, , x, z, yaw] = rail.gates.find(([k, e]) => k === code && e === exit)!
  return [
    Number(x) / 10 + 7 * Math.cos(Number(yaw) / 10000),
    Number(z) / 10 - 7 * Math.sin(Number(yaw) / 10000),
  ]
}
export const distance = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1])
export const heading = (a: Pt, b: Pt) => Math.atan2(b[0] - a[0], a[1] - b[1])
export type Walk = { start: Pt[]; link: Pt[]; crossing: Pt[]; end: Pt[] }
// Connect broken kerb lines through the open forecourts. Keep the two halves
// of a divided crossing together, including the gap through the median.
export const walks: Walk[] = [
  {
    start: [
      [-169, -1562.75],
      [-153, -1591],
      [-130, -1619],
      [-124, -1631],
      [-107.5, -1653.6],
      [-98, -1668],
      [-87, -1677],
    ],
    link: [
      [-77, -1689],
      [-45, -1726],
    ],
    crossing: [
      point(bugis.cross[211]),
      point(bugis.cross[211], 1),
      point(bugis.cross[217]),
      point(bugis.cross[217], 1),
      [-61, -1651],
      [-12, -1704],
      point(bugis.cross[219], 1),
      [-33, -1728],
    ],
    end: [
      point(bugis.cross[218], 1),
      [-27, -1747],
      [-23, -1752.5],
      [-2, -1776],
      [1, -1790],
      landing('EW12', 'A'),
    ],
  },
  {
    start: [point(tiong.foot[976], 1), [-3193.2, -115]],
    link: [
      point(tiong.foot[997], 2),
      point(tiong.cross[44]),
      point(tiong.foot[994], 4),
      [-3235, -97],
      [-3236, -85],
      [-3231, -77],
    ],
    crossing: [
      [-3193.2, -111],
      point(tiong.cross[45], 1),
      point(tiong.cross[43], 1),
      point(tiong.cross[43]),
      [-3216, -91],
      [-3215, -77],
      [-3219, -74],
    ],
    end: [[-3223, -76], landing('EW17', 'A')],
  },
  {
    start: [point(cbd.foot[554]), point(cbd.foot[1047], 1)],
    link: [point(cbd.cross[199], 1), point(cbd.foot[491]), [-1043, 893]],
    crossing: [
      point(cbd.cross[178]),
      point(cbd.foot[1011]),
      point(cbd.cross[198]),
      point(cbd.cross[198], 1),
      point(cbd.foot[1083]),
      point(cbd.cross[181]),
      [-1015, 914],
    ],
    end: [[-1040, 918], landing('EW15', 'B')],
  },
]
