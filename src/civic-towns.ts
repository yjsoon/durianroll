// Landmarks beyond the Civic District, drawn on their surveyed outlines.
// Plans are the map footprints in each model's frame, with the street front
// towards +z. Proportions follow SingaRide's measured landmark models.
import { ShapeUtils, Vector2 } from 'three'
import type { Batch } from './landmarks'
import type { Pt } from './geo'
import {
  PI,
  sides,
  run,
  facade,
  frontage,
  roof,
  prism,
  walls,
  deck,
  band,
  bays,
  edges,
  outside,
  porcelain,
  limestone,
  ivory,
  slate,
  tile,
  terracotta,
  brick,
  teal,
  jade,
  oxblood,
  vermilion,
  gold,
  type V,
} from './civic-kit'

const glass = 0x5d9fb4,
  granite = 0xcfc7b8,
  paving = 0xb9b1a3,
  lead = 0x8fa1a4,
  mosque = 0x4f8f6f,
  cream = 0xf1e3bd,
  shutter = 0x27402f,
  turf = 0x7fb35a,
  shadow = 0x5e4b42,
  sky = 0x8fb8c9

export const veeramakaliPlan: Pt[] = [[-12.51,-1.15],[-12.35,-20.7],[-6.71,-25.64],[6.33,-22.7],[6.18,-0.68],[6.11,17.52],[12.63,17.58],[12.65,25.35],[-10.5,25.66],[-12.53,23.16]] // prettier-ignore
export const gafoorPlan: Pt[] = [[19.73,14.97],[-19.79,15.14],[-19.73,-14.97],[19.79,-15.14]] // prettier-ignore
export const tekkaPlan: Pt[] = [[61.64,-23.46],[65.84,-36.31],[77.4,-42.15],[79.75,-37.86],[76.5,-34.9],[73.53,-37.93],[67.22,-30.39],[69.8,-28.06],[68.98,-20.76],[67.83,-17.03],[64.75,-17.91],[62.13,-9.13],[65.29,-8.19],[63.96,-3.18],[71.94,-1.15],[70.92,2.55],[67.93,1.71],[65.82,9.64],[70.3,12.28],[66.72,13.42],[68.75,19.84],[1.02,45.75],[-10.13,18.18],[-40.76,30.19],[-36.68,41.18],[-48.61,45.88],[-55.91,31.48],[-71.52,39.46],[-79.72,23.03],[-61.22,13.5],[-54.5,-8.55],[-59.07,-22.26],[-61.78,-21.42],[-62.27,-23.34],[-59.71,-24.14],[-61.63,-30.15],[-5.55,-45.75],[2.16,-41.9],[-6.7,-26.46],[-0.7,-22.46],[6.31,-4.41]] // prettier-ignore
export const tanTengNiahPlan: Pt[] = [[-3.11,-4.29],[-3.12,-7.29],[12.44,-7.25],[12.48,7.25],[-3.02,7.29],[-2.99,4.01],[-12.33,3.91],[-12.39,-4.31]] // prettier-ignore
export const cathayPlan: Pt[] = [[-43.16,-34.98],[-13.44,-47.49],[-0.71,-47.29],[19.46,-43.59],[18.9,-40.04],[24.41,-39.67],[25.78,-34.9],[37.57,-33.94],[42.02,-31.31],[43.09,-6.13],[41.32,-5.81],[41.03,-2.11],[27.6,15.61],[23.85,15.62],[12.6,35.51],[2.31,47.44],[-25.47,31.71],[-25.62,28.14],[-43.14,28.2]] // prettier-ignore
export const cricketPlan: Pt[] = [[-38.86,-17.49],[-13.42,-19.23],[-6.27,-11.4],[7.59,-11.44],[12.92,-18.5],[38.35,-19.08],[38.24,-14.22],[40.79,-14.24],[40.9,-5.33],[38.6,-6.04],[38.59,-1.6],[20.34,-0.9],[20.56,-5.59],[16.22,-0.76],[16.73,10.37],[9.87,9.82],[9.37,12.1],[4.11,12.47],[4.69,18.88],[-1.65,19.19],[-2.24,12.78],[-6.66,12.99],[-6.44,10.05],[-14.47,10.68],[-14.06,-0.3],[-19.4,-5.49],[-19.21,-0.71],[-36.91,0.13],[-37.65,-4.21],[-40.84,-4.28],[-40.5,-14.4],[-38.61,-14.36]] // prettier-ignore
export const recreationPlan: Pt[] = [[-46.21,9.52],[-37.85,9.48],[-37.74,-3.31],[-22.31,-3.29],[-22.26,-6.11],[-14.75,-6.05],[-14.74,-11.64],[-3.34,-11.63],[-3.42,-19.41],[4.85,-19.4],[5.16,-11.62],[16.43,-11.65],[16.42,-5.39],[23.26,-5.34],[23.17,-2.84],[39.18,-2.77],[39.12,12.57],[46.27,12.57],[46.22,19.42],[-46.22,19.36]] // prettier-ignore
export const fortCanningPlan: Pt[] = [[7.46,9.48],[7.49,13.36],[-10.16,13.34],[-10.13,9.67],[-47.3,9.77],[-47.27,-10.43],[-9.71,-10.45],[-9.72,-13.41],[7.83,-13.41],[7.9,-10.74],[47.4,-10.77],[47.27,9.41]] // prettier-ignore
export const fortGatePlan: Pt[] = [[2.95,-6.55],[3.01,6.45],[-3.08,6.48],[-3.13,-6.52]] // prettier-ignore
export const stJamesPlan: Pt[] = [[-5.06,-32.77],[-3.2,-34.51],[-1.56,-32.66],[-1.49,-34.56],[17.48,-34.61],[17.42,-32.71],[36.89,-32.71],[36.68,24.79],[17.2,24.79],[17.15,34.63],[-2.23,34.64],[-2.24,31.32],[-4.01,33.18],[-5.86,31.41],[-14.99,31.31],[-14.97,36.84],[-24.3,36.82],[-24.29,32.11],[-34.13,32.15],[-34.08,24.62],[-36.88,24.58],[-36.77,-24.9],[-33.56,-24.92],[-33.52,-32.24],[-22.37,-32.27],[-22.37,-36.89],[-15.24,-36.87],[-15.26,-30.95],[-3.32,-30.91]] // prettier-ignore
export const vivoPlan: Pt[] = [[-125.94,-75.54],[-46.8,-78.08],[-46.77,-93.39],[-17.93,-93.98],[-15.62,-102.91],[1.34,-118.53],[20.51,-123.26],[127.33,-130.34],[156.01,-123.63],[165.58,-116.79],[165.58,-102.58],[153.29,-94.51],[53.32,-88.49],[54,-76.46],[165.52,-80.77],[169.37,-7.59],[168.41,-0.22],[163.48,3.31],[161.95,72.9],[158.76,81.19],[173.38,83.8],[173.65,102.02],[170.63,99.52],[168.49,112.15],[155.87,129.72],[115.83,124.32],[111.46,94.75],[104.72,98.61],[107.18,117.11],[101.52,121.62],[104.71,124.63],[92.73,129.72],[60.07,127.87],[51.06,113.75],[36.17,124.84],[18.69,123.83],[10.02,117.02],[3.01,97.16],[-2.86,101.86],[-8.52,120.88],[-12.07,122.15],[-64.52,122.72],[-75.98,112.82],[-87.75,117.51],[-114.81,115.86],[-107.94,119.61],[-116.45,119.61],[-121.81,112.72],[-123.26,88.35],[-128.62,81.36],[-173.62,77.89],[-169.33,58.03],[-172.93,57.9],[-172.65,52.91],[-131.08,60.16],[-130.98,48.76],[-122.98,40.13],[-123.55,27.81]] // prettier-ignore
export const crockfordsPlan: Pt[] = [[-19.6,12.67],[-22.84,3.05],[-22.49,-6.12],[-18.7,-13.33],[-12.51,-19.87],[-5.14,-22.73],[4.32,-22.72],[11.33,-20.21],[18.69,-14.02],[22.82,-5.53],[22.77,4.13],[19.57,12.72],[12.74,19.31],[5.62,22.43],[-4.01,22.69],[-12.31,19.16]] // prettier-ignore
export const michaelPlan: Pt[] = [[-78.29,16.61],[-82.94,12.2],[-85.52,4.86],[-80.52,-3.93],[-70.62,-9.41],[-49.82,-11.79],[-27.54,-16.52],[-18.39,-15.28],[4.53,-18.98],[27.18,-18.4],[59.37,-13.87],[69.39,-11.05],[70.15,-13.41],[85.45,-9.88],[78.63,19.02],[63.3,15.63],[63.82,13.07],[48.25,9.47],[32.72,7.26],[-0.03,5.8],[-32.56,9.03],[-71.73,19]] // prettier-ignore
export const changiPlan: Pt[] = [[36.74,-25.59],[36.77,25.44],[9.29,25.57],[9.28,-5.97],[-36.69,-5.73],[-36.68,-15.32],[5.41,-15.53],[5.4,-25.54]] // prettier-ignore
export const beaulieuPlan: Pt[] = [[-4.23,-16.79],[11.67,-16.87],[11.65,-4.41],[19.6,-4.5],[19.6,9.58],[10.84,9.63],[10.88,16.87],[0.88,16.86],[0.92,10.02],[-7.36,9.97],[-7.29,14.34],[-19.52,14.38],[-19.52,-1.13],[-14.22,-1.19],[-14.17,-10.48],[-4.19,-10.58]] // prettier-ignore
export const mahaviraPlan: Pt[] = [[11.02,-10.07],[11.11,10.02],[-10.92,10.05],[-11.11,-10.02]] // prettier-ignore
export const pagodaPlan: Pt[] = [[-1.35,6.87],[-3.85,5.89],[-5.87,3.94],[-6.88,1.48],[-6.94,-1.28],[-5.89,-3.85],[-3.95,-5.73],[-1.34,-6.87],[1.35,-6.87],[3.85,-5.89],[5.87,-3.94],[6.88,-1.48],[6.87,1.35],[5.89,3.85],[3.87,5.8],[1.34,6.87]] // prettier-ignore
export const reflWestPlan: Pt[] = [[-30.96,-25.94],[-10.23,-26.82],[26.74,-17.87],[31.01,-12.67],[30.93,20.64],[13.27,26.77],[-17.23,21.84],[-18.36,21.12]] // prettier-ignore
const reflWestLow: Pt[] = [[12,-5.91],[12.21,-21.67],[26.74,-17.87],[28.9,-13.96],[31.01,-12.67],[30.93,20.64],[13.27,26.77],[13.19,12.14]] // prettier-ignore
const reflWestHigh: Pt[] = [[1.6,11.19],[-17.23,21.84],[-18.36,21.12],[-30.96,-25.94],[-10.23,-26.82],[-7.71,-23.83],[-4.54,-22.88]] // prettier-ignore
export const reflMidPlan: Pt[] = [[-30.95,8.26],[-19.32,-24.22],[13.86,-24.26],[27.71,-19.91],[30.87,-15.2],[29.66,13.17],[28.93,17.81],[12.59,23.85],[-10.78,24.24],[-29.98,12.76]] // prettier-ignore
const reflMidLow: Pt[] = [[12.5,-9.26],[13.86,-24.26],[27.71,-19.91],[28.74,-16.35],[30.87,-15.2],[28.93,17.81],[12.59,23.85]] // prettier-ignore
const reflMidHigh: Pt[] = [[-10.78,24.24],[-29.98,12.76],[-28.71,10.97],[-30.95,8.26],[-19.32,-24.22],[1.84,-24.11],[-2,-7.69]] // prettier-ignore
export const reflEastPlan: Pt[] = [[-34.58,19.22],[-9.4,-25.03],[34.23,-23.35],[34.54,23.79],[-12.28,25.08],[-34.44,20.67]] // prettier-ignore
const reflEastLow: Pt[] = [[16.81,-18.24],[34.23,-23.35],[34.54,23.79],[18.11,21.36],[16.97,17.08],[15.1,16.73],[15.97,-7.72]] // prettier-ignore
const reflEastHigh: Pt[] = [[-12.28,25.08],[-34.44,20.67],[-34.58,19.22],[-9.4,-25.03],[6.49,-9.78],[-5.09,14.82]] // prettier-ignore
export const barragePlan: Pt[] = [[-123.35,-9.61],[-62.77,-83.03],[-32.23,-82.57],[7.61,-79],[49.53,-73.55],[67.34,-70.16],[95.85,-61.32],[107.13,-51.43],[116.27,-36.33],[122.16,-14.47],[123.4,3.73],[122.3,21.84],[115.16,41.12],[104.23,58.05],[84.12,74.26],[65.21,82.26],[-97.4,83.06]] // prettier-ignore

