// How far a paw moves over the ground while it is down. Everything is read
// from the game's own code: the baked meshes, the habitat packs, the patrol
// and the frame the renderer would pick.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { BufferGeometry } from 'three'
import type { Item } from '../../../src/items'
import { pet as currentPet } from '../../../src/wildlife'
import { corridor as currentCorridor } from '../../../src/habitats'
import { advance as currentAdvance } from '../../../src/motion'
import { pawFrames } from '../../../src/swarm/paw-steps/gait'

export type Source = {
  pet: (k: number, phase?: number, riding?: boolean) => BufferGeometry
  corridor: (c: number[], j: number, x: number, z: number) => Item[]
  advance: (it: Item, t: number, dt: number, player: { x: number; z: number; d: number }) => void
  frames: (k: number) => number
}
export const breeds = { Special: 108, corgi: 109 } as const
const tau = 2 * Math.PI
const legs = ['fore', 'rear'] as const
type Tally = { n: number; sum: number; max: number }
const tally = (): Tally => ({ n: 0, sum: 0, max: 0 })
const note = (t: Tally, v: number) => ((t.sum += v), t.n++, (t.max = Math.max(t.max, v)))
const cm = (t: Tally) => ({ stances: t.n, mean: +((t.sum / t.n) * 100).toFixed(2), max: +(t.max * 100).toFixed(2) })

// Each paw pad ends in one lowest vertex: fore then rear, near flank first.
export function padsOf(still: BufferGeometry['attributes']['position']) {
  return [1, 1, -1, -1].map((fore, i) => {
    let best = -1
    for (let v = 0; v < still.count; v++) {
      const z = still.getZ(v) * (i % 2 ? -1 : 1)
      if (z > 0.05 && (still.getX(v) + 0.05) * fore > 0 && (best < 0 || still.getY(v) < still.getY(best))) best = v
    }
    return best
  })
}

export function measure({ pet, corridor, advance, frames }: Source, hz = 60, seconds = 90) {
  // Find the four pads in the standing pose and follow the same vertices
  // through every baked frame.
  const poses = new Map<number, number[][][]>()
  for (const k of Object.values(breeds)) {
    const still = pet(k).attributes.position
    const pads = padsOf(still)
    if (pads.includes(-1) || new Set(pads).size !== 4) throw new Error('missing paw pads in standing pose')
    const n = frames(k)
    poses.set(
      k,
      Array.from({ length: n }, (_, frame) => {
        const p = pet(k, (frame * tau) / n).attributes.position
        if (p.count !== still.count) throw new Error('pose changed its vertices')
        return pads.map((v) => [p.getX(v), p.getY(v) - still.getY(v), p.getZ(v)])
      }),
    )
  }
  const down = (paw: number[]) => paw[1] < 0.001

  // One walker with a leashed dog, or with a pack whose other dogs run free.
  const dogs: Item[] = []
  for (let i = 0; i < 40; i++)
    for (const pack of [2, 7])
      dogs.push(...corridor([0, 0, 240, 0, 1 | (pack << 3) | (2 << 6)], 0, i * 2048, pack * 2048).filter((it) => it.k > 0))

  return Object.fromEntries(
    Object.entries(breeds).map(([name, k]) => {
      const n = frames(k),
        cycle = poses.get(k)!
      const mine = dogs.filter((it) => it.k === k)
      const pace = mine[0].motion!.pace
      // The review's method: body at each frame's own distance, paw from the
      // mesh, displacement from the first frame of a stance to its last.
      const drift = legs.map((_, leg) => {
        const paw = (f: number) => cycle[((f % n) + n) % n][leg * 2]
        let first = 0
        while (first < n && (!down(paw(first)) || down(paw(first - 1)))) first++
        if (first === n) throw new Error('no complete stance in the gait')
        let last = first
        while (down(paw(last + 1))) last++
        const s = mine[0].s
        return { from: first, to: last % n, cm: +((((last - first) / n) * pace + s * (paw(last)[0] - paw(first)[0])) * 100).toFixed(2) }
      })
      // In play: where each planted paw is on the map, tick by tick.
      const straight = [tally(), tally()],
        turning = [tally(), tally()]
      const speeds = mine.map((it) => it.motion!.speed)
      for (const it of mine) {
        const m = it.motion!
        const stance: ({ x: number; z: number; yaw: number; peak: number; turn: boolean } | undefined)[] = []
        for (let tick = 0; tick <= seconds * hz; tick++) {
          advance(it, tick / hz, 1 / hz, { x: 1e6, z: 1e6, d: 0.6 })
          const frame = ((Math.round((m.phase / tau) * n) % n) + n) % n
          const c = Math.cos(it.yaw),
            s = Math.sin(it.yaw)
          cycle[frame].forEach((paw, j) => {
            const now = stance[j]
            if (!down(paw)) {
              if (now) note((now.turn ? turning : straight)[j >> 1], now.peak)
              return (stance[j] = undefined)
            }
            const x = it.x + it.s * (c * paw[0] + s * paw[2]),
              z = it.z + it.s * (c * paw[2] - s * paw[0])
            if (!now) return (stance[j] = { x, z, yaw: it.yaw, peak: 0, turn: false })
            now.peak = Math.max(now.peak, Math.hypot(x - now.x, z - now.z))
            now.turn ||= Math.abs(it.yaw - now.yaw) > 0.02
          })
        }
      }
      return [
        name,
        {
          dogs: mine.length,
          frames: n,
          strideCm: +(pace * 100).toFixed(1),
          stepsPerSecond: [Math.min(...speeds), Math.max(...speeds)].map((v) => +(v / pace).toFixed(2)),
          stanceDriftCm: { fore: drift[0], rear: drift[1] },
          straightCm: { fore: cm(straight[0]), rear: cm(straight[1]) },
          turnCm: { fore: cm(turning[0]), rear: cm(turning[1]) },
        },
      ]
    }),
  )
}

// Use the integrated modules in place. For comparison, undo just the three
// gait inputs in a separate copy. The original actor import hunk overlaps
// the range-pets integration, and the old frame count is supplied below.
export async function sources() {
  const repo = resolve(import.meta.dirname, '../../..')
  const scratch = mkdtempSync(join(tmpdir(), 'paw-steps-'))
  try {
    cpSync(join(repo, 'src'), join(scratch, 'src'), { recursive: true })
    cpSync(join(repo, 'package.json'), join(scratch, 'package.json'))
    symlinkSync(join(repo, 'node_modules'), join(scratch, 'node_modules'))
    const patch = join(import.meta.dirname, 'integrate.patch')
    execFileSync('git', ['apply', '--reverse', '--exclude=src/actors.ts', patch], {
      cwd: scratch,
      env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() },
      stdio: 'inherit',
    })
    const file = (name: string) => import(pathToFileURL(join(scratch, 'src', name + '.ts')).href)
    const [{ pet }, { corridor }, { advance }] = await Promise.all(['wildlife', 'habitats', 'motion'].map(file))
    const before: Source = { pet, corridor, advance, frames: () => 12 }
    const after: Source = { pet: currentPet, corridor: currentCorridor, advance: currentAdvance, frames: pawFrames }
    return { before, after }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}
