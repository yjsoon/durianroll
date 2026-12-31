import tags from './walkways.json'

// Index into the existing compact map. Adding a property leaves all of
// the tuple offsets unchanged, including cached and saved street IDs.
export type Street = [number, string, number[]] & { foot?: number }
const source: Record<string, number[][]> = tags
export function walkways(key: string, roads: Street[]) {
  const rows = source[key]
  if (rows)
    for (const [i, , style] of rows) {
      if (roads[i]) roads[i].foot = style
    }
}
// These spans already have a physical elevated model. The pavement at
// water level would interrupt a swimming durian's wake under the bridge.
export const aboveWater = (road: Street) => road.foot === 6