// A block whose roof line follows `top`, for towers that lean to a point.
function leaning(b: Batch, plan: Pt[], top: (u: number, v: number) => number, color: number, lid: number) {
  const ring = outside(plan)
  ring.forEach(([u, v], i) => {
    const [s, t] = ring[(i + 1) % ring.length]
    b.quad([u, 0, v], [s, 0, t], [s, top(s, t), t], [u, top(u, v), v], color)
  })
  for (const [i, j, k] of ShapeUtils.triangulateShape(
    ring.map(([u, v]) => new Vector2(u, v)),
    [],
  )) {
    const [a, c, d] = [ring[i], ring[j], ring[k]]
    const p = ([u, v]: Pt): V => [u, top(u, v), v]
    if ((c[1] - a[1]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[1] - a[1]) > 0) b.tri(p(a), p(c), p(d), lid)
    else b.tri(p(a), p(d), p(c), lid)
  }
}

function ellipse(x: number, z: number, a: number, c: number, n = 16): Pt[] {
  return Array.from({ length: n }, (_, i): Pt => {
    const t = (-i * 2 * PI) / n
    return [x + a * Math.cos(t), z + c * Math.sin(t)]
  })
}

export function veeramakali(b: Batch, far = false) {
  // Striped temple walls with a parapet of shrines, under a gate tower of painted tiers.
  prism(b, veeramakaliPlan, 0, 5.6, ivory, slate)
  for (const y of [1, 2.2, 3.4]) band(b, veeramakaliPlan, y, 0.55, 0.05, vermilion)
  band(b, veeramakaliPlan, 5.4, 0.45, 0.3, slate)
  if (!far)
    edges(
      veeramakaliPlan,
      (f, width) =>
        run(Math.floor(width / 3.2), 0, width - 1.6, (u, i) =>
          f.slab(u, 5.85, 1, 1.1, 0.4, i % 2 ? teal : gold, -0.5),
        ),
      3,
      b,
    )
  roof(b, -3, 5.6, -11.5, 16, 2.6, 24, slate, 0, ivory)
  b.box(-3, 5.6, -19, 4.4, 3.4, 4.4, gold)
  roof(b, -3, 9, -19, 4.4, 2.2, 4.4, gold)
  b.box(1, 0, 21.4, 11.4, 7.2, 7.4, ivory)
  const front = facade(b, 1, 25.1)
  front.arch(0, 0, 2.6, 4.8, oxblood, 0.05)
  const tiers = [0xf2a0b6, 0x7fc3e0, 0xf6d26a, 0x9fd59a, 0xf08a5d]
  tiers.forEach((color, i) => {
    const y = 7.2 + i * 2.3,
      w = 10.6 - i * 1.55,
      d = 6.6 - i * 0.85
    b.box(1, y, 21.4, w, 2.3, d, color)
    b.box(1, y + 2.05, 21.4, w + 0.5, 0.3, d + 0.5, porcelain)
    if (!far)
      run(Math.floor(w / 1.4), 0, w - 1, (u, k) =>
        front.slab(u, y + 0.35, 0.55, 1.5, 0.3, tiers[(i + k + 2) % 5], -0.4 - i * 0.425),
      )
  })
  roof(b, 1, 18.7, 21.4, 3.8, 1.2, 1.6, gold, 0, gold)
  run(5, 1, 3.6, (u) => b.drum(u, 19.6, 21.4, 0.16, 1.4, gold, 6, 0.04))
}

