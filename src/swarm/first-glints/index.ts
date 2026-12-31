import type { Game, Item } from '../../game'

// Ordinary floor food and drinks from the opening stock. Golden kopi and
// pavement trails have their own cues and never take the starter slot.
const food = new Set([2, 3, 4, 5, 6, 22, 23, 24, 25, 26, 27, 42, 43, 44, 87, 88, 89, 90, 93, 94, 95, 96])

export function firstGlint(
  g: Pick<Game, 'count' | 'd' | 'indoors' | 'x' | 'z' | 'items' | 'eligible'>,
  inView: (it: Item) => boolean,
) {
  if (g.count >= 5 || g.d >= 4.75) return
  const indoors = g.indoors
  let nearest: Item | undefined
  let best = Math.min(7.7, g.d * 6.6) ** 2
  for (const it of g.items) {
    if (!food.has(it.k) || it.motion || it.lift || it.table || it.pavingY !== undefined || !!it.indoor !== indoors)
      continue
    if (it.s < 0.082 || it.s > 0.6) continue
    const distance = (it.x - g.x) ** 2 + (it.z - g.z) ** 2
    if (distance > best || (distance === best && nearest && it.id >= nearest.id) || !g.eligible(it) || !inView(it))
      continue
    best = distance
    nearest = it
  }
  return nearest
}

export function firstGlintSize(s: number, t: number, steady: boolean, maxRadius: number) {
  // A slow breath, with no off phase and no animation state to carry over.
  const pulse = steady ? 1 : 0.92 + 0.08 * Math.cos((t * 2 * Math.PI) / 2.4)
  return Math.min(0.055 + Math.min(s, 0.24) * 0.17, maxRadius) * pulse
}
