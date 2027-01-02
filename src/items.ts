import { specs } from './props'
import type { Pt } from './geo'

export type Path = { line: number[]; distance: number[]; length: number; offset: number }
export type Motion = {
  path: Path
  course?: import('./bus-path').BusCourse
  highway?: import('./express-traffic').HighwayCar
  offset: number
  speed: number
  pace: number
  walk?: number
  outfit?: number
  lunch?: import('./swarm/lunch-rush').Lunch
  passLeft?: number
  foraging?: number
  peck?: number
  flight?: number
  turn?: boolean
  closed?: boolean
  stop?: number
  halts?: number[]
  bays?: [number, number, string][]
  lateral?: number
  dwell?: number
  boarding?: number
  wait: number
  phase: number
  fade: number
  headway?: number
  road?: number
  crossGap?: number
  velocity: number
}
export type Item = {
  id: string
  k: number
  x: number
  z: number
  s: number
  yaw: number
  name: string
  r: number
  openedAt?: number
  skid?: { x: number; z: number; angle: number }
  toss?: {
    ox: number
    oz: number
    x: number
    z: number
    yaw: number
    start: number
    duration: number
    drink?: boolean
    airborne: boolean
    spin: number
  }
  crown?: [radius: number, kind: number]
  points?: Pt[]
  height?: number
  cabTrim?: number
  pavingY?: number
  /** Phase of a floating toy on the sea surface, in radians. */
  afloat?: number
  idx?: number
  sign?: number
  school?: boolean
  timer?: boolean
  rail?: number
  indoor?: boolean
  lift?: number
  table?: string
  motion?: Motion
  /** Growth relative to one surveyed walker, so crowd size never changes the total. */
  share?: number
  route?: string
  dest?: string
  stop?: string
  address?: string
  platform?: import('./platform').Platform
  placard?: [string, string, string]
  trailFace?: number
}
export function makeProp(
  id: string,
  k: number,
  x: number,
  z: number,
  yaw = 0,
  s: number = specs[k][1],
): Item {
  return {
    id,
    k,
    x,
    z,
    s,
    yaw,
    name: specs[k][0],
    r:
      s *
      ([17, 18, 20, 14, 35, 38, 62, 65].includes(k)
        ? 0.094
        : [39, 40, 63, 64, 69].includes(k)
          ? 0.064
          : k === 41
            ? 0.18
            : 0.37),
  }
}