export function gafoor(b: Batch, far = false) {
  // A white prayer hall with green arches, corner turrets and a sunburst over the gate.
  prism(b, gafoorPlan, 0, 5.5, porcelain, limestone)
  band(b, gafoorPlan, 5.3, 0.4, 0.35, mosque)
  edges(gafoorPlan, (f, width) => f.slab(0, 5.7, width, 1.2, 0.25, porcelain, -0.25), 1, b)
  if (!far)
    edges(
      gafoorPlan,
      (f, width) => run(Math.floor(width / 3.6), 0, width - 3, (u) => f.arch(u, 1.1, 2, 3.4, mosque, 0.06)),
      6,
      b,
    )
  b.box(0, 5.5, -2, 22, 2.2, 18, porcelain)
  b.box(0, 7.7, -2, 22.6, 0.3, 18.6, mosque)
  for (const s of sides)
    for (const t of sides) {
      const x = s * 18.6,
        z = t * 13.9
      b.drum(x, 0, z, 1, 9.6, porcelain, 8)
      for (const y of [5.5, 9.6]) b.drum(x, y, z, 1.25, 0.3, mosque, 8)
      b.orb(x, 10.9, z, 1, 1.2, 1, mosque, 8, 4)
      b.rod([x, 12, z], [x, 13, z], 0.06, gold, 4)
    }
  b.box(0, 0, 13.2, 8, 8, 3.8, porcelain)
  const gate = facade(b, 0, 15.14)
  gate.arch(0, 0, 3, 5.2, mosque, 0.05)
  gate.disc(0, 8, 3.1, gold, 0.05)
  gate.disc(0, 8, 2.4, mosque, 0.08)
  gate.disc(0, 8, 1.1, gold, 0.11)
  if (!far) run(9, 0, 5.2, (u) => gate.slab(u, 8, 0.18, 2.9 - Math.abs(u) * 0.35, 0.1, gold, 0.1))
}

