import * as T from 'three'
import type { Game } from '../../game'
import { clamp, smooth } from '../../geo'
import { isCat, isRider, mynah, corgi, villageDog, macaque, firstRider } from '../../neighbours'
import { walker } from '../../people'
import { animal } from '../../animals'
import { bird, monkey, pet } from '../../wildlife'

const orientation = new T.Quaternion(), up = new T.Vector3()

// Sample an arc from brace to reach, rather than advancing a running
// animation faster and faster. A redraw at the same clock needs no history.
export function gestureFrame(piece: T.Object3D, game: Game, frames: number) {
  const { k, phase, rate } = piece.userData.rider
  if (!(isRider(k) || isCat(k) || k === mynah || k === macaque || k === corgi || k === villageDog))
    return undefined
  if (game.steady) return Math.round((0.41 + phase * 0.18) * (frames - 1))

  // Project world up onto the model axes, including its individual seat
  // and the changing orientation of a catch in flight. Ignore fruit squash.
  orientation.copy(piece.quaternion)
  if (piece.parent) orientation.premultiply(piece.parent.quaternion)
  up.set(0, 1, 0).applyQuaternion(orientation.invert())
  const spin = smooth(0, 2, game.traction.speed)
  const wave = Math.sin(2 * Math.PI * (game.streetTime * rate * 0.62 + phase))
  const age = game.elapsed - game.lastHit
  const bump = age >= 0 && age < 0.46
    ? game.hitPower * smooth(0, 0.09, age) * smooth(0.46, 0.1, age)
    : 0
  const amplitude = game.waterContact ? 0.72 : 0.2 + spin * 0.52
  const balance = 0.36 * up.y + 0.14 * up.x - 0.12 * up.z
  const startle = isCat(k) || k === mynah ? 1 : -1
  const reach = balance + amplitude * wave + startle * bump * 0.86
  return Math.round(clamp(0.5 + reach * 0.5, 0, 1) * (frames - 1))
}

// One shared, coloured mesh per sample. Keep the original wardrobe, limb
// pivots and winding so the support solver can use the exact drawn vertices.
export function gesturePose(k: number, reach: number) {
  const angle = reach * 1.48
  if (isRider(k)) return walker(k - firstRider, angle, false, true)
  if (isCat(k)) return animal(k, angle, true)
  if (k === mynah) return bird(k, angle, true, 0, 0.54 + 0.46 * reach)
  if (k === macaque) return monkey(angle, true)
  return pet(k, angle, true)
}
