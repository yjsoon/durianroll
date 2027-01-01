// Civic District and Chinatown landmarks drawn on their surveyed outlines.
// Plans are the map footprints in each model's frame, with the street front
// towards +z. Proportions follow SingaRide's measured landmark models.
import type { Batch } from './landmarks'
import type { Pt } from './geo'
import {
  PI,
  sides,
  run,
  facade,
  frontage,
  roof,
  dome,
  prism,
  band,
  bays,
  edges,
  porcelain,
  limestone,
  ivory,
  marble,
  slate,
  tile,
  terracotta,
  sea,
  teal,
  jade,
  oxblood,
  vermilion,
  ink,
  gold,
} from './civic-kit'

const shutter = 0x2f5e4c,
  iron = 0x8f9a9a,
  glass = 0x5d9fb4,
  granite = 0xcfc7b8,
  paving = 0xb9b1a3,
  lead = 0x8fa1a4,
  blush = 0xf3c6bd,
  mosque = 0x4f8f6f

export const rafflesPlan: Pt[] = [[-12.46,58.31],[-16.15,62.31],[-22.19,56.87],[-16.73,51.05],[-17.31,-2.42],[-14.6,-2.35],[-15.13,-54.15],[-5.12,-54.24],[-5.26,-62.39],[3.36,-62.37],[3.4,-54.03],[14.41,-54.07],[14.98,-3.98],[16.78,-4.01],[17.23,51.38],[22.27,56.41],[16.64,62.34],[12.58,58.21]] // prettier-ignore
// The iron porch stands on the drive in front of the gable.
export const rafflesSite: Pt[] = [...rafflesPlan, [6.3, 58.23], [6.3, 63.7], [-6.3, 63.7], [-6.3, 58.29]]
export const chijmesPlan: Pt[] = [[5.18,19.01],[5.14,23.89],[-4.71,23.87],[-4.72,19.26],[-8.66,19.18],[-8.62,-11.31],[-7.02,-12.16],[-4.71,-11.44],[-5.58,-14.12],[-5.43,-20.78],[-3.51,-22.94],[-1.17,-23.95],[2.14,-23.19],[3.6,-21.77],[4.62,-20.29],[5.3,-11.53],[7.1,-11.92],[8.47,-10.8],[8.68,19.16]] // prettier-ignore
export const museumPlan: Pt[] = [[80.99,20.76],[58.3,15.7],[57.03,22.77],[45.6,20.91],[46.81,13.76],[3.29,6.68],[1.55,17.33],[8.14,18.36],[7.23,23.26],[32.71,25.89],[30.18,40.81],[5.19,35.24],[4.44,39.86],[0.87,39.26],[-0.3,45.84],[-14.81,43.48],[-13.71,36.96],[-17.43,36.35],[-16.69,31.86],[-42.23,29.16],[-39.77,14.3],[-14.35,19.77],[-13.59,14.86],[-7.28,15.87],[-5.48,5.43],[-25.53,2.18],[-25.78,3.73],[-37.77,1.82],[-37.52,0.28],[-83.52,-5.84],[-81.1,-20.13],[-34.7,-12.63],[-33.26,-21.04],[-39.8,-24.9],[-43.02,-34.55],[-38.91,-42.63],[-34.4,-45.36],[-24.25,-44.51],[-19.09,-39.19],[15.72,-33.28],[16.56,-38.11],[50.59,-32.19],[53.09,-45.62],[68.22,-43],[65.72,-29.57],[75.67,-27.88],[72.27,-8.63],[39.42,-14.26],[37.23,-1.22],[83.49,6.26]] // prettier-ignore
export const thianPlan: Pt[] = [[29.07,-8.5],[36.63,-8.4],[36.65,23.91],[-35.31,23.83],[-36.61,1.1],[-13.81,-0.92],[-13.82,-23.79],[29.01,-23.49]] // prettier-ignore
export const empressPlan: Pt[] = [[64.86,25.74],[48.34,28.85],[43.58,2.45],[21.34,6.67],[24.76,25.74],[10.43,28.34],[11.77,35.68],[5.77,36.79],[2.05,16.03],[-22.87,20.71],[-21.46,28.26],[-38.97,31.52],[-40.45,23.62],[-56.69,26.59],[-57.58,21.79],[-64.93,23.12],[-68.12,5.26],[-60.78,3.92],[-61.67,-1.16],[-45.86,-4.13],[-51.06,-33.21],[-33.13,-36.62],[-31.27,-25.96],[-7.2,-30.49],[-2.52,-5.28],[-26.66,-0.69],[-25.7,4.47],[5.01,-1.25],[1.6,-19.74],[16.14,-22.42],[18.3,-10.34],[33.26,-13.16],[29.39,-35.05],[38.85,-36.83],[41.75,-20.94],[55.24,-23.39],[57.39,-11.18],[66.36,-12.88],[68.22,-2.5],[60.1,-0.95]] // prettier-ignore
export const armenianPlan: Pt[] = [[2.83,-15.57],[2.92,-9.98],[6.91,-9.91],[6.97,-0.7],[11.84,-0.64],[11.86,5.67],[6.89,5.66],[6.9,8.92],[3.28,8.89],[3.37,14.71],[-3.79,14.6],[-3.75,8.83],[-7.59,8.8],[-7.56,5.18],[-12.08,5.16],[-12.01,-1.19],[-7.58,-1.13],[-7.59,-10.03],[-2.4,-10.02],[-2.45,-15.53]] // prettier-ignore
export const shepherdPlan: Pt[] = [[9.55,20.98],[9.59,30.84],[-9.47,30.8],[-9.43,20.88],[-18.55,20.74],[-18.61,4.88],[-9.47,4.88],[-9.47,-3.76],[-13.97,-3.75],[-13.99,-11.75],[-9.43,-11.68],[-9.45,-30.82],[9.53,-30.72],[9.55,-11.58],[14.19,-11.57],[14.21,-3.57],[9.57,-3.58],[9.57,5.06],[18.63,5.12],[18.61,21.04]] // prettier-ignore
export const nagorePlan: Pt[] = [[6.1,10.8],[-6.17,10.74],[-6.1,-10.8],[6.08,-10.69]] // prettier-ignore
export const jamaePlan: Pt[] = [[0.97,-31.36],[23.23,-18.15],[9.72,4.43],[15.25,0.19],[18.69,3.9],[9.11,13.67],[5.98,11.64],[0.26,21.79],[-7.33,17.61],[-11.28,23.81],[-19.19,31.28],[-23.19,26.98],[-20.6,24.44],[-14.89,13.65],[-23.16,9.27],[-10.52,-12.54],[-12.21,-13.5],[-14.93,-9.85],[-23.23,-14.45],[-20.08,-21.12],[-17.9,-23.05],[-7.21,-17.69]] // prettier-ignore
export const capitolPlan: Pt[] = [[55.69,-8.26],[-13.71,23.15],[-17.48,18.08],[-23.62,15.11],[-30.98,15.25],[-35.43,16.96],[-55.78,-16.39],[-42.52,-23.16],[-28.51,0.98],[-13.76,6.03],[46.28,-23.16]] // prettier-ignore
export const cliffordPlan: Pt[] = [[-8.37,37.09],[-12.18,37.09],[-12.13,26.57],[-23.14,26.55],[-23.21,17.54],[-13.1,17.51],[-13.13,-36.56],[-11.13,-36.57],[-7.13,-38.58],[-11.08,-43.18],[16.26,-43.21],[19.9,8.97],[16.36,12.26],[16.35,36.79],[12.34,36.8],[12.33,44.12],[-8.4,44.2]] // prettier-ignore
export const customsPlan: Pt[] = [[27.47,-6.95],[30.68,-6.92],[30.74,9.6],[-30.63,9.72],[-30.65,-9.71],[27.43,-9.75]] // prettier-ignore