export function tekka(b: Batch, far = false) {
  // An open market floor on piers under a long terracotta upper floor and a lilac entrance block.
  prism(b, tekkaPlan, 0, 4.2, shadow, shadow)
  prism(b, tekkaPlan, 4.2, 9.6, 0xc0643f, lead)
  band(b, tekkaPlan, 4, 0.5, 0.35, limestone)
  band(b, tekkaPlan, 9.4, 0.5, 0.3, limestone)
  if (!far) {
    bays(b, tekkaPlan, [5.6], 2.2, 2.2, 4.5, 0x3d3a44, 6)
    edges(
      tekkaPlan,
      (f, width) => run(Math.floor(width / 6), 0, width - 2, (u) => f.slab(u, 0, 0.7, 4, 0.3, limestone)),
      6,
      b,
    )
  }
  roof(b, 0, 9.6, 0, 70, 3, 44, slate)
  roof(b, -50, 9.6, 14, 30, 2.4, 20, slate)
  const front = frontage(b, tekkaPlan, [68.75, 19.84], [1.02, 45.75])
  front.slab(0, 4.2, 14, 7.5, 2.5, 0xb59ac9)
  front.panel(0, 6.2, 9, 3.2, 0x3d3a44, 0.06)
}

export function tanTengNiah(b: Batch, far = false) {
  // A two-storey villa with every shutter, pillar and eave board painted a different colour.
  const colors = [0xe8473f, 0x3aa56b, 0x2f7fc1, 0xf5a623, 0x9b59b6, 0xf06292]
  prism(b, tanTengNiahPlan, 0, 7, 0xf6d55c, limestone)
  band(b, tanTengNiahPlan, 3.4, 0.3, 0.3, 0x2f7fc1)
  band(b, tanTengNiahPlan, 6.7, 0.35, 0.4, 0xe8473f)
  edges(
    tanTengNiahPlan,
    (f, width, i) =>
      run(Math.floor(width / 2.4), 0, width - 1, (u, k) => {
        for (const [j, y] of [1, 4.2].entries()) f.panel(u, y, 1.1, 2, colors[(i + k + j * 3) % 6], 0.06)
        if (!far && u + 1.5 < width / 2) f.slab(u + 1.2, 0.2, 0.3, 6.4, 0.2, colors[(i + k + 1) % 6])
      }),
    3,
    b,
  )
  roof(b, 4.7, 7, 0, 17, 3, 16, tile)
  roof(b, -7.7, 7, -0.2, 10.4, 2.2, 9.4, tile)
  b.box(4.7, 0, 5.9, 6, 3.4, 2.4, colors[3])
  b.box(4.7, 3.4, 5.9, 6.4, 0.3, 2.8, colors[0])
}

