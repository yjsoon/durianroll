import { corgi, villageDog } from '../../neighbours'

// A trot driven by distance, in model units (one unit is the dog's item span).
// `stride` is the ground covered in one leg cycle and `duty` the share of the
// cycle a paw stays down. A planted paw travels back under the body by exactly
// the distance the body moves forward, so it stays where it landed. Both pairs
// are briefly off the ground between steps: that buys a longer stride without
// the rear paw landing on the front paw ahead of it.
const duty = 0.42
const special = { stride: 0.6, lift: 0.076 }
const welsh = { stride: 0.58, lift: 0.052 }
const tau = 2 * Math.PI

export const isDog = (k: number) => k === villageDog || k === corgi
export const stride = (k: number) => (k === corgi ? welsh : special).stride
// Baked poses per cycle. A held pose lets a planted paw creep one frame of
// travel before the next pose pulls it back, so dogs get more than the usual 12.
export const pawFrames = (k: number) => (isDog(k) ? 16 : 12)

// Fore-aft offset and height of one paw. `step` is the leg's own clock: the
// paw is mid-stance at pi and highest at 0, as in the gait this replaces.
export function paw(short: boolean, step: number): [number, number] {
  const { stride, lift } = short ? welsh : special
  const u = (((step / tau) % 1) + 1) % 1 // 0.5 at mid-stance
  const down = Math.abs(u - 0.5) * 2
  if (down <= duty) return [stride * (0.5 - u), 0]
  // Swing forward on a Hermite curve that leaves and meets the ground at the
  // ground's own speed, so the paw neither scuffs nor stabs.
  const w = (((u + 0.5) % 1) - duty / 2) / (1 - duty)
  const reach = stride * duty * (-2 * w * w * w + 3 * w * w - 0.5)
  const carry = stride * (1 - duty) * (2 * w * w * w - 3 * w * w + w)
  return [reach - carry, lift * Math.sin(Math.PI * w) ** 2]
}

// Metres the paws have covered after `total` metres of the patrol clock. The
// clock runs at full speed through the eased stop at each end of a path, where
// the body covers `easing` less ground and then pivots half a turn on the spot.
// Pivoting walks each paw round an arc of `radius`.
export function pawTravel(
  total: number,
  len: number,
  easing: number,
  f: number,
  going: boolean,
  corner: number,
  radius: number,
) {
  const legs = Math.floor(total / len)
  const swing = (1 - corner) ** 2 * 0.5
  const turned = total - legs * len < len * 0.5 ? 0.5 - swing : 0.5 + swing
  const run = (going ? f : len - f) - easing * 0.5
  return legs * (len - easing) + run + (legs + turned) * Math.PI * radius
}