// Glazed roof with a raised ridge, upswept ends and a flaming pearl.
function templeRoof(b: Batch, x: number, y: number, z: number, w: number, h: number, d: number, far = false) {
  roof(b, x, y, z, w, h, d, terracotta, Math.min(w, d) * 0.22)
  const along = w >= d,
    half = (along ? w : d) / 2 - Math.min(w, d) * 0.22
  const end = (s: number): [number, number, number] =>
    along ? [x + s * half, y + h + 0.3, z] : [x, y + h + 0.3, z + s * half]
  b.rod(end(-1), end(1), 0.32, jade, 4)
  for (const s of sides) {
    const [a, c, e] = end(s)
    b.rod([a, c, e], along ? [a + s * 1.6, c + 1.1, e] : [a, c + 1.1, e + s * 1.6], 0.2, jade, 4)
  }
  if (!far) {
    b.orb(x, y + h + 0.95, z, 0.42, 0.42, 0.42, gold, 6, 3)
    for (const s of sides) {
      const p = along ? [x + s * 1.3, z] : [x, z + s * 1.3]
      b.rod(
        [p[0], y + h + 0.55, p[1]],
        [p[0] + (along ? s * 1.6 : 0), y + h + 0.95, p[1] + (along ? 0 : s * 1.6)],
        0.16,
        teal,
        4,
      )
    }
  }
}

