import table from './crowds.json'
import { smooth } from './geo'

// How crowded a pavement is, from LTA ridership and NEA stall counts.
// See /map/CROWDS.txt. Levels run from 0 to 99 as [day, night].
const cell = 300
type Source = { level: number[]; doors: number[]; reach: number }
const grid = new Map<number, Set<Source>>()
const slot = (i: number, j: number) => i * 1000 + j
for (const [rows, reach] of [
  [table.rail, 280],
  [table.bus, 110],
  [table.food, 160],
] as const)
  for (const [day, night, ...doors] of rows) {
    const source = { level: [day / 99, night / 99], doors, reach }
    for (let n = 0; n < doors.length; n += 2) {
      const key = slot(Math.floor(doors[n] / cell), Math.floor(doors[n + 1] / cell))
      if (!grid.has(key)) grid.set(key, new Set())
      grid.get(key)!.add(source)
    }
  }

/** 0 in a back street, 1 outside the busiest stations at this time of day. */
export function busyness(x: number, z: number, night: boolean) {
  const i = Math.floor(x / cell),
    j = Math.floor(z / cell)
  const found = new Set<Source>()
  for (let a = i - 1; a <= i + 1; a++)
    for (let b = j - 1; b <= j + 1; b++) for (const s of grid.get(slot(a, b)) ?? []) found.add(s)
  let quiet = 1
  for (const { level, doors, reach } of found) {
    let near = Infinity
    for (let n = 0; n < doors.length; n += 2) near = Math.min(near, Math.hypot(doors[n] - x, doors[n + 1] - z))
    quiet *= 1 - level[+night] * (1 - smooth(20, reach, near))
  }
  return 1 - quiet
}

// The survey's walkers per metre already differ by kind of place, in the order
// of scenes in habitats.ts. Scale them from a quiet spot to the busiest one.
const range = [
  [0.6, 7],
  [0.55, 4],
  [0.6, 3],
  [0.8, 4],
  [0.9, 3],
  [0.7, 3.4],
  [1.3, 2.6],
  [1, 8],
  [0.6, 0.6],
  [1, 1],
  [0.6, 5],
]
export function crowding(x: number, z: number, place: number, night: boolean) {
  const [low, high] = range[place]
  return low + (high - low) * busyness(x, z, night)
}
