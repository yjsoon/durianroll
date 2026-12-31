// The two tower pockets the survey found, as short routes. Each starts a few
// seconds before the durian went in on its surveyed run, with the same size,
// heading and banked growth, and holds the stick forward. After `settle`
// seconds the player tries every escape input in turn.
//
//   node --import tsx tools/swarm/street-stalls/pocket.ts [kim-tian|lower-delta] [out dir]
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { play, type Controls } from '../../play-route/route'
import { escapes, escapeSeconds, wading } from './survey'

export const pockets = {
  // Blk 126A and 126C Kim Tian Road and The Regency at Tiong Bahru.
  'kim-tian': { x: -2908, z: 272.81, yaw: -2.3632, d: 53.99, bank: 14.02, settle: 12 },
  // Blk 19, 20 and 21 between Lower Delta Road and Tiong Bahru Road.
  'lower-delta': { x: -3304.51, z: -19.26, yaw: -1.9088, d: 38.6, bank: 6.94, settle: 16 },
}
export type Pocket = keyof typeof pockets

export async function enter(name: Pocket, shots?: (frame: number, image: Buffer) => void) {
  const { bank, settle, ...start } = pockets[name]
  const hz = 30
  const path: [number, number, number][] = []
  // Where the durian was when the escapes began, and how far each got it.
  let stop: { x: number; z: number; d: number } | undefined
  const moved: Record<string, number> = {}
  let waded = 0
  const run = await play({
    start,
    hz,
    seconds: settle + escapes.length * escapeSeconds,
    enter: ({ game }) => {
      game.bank = bank
    },
    controls({ game, time, frame }): Controls {
      waded = wading(game)
      if (frame % 3 === 0) path.push([+game.x.toFixed(2), +game.z.toFixed(2), +game.d.toFixed(2)])
      if (time < settle) return { forward: 1 }
      stop ??= { x: game.x, z: game.z, d: game.d }
      const i = Math.min(escapes.length - 1, Math.floor((time - settle) / escapeSeconds))
      moved[escapes[i][0]] = +Math.hypot(game.x - stop.x, game.z - stop.z).toFixed(3)
      return escapes[i][1]
    },
    capture: ({ frame }) => !!shots && (frame === hz * 6 || frame === hz * settle),
    png: ({ frame }, image) => shots!(frame, image),
  })
  const end = run.trace.at(-1)!
  const first = run.trace[0]
  return {
    name,
    // Furthest the eight escapes carried the durian from where it stopped.
    escaped: Math.max(...Object.values(moved)),
    moved,
    stop: stop!,
    end: { x: end.x, z: end.z, d: end.d },
    travelled: Math.hypot(end.x - first.x, end.z - first.z),
    waded,
    stalls: run.stalls,
    updateMs: run.updateMs,
    path,
  }
}

if (process.argv[1]?.endsWith('pocket.ts')) {
  const name = (process.argv[2] ?? 'kim-tian') as Pocket
  const out = process.argv[3]
  if (out) mkdirSync(out, { recursive: true })
  const result = await enter(
    name,
    out ? (frame, image) => writeFileSync(join(out, name + '-' + frame + '.png'), image) : undefined,
  )
  if (out) writeFileSync(join(out, name + '.json'), JSON.stringify(result))
  const { path, ...summary } = result
  console.log(JSON.stringify(summary))
}