export function raffles(b: Batch, far = false) {
  // Long house with verandas behind a white front on Beach Road.
  prism(b, rafflesPlan, 0, 13.2, porcelain, limestone)
  for (const y of [4.4, 8.8]) band(b, rafflesPlan, y, 0.34, 0.5, limestone)
  band(b, rafflesPlan, 12.9, 0.5, 0.66, porcelain)
  if (!far) bays(b, rafflesPlan, [1.1, 5.5, 9.9], 1.3, 2.3, 3.4, shutter, 3)
  roof(b, 0, 13.2, -1.5, 31, 3.4, 105, tile)
  roof(b, -0.93, 13.2, -58.2, 9.2, 2.2, 8.8, tile)
  roof(b, 0, 13.2, 54.7, 30.6, 3.4, 7.6, tile)
  for (const s of sides) roof(b, s * 17.4, 13.2, 56.8, 7.6, 3.1, 7.6, tile)
  const front = facade(b, 0, 58.3)
  front.pediment(0, 13.2, 13.6, 5.6, 0.35, porcelain, limestone)
  front.disc(0, 15.4, 1.05, limestone, 0.42)
  b.drum(0, 18.8, 58.6, 0.34, 1.2, porcelain, 6, 0.12)
  run(5, 0, 12, (u) => front.arch(u, 0.3, 1.7, 3.7, shutter, 0.06))
  // Cast-iron porch over the drive.
  b.box(0, 4.2, 61, 12.6, 0.42, 5.6, iron)
  b.box(0, 4.62, 61, 11.8, 0.3, 4.8, porcelain)
  for (const s of sides) for (const v of [58.75, 63.3]) b.drum(s * 5.9, 0, v, 0.18, 4.2, iron, 6)
  if (!far) run(12, 0, 12.4, (u) => front.disc(u, 3.96, 0.28, porcelain, 5.35, 6))
}

export function chijmes(b: Batch, far = false) {
  // Gothic chapel of the old convent: buttresses, lancets and a slim spire.
  prism(b, chijmesPlan, 0, 12.5, porcelain, limestone)
  band(b, chijmesPlan, 12.2, 0.5, 0.7, limestone)
  edges(
    chijmesPlan,
    (f, width) => {
      const n = Math.floor(width / 3.6)
      run(n + 1, 0, n * 3.6, (u) => f.slab(u, 0, 0.55, 11.4, 0.56, marble))
      if (!far) run(n, 0, n * 3.6, (u) => f.arch(u, 3.2, 1.5, 6.6, sea, 0.06, 4))
    },
    9,
    b,
  )
  roof(b, 0, 12.5, 4, 17.9, 6.4, 30.6, slate, 0, porcelain)
  b.drum(-0.2, 12.5, -16.4, 5.5, 5.4, slate, 10, 0.3)
  // Tower and spire over the entrance on Victoria Street.
  b.box(0.2, 0, 21.55, 9.9, 20.4, 4.7, porcelain)
  b.box(0.2, 20.4, 21.55, 10.4, 0.6, 5.2, limestone)
  b.drum(0.2, 21, 21.55, 2.9, 3.6, porcelain, 8)
  b.drum(0.2, 24.6, 21.55, 2.7, 11.4, slate, 8, 0.1)
  for (const s of sides)
    for (const v of [19.6, 23.5]) b.drum(0.2 + s * 4.5, 20.4, v, 0.3, 2.6, porcelain, 4, 0.04)
  const door = facade(b, 0.2, 23.9)
  door.arch(0, 0.2, 2.6, 5, ink, 0.05, 5)
  door.disc(0, 11.2, 1.9, limestone, 0.05)
  door.disc(0, 11.2, 1.5, sea, 0.09)
  if (!far) for (const y of [15.4, 17.8]) run(3, 0, 5.4, (u) => door.arch(u, y, 0.8, 1.7, ink, 0.06, 4))
}