export function cathay(b: Batch, far = false) {
  // A curved glass drum and the 1939 cinema front, with the flats rising behind.
  prism(b, cathayPlan, 0, 13, 0xdfe3e3, lead)
  band(b, cathayPlan, 12.8, 0.5, 0.4, porcelain)
  if (!far) bays(b, cathayPlan, [4, 8.5], 3, 2.6, 4.2, glass, 6)
  b.drum(10, 3, 8, 20, 19, sky, 24)
  b.drum(10, 22, 8, 20.6, 0.6, porcelain, 24)
  if (!far) for (let y = 6; y < 22; y += 3.2) b.drum(10, y, 8, 20.15, 0.18, porcelain, 24)
  b.box(-6, 0, 32, 14, 30, 6, 0xd9d4c8)
  b.box(-6, 28.8, 32, 15, 1.2, 7, porcelain)
  if (!far) run(5, -6, 11, (u) => b.box(u, 8, 35.1, 0.7, 20, 0.5, porcelain))
  b.box(0, 13, -28, 40, 44, 16, porcelain)
  b.box(0, 56.6, -28, 41, 0.6, 17, lead)
  if (!far) for (let y = 16; y < 56; y += 3.2) b.box(0, y, -28, 40.3, 0.9, 16.3, sky)
}

export function cricketClub(b: Batch, far = false) {
  // Cream verandahs with dark green shutters under red hipped roofs, facing the Padang.
  prism(b, cricketPlan, 0, 9.5, cream, limestone)
  band(b, cricketPlan, 4.6, 0.4, 0.35, porcelain)
  band(b, cricketPlan, 9.3, 0.5, 0.5, porcelain)
  if (!far) bays(b, cricketPlan, [1.2, 5.6], 1.3, 2.6, 3.2, shutter, 4)
  roof(b, -27, 9.5, -8.5, 26, 4, 18, tile)
  roof(b, 27, 9.5, -9.5, 26, 4, 18, tile)
  roof(b, 1.2, 9.5, 2, 28, 5.5, 22, tile)
  facade(b, 1.2, 18.9).pediment(0, 9.5, 8, 2.6, 0.2, cream, porcelain)
  if (!far) run(4, 1.2, 5.2, (u) => b.drum(u, 0, 18, 0.3, 9.3, porcelain, 6))
}

export function recreationClub(b: Batch, far = false) {
  // Grey wings either side of a tall glass hall on a base of brown stone.
  prism(b, recreationPlan, 0, 3, 0x8a6a57, 0x8a6a57)
  prism(b, recreationPlan, 3, 10.8, 0xc6c9c7, slate)
  band(b, recreationPlan, 10.6, 0.5, 0.4, porcelain)
  if (!far) bays(b, recreationPlan, [4.4, 7.4], 1.6, 1.8, 3.4, glass, 5)
  b.box(0, 3, 8, 18, 9, 22, sky)
  if (!far) run(6, 0, 17, (u) => b.box(u, 3, 19.1, 0.3, 9, 0.2, porcelain))
  roof(b, 0, 12, 8, 18.6, 2.4, 22.6, lead)
}

export function fortCanning(b: Batch, far = false) {
  // The white barracks of 1926: two floors of arches under a tiled roof with a central pediment.
  prism(b, fortCanningPlan, 0, 8.6, porcelain, limestone)
  band(b, fortCanningPlan, 4.2, 0.35, 0.3, limestone)
  if (!far)
    edges(
      fortCanningPlan,
      (f, width) =>
        run(Math.floor(width / 3.4), 0, width - 1.5, (u) => {
          f.arch(u, 0.4, 2, 3, 0x55606b, 0.06)
          f.arch(u, 4.8, 1.6, 2.8, 0x55606b, 0.06)
        }),
      6,
      b,
    )
  roof(b, -28.5, 8.6, -0.5, 38, 3, 20.2, tile)
  roof(b, 27.5, 8.6, -0.7, 39.5, 3, 20.2, tile)
  roof(b, -1.2, 8.6, 0, 17.6, 3.6, 26.8, tile)
  facade(b, -1.2, 13.4).pediment(0, 8.6, 17, 2.4, 0.1, porcelain, limestone)
}

export function fortGate(b: Batch, far = false) {
  // The old fort's thick gateway, with a dark arched passage and a crenellated top.
  prism(b, fortGatePlan, 0, 6.2, 0xe9e4d6, limestone)
  if (!far) for (let y = 0.8; y < 6; y += 1) band(b, fortGatePlan, y, 0.1, 0.05, 0xd6cfbe)
  facade(b, 0, 6.5).arch(0, 0, 2.6, 4, 0x3d3a36, 0.05)
  facade(b, 0, -6.55, PI).arch(0, 0, 2.6, 4, 0x3d3a36, 0.05)
  for (const s of sides) run(4, 0, 11.4, (v) => b.box(s * 2.55, 6.2, v, 0.9, 0.8, 1.6, granite))
}

