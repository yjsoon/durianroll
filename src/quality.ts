// How much of the picture this device can afford. Only drawing reads it. The
// pickups, crowds, contacts and clocks are the same on every device, so a
// slow machine plays the same roll and the same time trial.
const levels = [
  { shadows: true, antialias: true, sharp: 1.7, blunt: 0.72, walkers: 9, near: 8, canopy: 0.145, hud: 0.08, fleck: 1 },
  { shadows: false, antialias: true, sharp: 1.25, blunt: 0.6, walkers: 4, near: 6, canopy: 0.3, hud: 0.12, fleck: 1.5 },
  { shadows: false, antialias: false, sharp: 1, blunt: 0.5, walkers: 2, near: 4, canopy: 0.4, hud: 0.2, fleck: 2 },
]
export const lowest = levels.length - 1
/**
 * The pixel ratio opens at up to `sharp`, and slow frames can lower it to
 * `blunt`. The nearest `walkers`, and everyone within `near` metres, get their
 * full model. The treetops around a large roll and the HUD catch up every
 * `canopy` and `hud` seconds. Without WebGL, things smaller than `fleck` times
 * the usual limit are left out.
 */
export let quality = levels[0]
export let detail = 0
export function setQuality(n: number) {
  detail = Math.max(0, Math.min(lowest, n))
  quality = levels[detail]
}

// The last visit is the best evidence. Before one, only assume the worst of a
// device that reports few cores and little memory. Safari reports neither, and
// a wrong guess either way is put right while playing.
export function firstDetail(saved: string | null, device: { hardwareConcurrency?: number; deviceMemory?: number }) {
  if (saved && /^[0-2]$/.test(saved)) return +saved
  return (device.hardwareConcurrency ?? 8) <= 4 && (device.deviceMemory ?? 8) <= 4 ? 1 : 0
}
