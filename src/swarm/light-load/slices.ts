import type { Forest } from '../../aerial'

// The canopy is 3 MB of JSON. Unpacking it from one worker message holds
// the main thread for a whole frame or more, which nobody saw on the
// loading screen but everybody would see mid-roll. Send it in slices.
type Part = Partial<Forest>
export function slices(forest: Forest, rows = 4096) {
  const parts: Part[] = [{ coast: forest.coast }]
  for (const key of ['canopy', 'street'] as const)
    for (let i = 0; i < forest[key].length; i += rows) parts.push({ [key]: forest[key].slice(i, i + rows) })
  return parts
}
export function gather(forest: Forest, part: Part) {
  if (part.coast) forest.coast = part.coast
  for (const key of ['canopy', 'street'] as const) for (const row of part[key] ?? []) forest[key].push(row)
}