export function stJames(b: Batch, far = false) {
  // Red brick halls with a white top floor and two tall white chimneys.
  walls(b, stJamesPlan, 0, 17.4, brick)
  walls(b, stJamesPlan, 17.4, 22, porcelain)
  deck(b, stJamesPlan, 22, lead)
  band(b, stJamesPlan, 17.2, 0.5, 0.4, porcelain)
  if (!far) {
    bays(b, stJamesPlan, [3, 8, 12.6], 1.8, 3.4, 4.6, 0x3e4a57, 6)
    bays(b, stJamesPlan, [18.4], 1.8, 2.4, 4.6, 0x3e4a57, 6)
  }
  b.box(-6, 22, 0, 32, 4, 28, porcelain)
  b.box(-6, 25.8, 0, 32.6, 0.4, 28.6, limestone)
  for (const x of [-29, 22]) {
    b.drum(x, 22, -8, 2.2, 13.6, porcelain, 12, 1.85)
    b.drum(x, 35.6, -8, 2.2, 0.8, porcelain, 12)
    b.drum(x, 36.38, -8, 1.5, 0.02, 0x4a4a4a, 12)
  }
}

export function vivoCity(b: Batch, far = false) {
  // A long mall under white sculpted waves, with a park and pool on its roof.
  walls(b, vivoPlan, 0, 14, 0xdcdad2)
  deck(b, vivoPlan, 14, turf)
  band(b, vivoPlan, 13.8, 0.8, 0.6, porcelain)
  if (!far) bays(b, vivoPlan, [0.8], 4, 2.8, 6, glass, 10)
  edges(
    vivoPlan,
    (f, width) => {
      const n = Math.max(2, Math.round(width / (far ? 12 : 6)))
      for (let k = 0; k < n; k++) {
        const u0 = (k / n - 0.5) * width,
          u1 = ((k + 1) / n - 0.5) * width
        const y = (u: number, lift: number) => lift + 2.2 * Math.sin(u / 11)
        b.quad(
          f.p(u0, y(u0, 8), 1.2),
          f.p(u1, y(u1, 8), 1.2),
          f.p(u1, y(u1, 15.5), 1.2),
          f.p(u0, y(u0, 15.5), 1.2),
          porcelain,
        )
      }
    },
    20,
    b,
  )
  b.box(40, 14, 40, 44, 0.4, 18, 0x4fb3d9)
  b.orb(-60, 16, 50, 30, 10, 20, porcelain, 12, 4)
  if (!far)
    for (const [x, z] of [
      [0, 0],
      [20, -40],
      [-30, -20],
      [80, -10],
      [100, 50],
    ])
      b.orb(x, 17, z, 4, 3, 4, jade, 6, 3)
}

// Each pair of glass towers curves up to a point, joined by gardens in the air.
function reflections(low: Pt[], high: Pt[], lowTop: number, highTop: number, gap: number) {
  return (b: Batch, far = false) => {
    for (const [ring, h] of [
      [low, lowTop],
      [high, highTop],
    ] as const) {
      const us = ring.map(([u]) => u),
        inner =
          Math.abs(Math.min(...us) - gap) < Math.abs(Math.max(...us) - gap)
            ? Math.min(...us)
            : Math.max(...us),
        span = Math.max(...us) - Math.min(...us)
      const top = (u: number) => h * (0.8 + 0.2 * (1 - Math.abs(u - inner) / span) ** 2)
      leaning(b, ring, top, sky, porcelain)
      for (let y = 12; y < h * 0.78; y += far ? 24 : 12) band(b, ring, y, 0.6, 0.2, porcelain)
    }
    for (const y of [lowTop * 0.35, lowTop * 0.62]) {
      b.box(gap, y, 0, 14, 3, 8, 0xe9ece6)
      if (!far) for (const s of sides) b.orb(gap + s * 3, y + 3.9, 0, 1.6, 1.2, 1.6, jade, 6, 3)
    }
  }
}

export const reflWest = reflections(reflWestLow, reflWestHigh, 85.5, 124.5, 6.8)
export const reflMid = reflections(reflMidLow, reflMidHigh, 85.5, 124.5, 7.2)
export const reflEast = reflections(reflEastLow, reflEastHigh, 88.5, 124.5, 10.8)

