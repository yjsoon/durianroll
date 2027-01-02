import { communityCats, mynah, pigeon } from './neighbours'
import { mandarin, pomelo, melon, pineapple } from './fruit'
import { aisle, world, hallYaw, theta } from './market'
import { makeProp, type Item } from './items'
import { mulberry } from './geo'
import { pathFor, motor, patrol } from './motion'
import { counterStop } from './swarm/shop-chope'
import { laneItems } from './breakfast-lane'

export const tables: { u: number; v: number; turn: number; id: string }[] = []
for (let i = 0; i < 12; i++) {
  tables.push({
    u: -3.59 + i * 3.06,
    v: 2.19 + 0.16 * Math.sin(i * 1.67),
    turn: 0.25 + i * 0.53,
    id: 'td' + i,
  })
  tables.push({ u: -4.8 + i * 3.11, v: 5.53, turn: i * 0.23, id: 'tw' + i })
}
// A place setting has the same coordinates whether it is on the tabletop,
// taking off, or being restored from the collection at the end of a session.
export function diners(i: number, t: (typeof tables)[number]) {
  return Array.from({ length: i % 3 === 1 ? 2 : 1 }, (_, j) => {
    const which = (i * 3 + j * 2 + 1) % 4
    let chair = 0,
      max = -Infinity
    for (let k = 0; k < 4; k++) {
      const ang = t.turn + (k * Math.PI) / 2
      const score = Math.sin(ang) * 0.56 + Math.cos(ang) * (j ? -1 : 1)
      if (score > max) {
        chair = k
        max = score
      }
    }
    const angle = t.turn + (chair * Math.PI) / 2
    return { j, which, chair, angle }
  })
}
// Opening and exit are one continuous walk. Props follow table edges, tray
// return, fruit crates and the market's entrance. No street confetti.
export function opening() {
  const p: Item[] = []
  const rand = mulberry(443)
  const at = (k: number, u: number, v: number, yaw = 0, id = 'h' + p.length, s?: number) => {
    const { x, z } = aisle(u, v)
    const thing = makeProp(id, k, x, z, hallYaw + yaw, s)
    thing.indoor = true
    p.push(thing)
    return thing
  }
  for (const [k, u, v, yaw = 0] of [
    [1, 0.78, 0.055, -0.34],
    [24, 1.38, -0.5],
    [0, 1.68, -0.09, 0.4],
    [2, 2.51, 0.71],
    [3, 2.69, 0.275, 1.8],
    [27, 3.064, -0.215],
    [42, 4.05, -0.01],
    [4, 4.26, 0.27],
    [2, 0.87, -0.89],
    [1, 0.53, 0.93, 0.37],
    [27, 1.022, 1.05],
    [25, 1.92, -1.22, -0.53],
    [4, 3.11, 0.9],
    [3, -0.42, 0.87],
    [0, -1.36, -0.11],
    [2, -1.91, -0.11],
    [24, -2.66, 0.04],
    [25, 5.18, 0.19, -0.2],
    [23, 5.73, -0.1],
    [58, 6.38, -0.36],
    [22, 7.2, 0.25, 0.64],
    [37, 7.78, 0.13],
    [5, 8.36, -0.385],
    [6, 9.19, -0.14],
    [29, 10.15, 0.13, -0.52],
    [28, 10.82, -0.34, 0.18],
    [37, 11.9, 0.1],
    [8, 12.83, 0.36, 0.55],
    [30, 14.08, -0.22, 0.65],
    [30, 14.92, -0.21, -0.36],
    [29, 16.14, 0.45],
    [36, 17.25, 0.63],
    [30, 17.73, -0.435],
    [29, 18.9, -0.55],
    [28, 19.38, 0.246, -0.2],
    [8, 20.75, 0.793],
    [30, 21.3, -0.81],
    [8, 22.6, 0.72],
    [29, 23.218, 0.23],
    [11, 24.99, -0.94, -0.4],
    [11, 25.81, 1.08, 0.3],
    [31, 27.32, -1.68, 0.1],
    [30, 27.55, -0.76],
    [31, 29.18, -1.12, -0.15],
    [11, 30.05, 1.23, 0.46],
    [30, 31.35, 1.2],
    [32, 32.13, -1.3],
    [11, 33.16, 1.49],
    [29, 36.4, -1.1],
    [1, 41.4, 0.22],
    [11, 45.83, 1.44],
    [30, 46.82, 0.93],
  ])
    at(k, u, v, yaw)
  for (const t of tables) {
    at(12, t.u, t.v, 0, t.id, 1.074)
    for (let j = 0; j < 4; j++) {
      const ang = t.turn + (j * Math.PI) / 2
      at(36, t.u + Math.cos(ang) * 0.77, t.v + Math.sin(ang) * 0.77, Math.PI - ang, t.id + 's' + j)
    }
  }
  for (let i = 0; i < 10; i++) {
    const u = i * 4.05 - 4.48
    for (const side of [-1, 1]) {
      const n = i % 3 === 1 ? 3 : 2
      for (let j = 0; j < n; j++)
        at(
          [1, 24, 27, 37, 3, 4, 2][(j + i * 2) % 7],
          u + j * 0.31,
          side < 0 ? -2.77 + rand() * 0.26 : 3.47 + rand() * 0.15,
          rand() * 2,
        )
    }
    const prop = [11, 29, 8, 31, 30][i % 5]
    // Park tray carts with the handle against the stall. A durian
    // hugging the counter glances off the angled corner into the aisle.
    if (prop === 31) at(prop, u + 1.4, -2.8, 0.174)
    else at(prop, u + 1.4, -2.68, 0.4)
  }
  // Stall patrons, a returning tray, and two directions of through traffic.
  const walk = (
    style: number,
    u: number,
    v: number,
    end: number,
    w: number,
    speed: number,
    offset: number,
  ) => {
    const a = aisle(u, v),
      b = aisle(end, w),
      person = patrol('patron' + p.length, a, b, style, speed, offset, true)
    p.push(person)
    return person
  }
  walk(0, -5, -1.56, 32, -1.55, 1.05, 7.83)
  walk(5, 32, -0.92, -5, -0.91, 1.24, 24.7)
  walk(3, 32, 0.848, -5, 0.78, 0.98, 26.86)
  walk(0, 32, 3.88, -5, 3.86, 0.92, 26.32)
  walk(3, -4, -1.64, 31, -1.68, 0.951, 20.36)
  walk(5, -3, 0.88, 27, 0.924, 1.11, 12)
  counterStop(walk(5, 3.83, 4.12, 3.83, -2.12, 0.81, 1.6), true, 0, 3.12)
  counterStop(walk(0, 16.26, -2.67, 16.27, 4.1, 0.85, 1.34), false, 5, 3.58)
  counterStop(walk(3, 26.28, -2.17, 26.28, 4.25, 0.94, 3.34), false, 7, 3.38)
  counterStop(walk(5, 33, 3.65, 32, -2.28, 1.1, 2.1), true, 9, 2.86)
  const put = (k: number, f: number, r: number, yaw = 0) => {
    const c = world(f, r)
    const it = makeProp('sp' + p.length, k, c.x, c.z, theta + yaw)
    p.push(it)
    return it
  }
  // The kerb cut near stalls 9–11 is for two parallel parking spaces.
  for (const [f, r] of [
    [2.4, 2.6],
    [29.6, 2.2],
    [54.8, 2.6],
    [81.8, 2.3],
  ])
    put(20, f, r)
  for (const f of [6.6, 13.8, 27.2, 39.9, 56.4, 68, 75, 87, 95])
    put(f === 13.8 || f === 56.4 ? 17 : 18, f, 2.08)
  for (const f of [-7, 5, 17, 29, 41, 60, 72, 84, 96]) put(17, f, 8.72)
  for (const f of [2, 11, 22, 34, 61, 72, 89, 96]) {
    put(11, f, -5.1, 0.88)
    put(30, f + 1, -5.46)
    put(13, f + 2, -4.02, 0.21)
    put(8, f - 1, -5.47, 0.64)
    put(29, f - 1.3, -5.8)
    if (f !== 96) put(32, f + 3.57, -4.63)
  }
  for (const f of [-2, 6, 14, 22, 30, 38, 58, 66, 74, 82, 90]) {
    put(12, f, 10.1)
    put(8, f - 0.93, 10.1)
    put(8, f + 0.93, 10.1)
    if (f % 3 === 0) put(14, f, 10.1)
    put(13, f + 2.68, 8.52, 0.24)
  }
  for (const [k, f, r, y] of [
    // A clear landing on the left of the ramp, including the rear of
    // the parked van and a 4.38 m fruit at either edge of the rails.
    [21, 44.42, -4.74, 0],
    [7, 41.49, -4.77, 0],
    [30, 41.61, -5.45, 0],
    [30, 41.92, -6.03, 0],
    [11, 52.98, -5.52, 0],
    [31, 53.73, -4.73, 0.21],
    [11, 48.57, -6.71, -0.7],
    [30, 51.7, -6.79, 0.5],
    [13, 52.18, -4.36, 1.6],
    [13, 53, -4.54, 1.55],
    [32, 55.15, -6.07, 0],
    [6, 48.7, -6.05, 0],
    [29, 50.77, -5.63, 0.8],
    [13, 46.22, 10.6, -1.08],
    [13, 46.77, 11.6, -1.19],
    [33, 46.8, 11.91, Math.PI / 2],
    [13, 54.55, 10.14, 1.13],
    [13, 53.6, 11.01, 1.29],
    [33, 53.74, 12.39, Math.PI / 2],
    [11, 47.18, 9.68, 1.19],
    [32, 53.23, 8.91, 0.1],
    [12, 55.49, 10.39, 0],
    // Face both striped valances into Seng Poh Lane, clear of the flats.
    [34, 47.65, 16.8, Math.PI / 2],
    [34, 54.2, 16.4, -Math.PI / 2],
  ])
    put(k, f, r, y)
  // Patrol the clear strips between bays and the stall displays. Keep
  // the existing four stock IDs intact for returning players.
  function patrolCat(cat: Item, start: number, end: number, r: number, phase: number) {
    cat.motion = motor(pathFor([world(start, r), world(end, r)]), 0.45, phase, 0.44 * cat.s, true)
    cat.motion.foraging = phase + 0.35
  }
  for (const [j, [start, end, r]] of [
    [-6.8, -1.5, -4.84],
    [24.25, 31.84, -5.73],
    [55.1, 60.04, -4.74],
    [78.1, 85.29, -5.72],
  ].entries()) {
    patrolCat(put(communityCats[j], start, r), start, end, r, j * 0.91)
  }
  for (let i = 0; i < 4; i++) {
    // Mynas and pigeons forage opposite the market. Otter families
    // now follow the waterfront near mapped rivers and reservoirs.
    const first = i % 2 ? 25 : 67.35
    const pet = put(i < 2 ? mynah : pigeon, first, 9.35)
    pet.pavingY = 0.094
    pet.motion = motor(pathFor([world(first, 9.35), world(first + 3.3, 9.35)]), 0, 0, 0.58 * pet.s, true)
  }
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? -5.22 : 9.69
    const f = i % 2 ? (i > 6 ? 61 : -8) : i > 5 ? 56 : -8
    const end = f > 0 ? 96 : 39
    p.push(
      patrol(
        'stroll' + i,
        world(f, side),
        world(end, side + 0.18),
        i % 6,
        i % 3 === 1 ? 1.84 : 1.12,
        (i * 11.7 + 3.6) % (end - f),
        false,
      ),
    )
  }
  for (const [i, t] of tables.entries()) {
    for (const { j, which, angle } of diners(i, t)) {
      const dish = (k: number, x: number, z: number, id: string) => {
        const u = t.u + (0.77 - x) * Math.cos(angle) + z * Math.sin(angle)
        const v = t.v + (0.77 - x) * Math.sin(angle) - z * Math.cos(angle)
        const item = at(k, u, v, Math.PI - angle, t.id + 'd' + j + id)
        item.lift = 0.754
        item.table = t.id
      }
      dish((i % 5 < 2 ? [44, 25, 43, 42] : [23, 25, 22, 26])[which], 0.46, 0, 'm')
      dish(i % 2 ? 24 : 2, 0.56, 0.182, 'c')
    }
  }
  // A dropped tray and little clusters by seats and queues cover both sides
  // of the aisle. No growth is awarded without an actual eligible pickup.
  for (const [i, [u, v, k]] of [
    [-0.59, -0.71, 2],
    [-0.72, 0.665, 24],
    [-0.45, -0.96, 1],
    [1.98, -1.07, 27],
    [2.66, 1.08, 4],
    [3.57, -0.79, 24],
    [4.64, 1.01, 3],
    [5.55, -1.24, 2],
    [6.43, 0.99, 4],
    [7.46, -0.96, 37],
    [8.28, 1.09, 27],
    [9.26, -1.03, 24],
    [10.63, 1.13, 25],
    [11.4, -1.04, 2],
    [12.05, 1.11, 6],
    [14.94, 0.86, 37],
    [15.06, -1.21, 3],
    [16.74, 0.96, 23],
    [17.17, -1.09, 25],
    [19.1, 0.83, 27],
    [19.52, -1.07, 4],
    [21.2, -0.21, 24],
    [22.41, -0.92, 42],
    [24.25, 0.52, 25],
    [25.88, -0.18, 27],
    [26.83, 0.78, 44],
    [27.3, 0.64, 4],
    [29.4, -0.32, 24],
    [29.57, -0.61, 3],
    [30.81, 0.17, 26],
    [31.97, 0.06, 43],
    [32.21, 0.28, 2],
    [33.03, -0.45, 6],
    [33.44, -0.21, 37],
  ].entries())
    at(k, u, v, rand() * 6, 'aisle' + i)
  at(45, 30.83, -1.1, 0.15, 'tiffin')
  at(27, 3.72, 1.96, 0.12, 'spill0')
  at(1, 6.66, 2.25, -0.32, 'spill1')
  at(24, 9.94, 2.18, -0.5, 'spill2')
  at(45, 15.84, 1.67, 0.05, 'tiffin2')
  // Display pieces sit in little groups on the estate side of the kerbs.
  // Clearances checked against the LTA road polygons and mapped footprints.
  for (const [i, [k, x, z, yaw]] of [
    [52, -2573.5, -32, -0.28],
    [46, -2571, -29.8, 0.1],
    [49, -2592, -38.4, 0.32],
    [51, -2601, -26.7, 3],
    [46, -2603, -26.8, 0],
    [46, -2619, -39.6, -0.17],
    [48, -2637, -39.7, 0.04],
    [53, -2658, -41, 0.26],
    [46, -2675, -39.4, -0.4],
    [49, -2687, -39, 0],
    [51, -2691, -42, 0.54],
    [47, -2694, -42, 0.1],
    [50, -2707, -42, 0.085],
    [46, -2724, -42, -0.16],
    [53, -2733, -55, 1.71],
    [46, -2733, -69, 0.51],
    [47, -2725, -81, -1.49],
    [50, -2728, -93, -1.38],
  ].entries())
    p.push(makeProp('estate' + i, k, x, z, yaw))
  // Keep this last so existing numbered stall and street IDs survive.
  const marketSign = put(63, 4.55, 1.59, -Math.PI / 2)
  marketSign.stop = 'Seng Poh Road'
  marketSign.idx = 0
  marketSign.r = 0.18
  // A loose red stool just off-centre. Holding forward catches the
  // rounded edge and slides left. The drinks then let the player come
  // back and pluck it off the ground on the way to the larger tables.
  at(8, 2.095, 0.235, 0.185, 'kopistool')
  // Yesterday's small fruit must have a way to grow past a 2.24 m crate.
  // This is the strip of paving on the stall side of the parallel bays.
  for (const [i, [k, f, r, angle]] of [
    [mandarin, 49.48, -6.43, 0.7],
    [mandarin, 49.33, -6.63, 0.3],
    [5, 49.72, -6.62, 1.9],
    [pomelo, 50.41, -6.36, 0],
    [pineapple, 50.12, -6.64, 0.8],
    [mandarin, 50.42, -6.64, 1.4],
    [6, 50.94, -6.71, 0],
    [melon, 51.32, -6.47, -0.13],
    [5, 51.06, -6.36, 0.6],
    [pineapple, 52.11, -6.94, 1.87],
    [melon, 52.22, -6.52, 0.31],
    [pomelo, 52.59, -6.4, 0.66],
    [29, 53.22, -6.88, -0.72],
    [6, 55.07, -6.89, 0.2],
    [melon, 55.51, -6.65, 0.1],
    [29, 55.95, -6.48, 0.33],
    [30, 56.77, -6.67, 0.04],
    [30, 57.18, -6.11, 0],
    [8, 57.81, -6.33, -0.2],
    [8, 59.15, -5.61, 0.3],
    [30, 59.52, -6.16, 0.1],
    [30, 59.51, -5.57, -0.16],
    [30, 60.18, -6.24, 0],
    [30, 60.26, -5.74, -0.1],
    [8, 60.82, -6.47, -0.53],
    [6, 63.12, -6.01, 0.52],
    [pomelo, 63.51, -6.07, 0.2],
    [29, 63.82, -5.69, 0.53],
    [8, 64.86, -5.68, -0.29],
    [30, 65.47, -5.43, 0.15],
    [30, 65.53, -6.02, 0.13],
    [29, 69.58, -5.49, -0.19],
    [8, 70.04, -5.36, -0.13],
    [30, 71.12, -6.15, 0.33],
    [30, 72.42, -6.36, -0.26],
    [30, 72.94, -6.31, 0.07],
    [8, 74.03, -6.16, 0.43],
    [30, 86.4, -5.39, 0.39],
    [30, 86.72, -5.99, 0.22],
    [8, 87.14, -5.34, 0.24],
  ].entries()) {
    const q = world(f, r)
    p.push(makeProp('produce/' + i, k, q.x, q.z, theta + angle))
  }
  const seal = world(13.11, -5.68)
  const cat = makeProp('marketcat/seal', communityCats[4], seal.x, seal.z)
  patrolCat(cat, 13.11, 19.87, -5.68, 2.16)
  p.push(cat)
  // The pots beside the wet market can be bumped and collected. Keep a
  // clear strip for the cats, and both edges of the travelator landing open.
  for (const [f, r] of [
    [-1.58, -6.49],
    [7.44, -6.82],
    [13.78, -6.96],
    [30.2, -6.96],
    [42.63, -6.88],
    [76.35, -6.96],
  ]) {
    const q = world(f, r)
    const pot = makeProp('marketpot/' + Math.round(f), 46, q.x, q.z, theta + f)
    pot.pavingY = 0.068
    p.push(pot)
  }
  p.push(...laneItems(makeProp))
  return p
}
