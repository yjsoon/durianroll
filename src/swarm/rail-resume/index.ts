import type { Game } from '../../game'

// One optional key in save version 4. It holds only the two pieces of
// street state that a timetable and the taken IDs cannot reconstruct:
// a train's current brake pulse with its pickup spacing, and whether the
// Seng Poh crossing file left or waited in the current signal cycle.
type TrainSave = [id: string, braked: number, release: number]
type FileSave = [cycle: number, reverse: boolean, held: boolean | null]
export type Resume = { rail?: TrainSave[]; lunch?: FileSave }

export type Crossing = { cycle: number; reverse: boolean; held?: boolean }

// The file belongs to the roll, not to six streamed walkers. Eviction and
// a reload rebuild the walkers; both find the same commitment here.
const files = new WeakMap<object, Crossing>()
export function crossing(roll: object) {
  let file = files.get(roll)
  if (!file) files.set(roll, (file = { cycle: NaN, reverse: false }))
  return file
}

const signal = 28, brake = 3, spacing = 0.24
const trainId = (g: Game, set: number) => g.mrt!.trains[set].cars[0].id.slice(3, -2)

export function saveResume(g: Game): Resume | undefined {
  const time = g.streetTime
  const rail: TrainSave[] = []
  for (const [set, t] of g.mrt?.trains.entries() ?? [])
    if (time < t.braked + brake || time < t.release) rail.push([trainId(g, set), t.braked, t.release])
  const file = files.get(g)
  const out: Resume = {}
  if (rail.length) out.rail = rail
  if (file && file.cycle >= Math.floor(time / signal) - 1) out.lunch = [file.cycle, file.reverse, file.held ?? null]
  if (out.rail || out.lunch) return out
}

// Call after the street clock and inventory are back. Entries that the
// restored clock has outlived, or could not have produced, are ignored.
export function restoreResume(g: Game, saved: unknown) {
  if (!saved || typeof saved !== 'object') return
  const { rail, lunch } = saved as { rail?: unknown; lunch?: unknown }
  const time = g.streetTime
  if (Array.isArray(rail) && g.mrt)
    for (const entry of rail.slice(0, 16)) {
      if (!Array.isArray(entry)) continue
      const [id, braked, release] = entry
      const set = typeof id === 'string' ? g.mrt.byId.get('mC:' + id + ':0')?.set : undefined
      if (
        set === undefined ||
        !Number.isFinite(braked) ||
        !Number.isFinite(release) ||
        braked > time ||
        release < braked ||
        release > time + spacing ||
        (time >= braked + brake && time >= release)
      )
        continue
      const train = g.mrt.trains[set]
      train.braked = braked
      train.release = release
    }
  if (Array.isArray(lunch)) {
    const [cycle, reverse, held] = lunch
    const now = Math.floor(time / signal)
    if (
      Number.isInteger(cycle) &&
      cycle >= 0 &&
      cycle <= now &&
      cycle >= now - 1 &&
      typeof reverse === 'boolean' &&
      (held === null || typeof held === 'boolean')
    )
      files.set(g, { cycle, reverse, held: held ?? undefined })
  }
}
