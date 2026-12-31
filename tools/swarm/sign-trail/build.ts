import { writeFileSync } from 'node:fs'
import { distance, heading, walks } from './network'
import type { Pt } from '../../../src/geo'

const victoria = 'Victoria Street',
  rochor = 'Rochor Road',
  tiong = 'Tiong Bahru Road',
  membina = 'Jalan Membina'
const maxwell = 'Maxwell Road',
  cecil = 'Cecil Street',
  wallich = 'Wallich Street'
// Segment ending at vertex, fraction along it, right offset in metres,
// top blade. Place on the verge, not on the centre line of a crossing.
type Site = [number, number, number, string, ('fork' | 'return' | 'shade' | 'finish')?]
const sites: { link: Site[]; crossing: Site[] }[] = [
  {
    link: [
      [1, 0.45, -4, 'Bugis+'],
      [2, 0.82, -5, victoria],
      [4, 0.46, 3.4, 'Bugis Street'],
      [6, 0.83, -3.1, victoria, 'fork'],
      [8, 0.18, 3.2, victoria, 'shade'],
      [8, 0.73, 3.4, rochor],
      [10, 0.47, -3.3, rochor, 'return'],
      [12, 0.43, 3.5, victoria],
      [13, 0.86, 3.6, 'Bugis MRT', 'finish'],
    ],
    crossing: [
      [10, 0.66, 3.4, 'Bugis Junction'],
      [12, 0.09, 3.3, victoria],
      [12, 0.92, 3.4, rochor],
      [14, 0.18, -3.6, rochor],
      [14, 0.91, -3.6, rochor],
    ],
  },
  {
    link: [
      [1, 0.76, 2.2, tiong, 'fork'],
      [2, 0.78, 2.5, tiong],
      [4, 0.96, -2.8, membina],
      [5, 0.56, -2.8, tiong, 'shade'],
      [6, 0.78, 2.8, tiong],
      [9, 0.07, -2.5, 'Tiong Bahru MRT', 'finish'],
    ],
    crossing: [
      [3, 0.66, -2.7, membina],
      [6, 0.41, 2.7, membina],
      [7, 0.86, 2.4, membina],
    ],
  },
  {
    link: [
      [1, 0.76, 2.7, maxwell, 'fork'],
      [2, 0.97, -2.8, wallich],
      [4, 0.51, -2.8, wallich, 'shade'],
      [5, 0.35, 2.8, maxwell],
      [6, 0.07, -2.5, 'Tanjong Pagar MRT', 'finish'],
    ],
    crossing: [
      [3, 0.85, -2.8, cecil],
      [4, 0.91, -2.8, maxwell],
      [5, 0.97, -3.2, 'Anson Road'],
      [8, 0.85, -3, cecil],
    ],
  },
]
const length = (p: Pt[]) => p.reduce((m, v, i) => m + (i ? distance(v, p[i - 1]) : 0), 0)
const round = (v: number) => +v.toFixed(4)
const boards = walks.flatMap((w, i) => {
  const station = ['Bugis', 'Tiong Bahru', 'Tg Pagar'][i],
    home = ['Bugis+', 'Plaza', 'Maxwell Rd'][i]
  const exit = i === 2 ? 'B' : 'A'
  return (['link', 'crossing'] as const).flatMap((via) => {
    const p = [...w.start, ...w[via], ...w.end]
    return sites[i][via].map(([j, t, side, name, role]) => {
      const a = p[j - 1],
        b = p[j],
        yaw = heading(a, b)
      const centre: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      const x = centre[0] + side * Math.cos(yaw),
        z = centre[1] + side * Math.sin(yaw)
      // Each face has its own approach. Look along the outgoing arm at
      // turns; don't reflect a front arrow or aim through the block.
      function face(back: boolean) {
        const approach = yaw + (back ? Math.PI : 0)
        const next = back ? p.slice(0, j).reverse() : p.slice(j)
        const split = back ? role === 'return' || (i !== 0 && role === 'finish') : role === 'fork'
        const title = back ? home : `${station} MRT ${exit}`
        function direction(arm: Pt[]) {
          const from = arm[0],
            to = arm.find((q) => distance(from, q) > (split ? 4 : 6)) ?? arm.at(-1)!
          const angle =
            arm.length < 2 || (!split && distance(centre, from) > 30) ? 0 : heading(from, to) - approach
          return Math.round((Math.atan2(Math.sin(angle), Math.cos(angle)) * 4) / Math.PI)
        }
        const metres = (arm: Pt[]) => Math.max(5, 5 * Math.round(length([centre, ...arm]) / 5))
        if (split) {
          const other = back
            ? [w.end[0], ...w.crossing.slice().reverse(), ...w.start.slice().reverse()]
            : [w.start.at(-1)!, ...w.crossing, ...w.end]
          return { title, arrows: [direction(next), direction(other)], metres: [metres(next), metres(other)] }
        }
        return { title, arrows: [direction(next)], metres: [metres(next)] }
      }
      return {
        x: round(x),
        z: round(z),
        yaw: round(-yaw),
        name,
        brown: name.startsWith('Bugis') || role === 'finish',
        shade: role === 'shade' ? Math.sign(side) : 0,
        front: face(false),
        back: face(true),
      }
    })
  })
})
writeFileSync(
  'src/swarm/sign-trail/boards.json',
  '[\n' + boards.map((b) => JSON.stringify(b)).join(',\n') + '\n]\n',
)