export function museum(b: Batch, far = false) {
  // Palladian front on Stamford Road, the stained-glass dome and the glass rotunda.
  prism(b, museumPlan, 0, 12, porcelain, lead)
  band(b, museumPlan, 5.5, 0.4, 0.5, limestone)
  band(b, museumPlan, 11.7, 0.55, 0.7, porcelain)
  if (!far) bays(b, museumPlan, [1.3, 6.6], 1.4, 3.1, 3.8, 0x4b6a7a, 4)
  b.drum(-32, 0, -35, 9.4, 13.2, glass, 16)
  b.drum(-32, 13.2, -35, 9.8, 0.4, porcelain, 16)
  const porch = frontage(b, museumPlan, [-0.3, 45.84], [-14.81, 43.48])
  porch.pediment(0, 12, 14.2, 3.4, 0.2, limestone, porcelain)
  run(6, 0, 12.4, (u) => b.drum(...porch.p(u, 0, -0.55), 0.46, 11.6, porcelain, 8))
  porch.arch(0, 0.3, 3, 5.6, ink, -0.9)
  b.drum(-6, 12, 27, 7.4, 7.4, porcelain, 16)
  b.drum(-6, 19.4, 27, 7.8, 0.55, limestone, 16)
  if (!far)
    run(16, 0, 16, (i) => {
      const a = ((i + 8) * 2 * PI) / 16
      b.box(-6 + 7.45 * Math.cos(a), 12.6, 27 + 7.45 * Math.sin(a), 0.7, 6.6, 0.7, limestone)
    })
  dome(b, -6, 19.95, 27, 7.5, 6.4, 16, 0x7d9a9c, 0xd9e6e1)
  b.drum(-6, 26.2, 27, 1.5, 1.8, porcelain, 8)
  b.drum(-6, 28, 27, 1.7, 0.4, limestone, 8, 0.3)
  b.drum(-6, 28.4, 27, 0.18, 0.9, gold, 5, 0.04)
}

export function thianHockKeng(b: Batch, far = false) {
  // Entrance hall, courtyard and main hall of the Hokkien temple on Telok Ayer Street.
  prism(b, thianPlan, 0, 3.6, granite, paving)
  band(b, thianPlan, 3.4, 0.35, 0.5, vermilion)
  b.box(0, 0, 18.4, 42, 6, 10.8, vermilion)
  templeRoof(b, 0, 6, 18.4, 44.4, 2.9, 12.6, far)
  b.box(0, 0, -3, 26, 7.4, 16, vermilion)
  templeRoof(b, 0, 7.4, -3, 28.8, 3.6, 18.6, far)
  b.box(7.5, 0, -17.2, 40, 5.8, 11.4, oxblood)
  templeRoof(b, 7.5, 5.8, -17.2, 42, 2.6, 13, far)
  b.box(-26, 0, 11.6, 18.6, 5, 21.6, granite)
  roof(b, -26, 5, 11.6, 19.4, 2, 22.4, terracotta, 0, granite)
  b.box(26.4, 0, 7.6, 19.6, 5, 30.4, granite)
  roof(b, 26.4, 5, 7.6, 20.4, 2, 31.2, terracotta, 0, granite)
  const front = facade(b, 0, 23.85)
  for (const u of [-6, 0, 6]) {
    front.panel(u, 0.2, 3.2, 4.4, oxblood, 0.05)
    front.panel(u, 0.35, 1.2, 4, gold, 0.09)
  }
  if (!far) {
    run(8, 0, 40, (u) => front.panel(u, 4.9, 1.3, 0.8, gold, 0.06))
    for (const s of sides) {
      b.box(s * 4.5, 0, 23.3, 1.2, 1, 0.9, granite)
      b.orb(s * 4.5, 1.6, 23.3, 0.5, 0.6, 0.42, granite, 6, 3)
    }
  }
}

