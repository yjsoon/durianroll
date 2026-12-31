import * as T from 'three'
import { hash } from './geo'
import { dress, wardrobe } from './crowd'
import { animal } from './animals'
import { walker } from './people'
import { isRider, isBird, firstRider, macaque, corgi } from './neighbours'
import type { Game } from './game'
import { gestureFrame, gesturePose } from './swarm/hitchhikers/gestures'

// Riders share discrete articulated poses. Moving feet, tails and wings
// must use the same geometry for drawing and ground support. The mesh
// keeps its seat and orientation, including after a save and a reload.
const frames = 18
const cache = new Map<number, T.BufferGeometry>()
export function riderPose(k: number, frame: number, gesture = false) {
  const key = (k * frames + frame) * 2 + Number(gesture)
  let geometry = cache.get(key)
  if (geometry) return geometry
  const t = (frame * 2 * Math.PI) / frames
  geometry = gesture
    ? gesturePose(k, (2 * frame) / (frames - 1) - 1)
    : isRider(k)
      ? walker(k - firstRider, t, false, true)
      : animal(k, t, true)
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  cache.set(key, geometry)
  return geometry
}
export function joinRide(piece: T.Group, id: string, k: number) {
  const seed = hash(id)
  const speed = isRider(k) ? 1.09 : isBird(k) ? 1.48 : k === macaque ? 1.17 : k === corgi ? 0.96 : 0.79
  piece.userData.rider = {
    k,
    clothes: isRider(k) ? wardrobe(id) : 0,
    phase: (seed % 997) / 997,
    rate: speed * (0.86 + ((seed >>> 12) % 57) / 184),
    frame: -1,
  }
}
export function animateRiders(pieces: T.Object3D[], time: number, game?: Game) {
  for (const piece of pieces) {
    const ride = piece.userData.rider
    if (!ride || !piece.visible || !piece.scale.x || piece.parent?.visible === false) continue
    const mesh = piece.children[0] as T.Mesh
    if (!mesh.visible) continue
    const sample = game && gestureFrame(piece, game, frames)
    const gesture = sample !== undefined
    const frame = sample ?? Math.floor(((game?.steady ? 0 : time) * ride.rate + ride.phase) * frames) % frames
    if (frame === ride.frame && gesture === ride.gesture) continue
    ride.frame = frame
    ride.gesture = gesture
    mesh.geometry = dress(riderPose(ride.k, frame, gesture), ride.k - firstRider, ride.clothes)
  }
}