export function barrage(b: Batch, far = false) {
  // The pump house under a lawn that curls round an open court. The lawn
  // stays at the collision height so a durian rides over it. The court
  // sinks below, ringed by a white parapet. A pale path runs in from the
  // pointed west end and the glazing sits back behind round columns.
  const n = far ? 20 : 40,
    court = ellipse(16.5, -7.5, 33, 22, n),
    rim = ellipse(16.5, -7.5, 35.6, 24.6, n),
    glazing = barragePlan.map(([u, v]): Pt => [u * 0.982, v * 0.974]),
    at = (ring: Pt[], y: number): V[] => ring.map(([u, v]) => [u, y, v])
  walls(b, barragePlan, 0, 0.5, limestone)
  deck(b, barragePlan, 0.5, limestone, glazing)
  walls(b, glazing, 0.5, 3.6, teal)
  walls(b, barragePlan, 3.1, 3.6, porcelain)
  if (!far)
    edges(
      barragePlan,
      (f, width) => {
        const count = Math.floor(width / 14)
        run(count, 0, count * 14, (u) => {
          b.rod(f.p(u, 0, -0.25), f.p(u, 3.5, -0.25), 0.55, porcelain, 5)
        })
      },
      30,
      b,
    )
  deck(b, barragePlan, 3.6, turf, court)
  b.skin(at(rim, 3.6), at(court, 3.8), porcelain)
  b.skin(at(court, 3.8), at(court, 1.1), limestone)
  // The court: a paved ring, the reflecting pool and a round stage.
  b.cap(at(court, 1.1), paving)
  b.cap(at(ellipse(16.5, -7.5, 22, 10.5, n), 1.25), 0x1f4e63)
  b.drum(37.5, 1.1, -7.5, 5.5, 0.35, 0x5a636c, 12)
  const jets = ellipse(16.5, -7.5, 17, 7, far ? 6 : 12)
  jets.forEach(([u, v], i) => b.rod([u, 1.25, v], [u, 3.92 - (i % 3) * 0.3, v], 0.16, porcelain, 3))
  if (!far)
    for (const [u, v] of [
      [-6, -21],
      [39, -19],
      [42, 5],
    ])
      b.orb(u, 2.2, v, 3.4, 1.5, 3.4, 0x3f8f4a, 7, 2)
  // A pale path runs in from the west point and curls once round to the
  // court, the way the lawn climbs around the real roof. Three rows of
  // solar panels lie almost flat: the roof may not rise above its
  // collision height.
  b.quad([-100, 3.63, -9.2], [-32.5, 3.63, -9.2], [-32.5, 3.63, -5.8], [-100, 3.63, -5.8], paving)
  if (!far) {
    const curl = (i: number, wide: number): V => {
      const t = PI - (i / 24) * PI * 2,
        r = wide - i / 2
      return [16.5 + Math.cos(t) * (49 + r), 3.63, -7.5 + Math.sin(t) * (38 + r)]
    }
    for (let i = 0; i < 24; i++) b.quad(curl(i, 1.7), curl(i + 1, 1.7), curl(i + 1, -1.7), curl(i, -1.7), paving)
  }
  for (const v of [-24, -4, 16]) {
    const apron = (u0: number, u1: number, y0: number, y1: number, color: number) =>
      b.quad([u0, y0, v + 4.6], [u1, y0, v + 4.6], [u1, y1, v - 4.6], [u0, y1, v - 4.6], color)
    apron(70, 106, 3.62, 3.62, granite)
    apron(72, 104, 3.68, 3.9, 0x243b5e)
  }
}

export function crockfords(b: Batch, far = false) {
  // A round tower in pale stone and glass, banded at every other floor.
  prism(b, crockfordsPlan, 0, 44, 0xe9e2d2, slate)
  if (!far) for (let y = 4; y < 43; y += 6.4) band(b, crockfordsPlan, y, 1.6, 0.05, glass)
  band(b, crockfordsPlan, 43.6, 0.6, 0.5, porcelain)
  b.drum(0, 44, 0, 12, 3, 0xe9e2d2, 12)
  b.drum(0, 46.6, 0, 12.6, 0.4, porcelain, 12)
}

export function hotelMichael(b: Batch, far = false) {
  // A long curved block in cream and terracotta, stepping up to a teal roof.
  prism(b, michaelPlan, 0, 72, 0xf3dcb4, slate)
  for (let y = 6; y < 72; y += 12) band(b, michaelPlan, y, 1.2, 0.1, terracotta)
  if (!far) bays(b, michaelPlan, [8, 14, 20, 26, 32, 38, 44, 50, 56, 62], 2, 2.4, 5, glass, 10)
  b.box(0, 72, -5, 60, 6, 12, 0xf3dcb4)
  roof(b, 0, 78, -5, 62, 2.6, 13, teal)
}

export function globe(b: Batch, far = false) {
  // The turning globe at the studio gates, on a ring of water.
  b.drum(0, 0, 0, 5.8, 0.6, granite, 16)
  b.drum(0, 0.6, 0, 5.2, 0.2, 0x4fb3d9, 16)
  b.drum(0, 0.6, 0, 1.4, 1.6, granite, 8)
  b.orb(0, 6.3, 0, 4.7, 4.7, 4.7, 0x1f4f86, far ? 12 : 18, far ? 6 : 10)
  if (!far) {
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 6,
        ring: V[] = Array.from({ length: 17 }, (_, k) => {
          const t = (k * PI) / 8
          return [
            4.78 * Math.cos(t) * Math.cos(a),
            6.3 + 4.78 * Math.sin(t),
            4.78 * Math.cos(t) * Math.sin(a),
          ]
        })
      for (let k = 0; k < 16; k++) b.rod(ring[k], ring[k + 1], 0.05, 0xb9c7d6, 3)
    }
    for (const [x, y, z, w, h, d] of [
      [2.6, 7.5, 3.2, 1.6, 1.4, 1.2],
      [-3.4, 5.4, 2.6, 1.4, 1.8, 1.2],
      [1.2, 4.2, -4.2, 1.8, 1.2, 1],
      [-2.8, 8.3, -3, 1.4, 1, 1.2],
    ])
      b.orb(x, y, z, w, h, d, 0x6fbf73, 6, 3)
  }
  b.rod([0, 0.6, 0], [0, 11, 0], 0.08, 0xb9c7d6, 4)
}