export function empressPlace(b: Batch, far = false) {
  // The Empress Place building: white wings, hipped red roofs and river-facing pediments.
  prism(b, empressPlan, 0, 14.6, porcelain, tile)
  band(b, empressPlan, 5.6, 0.4, 0.55, limestone)
  band(b, empressPlan, 14.3, 0.55, 0.8, porcelain)
  if (!far) bays(b, empressPlan, [1.4, 6.6, 10.6], 1.5, 2.7, 3.7, 0x4d6e6b, 4)
  edges(
    empressPlan,
    (f, width) => {
      const [, , z] = f.p(0, 0, 1)
      const [, , z0] = f.p(0, 0, 0)
      if (z - z0 < 0.9 || width < 9) return
      f.pediment(0, 14.6, width - 0.6, 3.3, 0.35, porcelain, limestone)
      f.disc(0, 15.9, 0.8, limestone, 0.4)
      run(4, 0, width - 3, (u) => f.slab(u, 0.3, 0.9, 13.8, 0.5, marble))
    },
    9,
    b,
  )
}

export function armenian(b: Batch, far = false) {
  // A white cross of columned porches with a slim steeple.
  prism(b, armenianPlan, 0, 6.8, porcelain, limestone)
  band(b, armenianPlan, 6.6, 0.4, 0.5, limestone)
  roof(b, -0.33, 6.8, -0.6, 14.9, 3.2, 21, slate, 0, porcelain)
  roof(b, -0.1, 6.8, 2.26, 24.3, 2.8, 7, slate, 0, porcelain)
  const porch = (f: ReturnType<typeof facade>, w: number) => {
    f.pediment(0, 6.6, w, 1.9, 0.15, porcelain, limestone)
    run(4, 0, w - 1.2, (u) => b.drum(...f.p(u, 0, -0.45), 0.3, 6.5, porcelain, 6))
    f.arch(0, 0.2, 1.6, 3.4, shutter, -1.2)
  }
  porch(facade(b, -0.2, 14.66), 7.1)
  porch(facade(b, 0.2, -15.55, PI), 5.2)
  porch(facade(b, 11.85, 2.5, -PI / 2), 6.2)
  porch(facade(b, -12.05, 2, PI / 2), 6.2)
  if (!far) bays(b, armenianPlan, [2.4], 1.1, 2.6, 3, shutter, 3.5)
  b.box(-0.3, 6.8, -7.4, 3.6, 5, 3.6, porcelain)
  b.box(-0.3, 11.8, -7.4, 4, 0.4, 4, limestone)
  b.drum(-0.3, 12.2, -7.4, 1.9, 6.6, slate, 8, 0.1)
  b.rod([-0.3, 18.7, -7.4], [-0.3, 19.9, -7.4], 0.07, gold, 4)
  b.rod([-0.75, 19.45, -7.4], [0.15, 19.45, -7.4], 0.07, gold, 4)
}

export function goodShepherd(b: Batch, far = false) {
  // Latin cross under one tiled roof, with the octagonal spire over the entrance.
  prism(b, shepherdPlan, 0, 9.4, ivory, limestone)
  band(b, shepherdPlan, 9.2, 0.45, 0.6, porcelain)
  roof(b, -0.05, 9.4, 0, 19.6, 5.2, 62.2, tile, 0, ivory)
  roof(b, 0, 9.4, 12.93, 37.8, 5.2, 16.6, tile, 0, ivory)
  for (const s of sides) roof(b, s * 11.9, 9.4, -7.66, 4.6, 1.6, 8.6, tile)
  if (!far)
    edges(
      shepherdPlan,
      (f, width) =>
        run(Math.floor(width / 4), 0, width - 2, (u) => f.arch(u, 2.6, 1.3, 4.6, 0x6b5a45, 0.06, 4)),
      6,
      b,
    )
  const front = facade(b, 0, 30.82)
  front.arch(0, 0.2, 3.2, 5.6, oxblood, 0.06)
  front.disc(0, 11.3, 1.8, porcelain, 0.06)
  front.disc(0, 11.3, 1.4, sea, 0.1)
  front.pediment(0, 6.2, 5.6, 1.6, 0.5, ivory, porcelain)
  b.box(0, 14.2, 26.6, 6.2, 4.6, 6.2, ivory)
  b.drum(0, 18.8, 26.6, 2.9, 3.2, porcelain, 8)
  b.drum(0, 22, 26.6, 2.6, 6.2, tile, 8, 0.1)
  b.rod([0, 28, 26.6], [0, 28.9, 26.6], 0.08, gold, 4)
  if (!far)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      b.box(2.75 * Math.cos(a), 19.5, 26.6 + 2.75 * Math.sin(a), 0.5, 1.8, 0.5, ink)
    }
}

