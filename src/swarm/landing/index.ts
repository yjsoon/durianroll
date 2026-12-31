// A start that is known before the map loads can wait for its own street
// tile. The market, and any start on its two tiles, keep the original load.
export type Spot = { x: number; z: number; d?: number }
export type Landing = { x: number; z: number; key: string }

export const home = ['-2_0', '-2_-1']
export const tile = (p: Spot) => Math.floor(p.x / 2048) + '_' + Math.floor(p.z / 2048)

// Launch jumps to `here` only when its tile exists. Below 56 m the direct
// request asks for exactly the files that jump would, so nothing is added.
export function direct(here: Spot | undefined, chunks: readonly string[]): Landing | undefined {
  if (!here || !Number.isFinite(here.x + here.z) || !((here.d ?? 0.6) < 56)) return
  const key = tile(here)
  if (home.includes(key) || !chunks.includes(key)) return
  return { x: here.x, z: here.z, key }
}