export function changiHospital(b: Batch, far = false) {
  // White wards with deep verandahs and red hipped roofs on the hill above Changi.
  prism(b, changiPlan, 0, 11, porcelain, limestone)
  for (const y of [3.6, 7.3]) band(b, changiPlan, y, 0.35, 0.3, limestone)
  if (!far)
    edges(
      changiPlan,
      (f, width) =>
        run(Math.floor(width / 3.2), 0, width - 1.5, (u) => {
          for (const y of [0.6, 4.2, 7.9]) f.panel(u, y, 1.6, 2.4, 0x4b5560, 0.06)
        }),
      4,
      b,
    )
  roof(b, 23, 11, 0, 28.5, 3, 52, tile)
  roof(b, -13.7, 11, -10.6, 46.4, 2.6, 10.4, tile)
}

export function beaulieu(b: Batch, far = false) {
  // A white seaside house with a columned porch under a flat canopy and red-tiled wings.
  prism(b, beaulieuPlan, 0, 7.6, porcelain, limestone)
  band(b, beaulieuPlan, 3.6, 0.35, 0.35, 0x3a3a3a)
  band(b, beaulieuPlan, 7.3, 0.4, 0.45, 0x3a3a3a)
  if (!far) bays(b, beaulieuPlan, [1, 4.5], 1.2, 2.2, 2.6, 0x3f5761, 3)
  b.box(5.9, 3.6, 13.3, 10, 0.4, 7, porcelain)
  run(4, 5.9, 8, (u) => b.drum(u, 0, 15.8, 0.3, 3.6, porcelain, 6))
  facade(b, 5.9, 16.87).panel(0, 4.4, 5, 1, 0x3a3a3a, 0.06)
  roof(b, 3.8, 7.6, -0.4, 24, 2.4, 18, tile)
  roof(b, -13.4, 7.6, 6.6, 12.2, 2, 15.5, tile)
  b.box(5.9, 7.6, 12.5, 6, 2, 4, porcelain)
  roof(b, 5.9, 9.6, 12.5, 6.4, 1.4, 4.4, slate)
}

export function mahavira(b: Batch, far = false) {
  // The main hall: red columns before its walls under two tiers of golden glazed eaves.
  deck(b, mahaviraPlan, 0.02, granite)
  b.box(0, 0, -1.2, 21, 6, 17.2, 0xb9362b)
  b.box(0, 0, 9.1, 21.4, 0.4, 1.6, granite)
  run(6, 0, 18, (u) => b.drum(u, 0.4, 9.2, 0.4, 5.6, 0xc8472f, 6))
  const front = facade(b, 0, 7.4)
  run(5, 0, 16, (u) => front.panel(u, 0.2, 2, 4.6, 0x8a2e20, 0.06))
  if (!far) front.panel(0, 5.2, 4, 0.7, gold, 0.08)
  roof(b, 0, 6, 0, 26, 2.6, 24, 0xd9a23b)
  b.box(0, 7.4, 0, 14, 3, 12, 0xb9362b)
  roof(b, 0, 10.4, 0, 19, 4.4, 17, 0xd9a23b)
  for (const s of sides) b.orb(s * 2.9, 14.9, 0, 0.5, 0.5, 0.3, gold, 6, 3)
}

export function pagoda(b: Batch, far = false) {
  // The seven-storey Dragon Light Pagoda, each floor under a flared grey eave.
  b.drum(0, 0, 0, 6.4, 1.2, granite, 8, 6.4, PI / 8)
  for (let i = 0; i < 7; i++) {
    const y = 1.2 + i * 2.2,
      r = 5.2 - i * 0.45
    b.drum(0, y, 0, r * 0.78, 1.7, i % 2 ? 0xf0e4cf : 0xc8472f, 8, r * 0.78, PI / 8)
    b.drum(0, y + 1.6, 0, r, 0.6, slate, 8, r * 0.62, PI / 8)
    if (!far)
      for (let k = 0; k < 8; k++) {
        const a = (k * PI) / 4 + PI / 8
        b.rod(
          [Math.cos(a) * r * 0.62, y + 2.2, Math.sin(a) * r * 0.62],
          [Math.cos(a) * r * 1.05, y + 2.45, Math.sin(a) * r * 1.05],
          0.08,
          slate,
          3,
        )
      }
  }
  b.drum(0, 16.6, 0, 0.5, 1.4, gold, 6, 0.05)
}