export function nagore(b: Batch, far = false) {
  // Pale pink shrine with four banded minarets and a pierced parapet.
  prism(b, nagorePlan, 0, 7.2, blush, limestone)
  for (const y of [3.3, 6.9]) band(b, nagorePlan, y, 0.35, 0.4, porcelain)
  const front = facade(b, 0, 10.77)
  run(3, 0, 8, (u, i) => front.arch(u, 0.2, i === 1 ? 2.2 : 1.6, i === 1 ? 4.6 : 3.6, shutter, 0.05))
  if (!far) run(3, 0, 8, (u) => front.arch(u, 4.2, 1.2, 2.1, porcelain, 0.05))
  b.box(0, 7.2, 8.8, 5.2, 4, 3.6, blush)
  b.box(0, 11.2, 8.8, 5.6, 0.3, 4, porcelain)
  b.orb(0, 11.5, 8.8, 1.9, 1.7, 1.9, porcelain, 10, 4)
  if (!far) run(10, 0, 11, (u) => front.slab(u, 7.2, 0.5, 0.6, 0.35, porcelain, -0.2))
  for (const s of sides)
    for (const v of [9.9, -9.9]) {
      const tall = v > 0 ? 9.6 : 8
      b.drum(s * 5.25, 0, v, 0.78, tall, blush, 8)
      for (let y = 2.4; y < tall; y += 2.4) b.drum(s * 5.25, y, v, 0.9, 0.22, porcelain, 8)
      b.drum(s * 5.25, tall, v, 1.05, 0.3, porcelain, 8)
      b.drum(s * 5.25, tall + 0.3, v, 0.62, 1.8, blush, 8)
      b.orb(s * 5.25, tall + 2.3, v, 0.7, 0.9, 0.7, porcelain, 8, 4)
      b.drum(s * 5.25, tall + 3.1, v, 0.1, 0.8, gold, 4, 0.02)
    }
}

export function jamae(b: Batch, far = false) {
  // Prayer hall behind a gate of two slim minarets on South Bridge Road.
  prism(b, jamaePlan, 0, 7.4, porcelain, 0xa8b8a9)
  band(b, jamaePlan, 7.2, 0.4, 0.5, mosque)
  if (!far) bays(b, jamaePlan, [1.2], 1.6, 3.2, 3.8, mosque, 3.8)
  const gate = frontage(b, jamaePlan, [-11.28, 23.81], [-19.19, 31.28])
  gate.slab(0, 0, 10.3, 11.4, 1.6, porcelain, -0.82)
  gate.slab(0, 11.4, 10.6, 0.45, 1.9, mosque, -0.82)
  gate.arch(0, 0.2, 2.8, 6, mosque, 0.02)
  if (!far) {
    run(5, 0, 7, (u) => gate.arch(u, 7.6, 0.8, 1.8, mosque, 0.02, 4))
    run(8, 0, 9.8, (u) => gate.slab(u, 11.85, 0.5, 0.7, 0.4, porcelain, -0.2))
  }
  for (const s of sides) {
    const p = gate.p(s * 4.4, 0, -1)
    b.drum(p[0], 0, p[2], 1, 16.6, porcelain, 8, 0.86)
    for (const y of [5.2, 10.4, 16.2]) b.drum(p[0], y, p[2], 1.14, 0.34, mosque, 8)
    b.drum(p[0], 16.6, p[2], 0.74, 1.6, porcelain, 8, 0.6)
    b.orb(p[0], 18.5, p[2], 0.72, 0.8, 0.72, porcelain, 8, 4)
    b.drum(p[0], 19.2, p[2], 0.08, 1.1, gold, 4, 0.02)
  }
}

export function capitol(b: Batch, far = false) {
  // Cream corner block on Stamford Road, crowned by its dome at North Bridge Road.
  prism(b, capitolPlan, 0, 21.6, ivory, limestone)
  for (const y of [6, 16.8]) band(b, capitolPlan, y, 0.4, 0.5, porcelain)
  band(b, capitolPlan, 21.3, 0.6, 0.9, porcelain)
  if (!far) bays(b, capitolPlan, [1.5, 7.4, 11.5, 17.6], 1.5, 2.8, 3.6, 0x4d5d6e, 4)
  const corner = frontage(b, capitolPlan, [-17.48, 18.08], [-23.62, 15.11])
  corner.pediment(0, 21.6, 6.4, 2, 0.3, ivory, porcelain)
  run(4, 0, 5.2, (u) => corner.slab(u, 6.4, 0.7, 14.9, 0.5, porcelain))
  b.drum(-24.4, 21.6, 11.4, 5.4, 3.6, ivory, 16)
  b.drum(-24.4, 25.2, 11.4, 5.8, 0.4, porcelain, 16)
  dome(b, -24.4, 25.6, 11.4, 5.4, 4.6, 16, 0xdbd6c6, porcelain)
  b.drum(-24.4, 30.2, 11.4, 0.7, 0.9, porcelain, 8)
  b.drum(-24.4, 31.1, 11.4, 0.12, 0.6, gold, 4, 0.02)
}

export function cliffordPier(b: Batch, far = false) {
  // The 1933 landing hall: concrete arches over the hall and a stepped front.
  prism(b, cliffordPlan, 0, 5.2, porcelain, lead)
  band(b, cliffordPlan, 4.9, 0.45, 0.6, limestone)
  if (!far) bays(b, cliffordPlan, [1.1], 2.2, 3.6, 4.2, glass, 4.2)
  const n = 8
  for (let i = 0; i < n; i++) {
    const a = (i * PI) / n,
      c = ((i + 1) * PI) / n
    const p = (t: number, v: number): [number, number, number] => [
      1.6 + 14.2 * Math.cos(t),
      5.2 + 4.1 * Math.sin(t),
      v,
    ]
    b.quad(p(a, -36), p(c, -36), p(c, 35.6), p(a, 35.6), i % 2 ? tile : terracotta)
  }
  for (const v of [-36, 35.6]) {
    for (let i = 0; i < n; i++) {
      const a = (i * PI) / n,
        c = ((i + 1) * PI) / n
      b.tri(
        [1.6, 5.2, v],
        [1.6 + 14.2 * Math.cos(a), 5.2 + 4.1 * Math.sin(a), v],
        [1.6 + 14.2 * Math.cos(c), 5.2 + 4.1 * Math.sin(c), v],
        porcelain,
      )
    }
  }
  if (!far) run(9, 1.6, 64, (v) => b.rod([-12.6, 5.2, v], [15.8, 5.2, v], 0.12, limestone, 4))
  const front = facade(b, 1.97, 44.16)
  front.slab(0, 5.2, 20.6, 1.5, 0.6, porcelain, -0.3)
  front.slab(0, 6.7, 14, 1.5, 0.6, porcelain, -0.3)
  front.slab(0, 8.2, 7, 1.3, 0.6, porcelain, -0.3)
  front.arch(0, 0.3, 7, 5.2, ink, 0.05, 9)
  front.arch(0, 0.5, 6.2, 4.6, glass, 0.08, 9)
}

export function customsHouse(b: Batch, far = false) {
  // Long white quay building under a low tiled roof, with arched verandas.
  prism(b, customsPlan, 0, 7.6, porcelain, limestone)
  band(b, customsPlan, 3.8, 0.35, 0.45, limestone)
  roof(b, 0, 7.6, 0, 62, 2.8, 20, tile)
  edges(
    customsPlan,
    (f, width) => {
      const n = Math.floor(width / 3.4)
      run(n, 0, n * 3.4, (u) => {
        f.arch(u, 0.2, 2.2, 3.2, ink, 0.05)
        if (!far) f.panel(u, 4.6, 1.3, 2.1, shutter, 0.05)
      })
    },
    9,
    b,
  )
  const front = facade(b, 0, 9.66)
  front.pediment(0, 7.6, 9, 2.5, 0.4, porcelain, limestone)
}
