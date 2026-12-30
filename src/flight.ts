import * as T from 'three'
import { hash, smooth, clamp } from './geo'
import { civicByName } from './districts'
import { bridgeSite } from './bridge-sites'
import { malls } from './malls'
import { cbd } from './cbd'
import type { Item } from './items'

const up = new T.Vector3(0, 1, 0)
const position = new T.Vector3(),
  direction = new T.Vector3(),
  q = new T.Quaternion(),
  local = new T.Quaternion()
const cameraToShell = new T.Quaternion(),
  inv = new T.Quaternion()
const landingQ = new T.Quaternion(),
  euler = new T.Euler()
const inHead = new T.Quaternion(),
  projected = new T.Vector3()
const arch = new T.Vector3(),
  start = new T.Vector3()

const kUp = new T.Vector3(0, 1, 0)
const pi = Math.PI
export type Flight = {
  obj: T.Group
  from: T.Vector3
  time: number
  to: T.Vector3
  orient: T.Quaternion
  duration: number
  initial: number
  highlight: boolean
  hero: boolean
  island: boolean
  carriage: boolean
  side: number
  yaw: number
}
function faceOf(t: Item) {
  if (t.k === 61) return bridgeSite(t)?.angle ?? -0.32
  if (t.id === 'LMarina Bay Sands') return -1.12
  if (t.k === -1) return cbd.get(t.idx!)?.angle ?? malls.get(t.idx!)?.yaw ?? -0.32
  if (t.k === -2) return civicByName.get(t.name)?.angle ?? -0.456
  if (t.k === -9) return -0.62
  if (t.k === -7 || t.k === -8) return -0.42
  return -0.37
}
export function makeFlight(
  obj: T.Group,
  t: Item,
  from: T.Vector3,
  d: number,
  duration: number,
  highlight: boolean,
): Flight {
  const hero = t.id === 'LMarina Bay Sands'
  const island = t.k === -3,
    carriage = t.k === -8 || t.k === -9 || t.k === -12 || t.k === 19
  const triage = highlight || hero || island
  const side = hero ? -1 : island ? 1 : carriage ? 1 : hash(t.id) & 4 ? 1 : -1
  return {
    obj,
    from,
    time: 0,
    to: obj.position.clone(),
    orient: obj.quaternion.clone(),
    duration: triage ? (island ? 1.48 : hero ? 2.15 : carriage ? 1.81 : 1.54) : duration,
    initial: Math.min(island ? 1.85 : 0.5, t.s / d),
    hero,
    island,
    carriage,
    highlight: triage,
    side,
    yaw: faceOf(t),
  }
}
export function placeFlights(
  flights: Flight[],
  shell: T.Group,
  camera: T.Camera,
  head: T.Object3D,
  dt: number,
  clock: number,
  won: boolean,
) {
  inv.copy(shell.quaternion).invert()
  cameraToShell.copy(inv).multiply(camera.quaternion)
  inHead.copy(head.quaternion).invert()
  for (let i = flights.length - 1; i >= 0; i--) {
    const m = flights[i],
      { obj, to, from, orient, hero, island, side } = m
    if (!obj.parent || (won && !hero)) {
      obj.userData.flying = false
      if (!won || !island) {
        obj.position.copy(to)
        obj.quaternion.copy(orient)
      }
      flights.splice(i, 1)
      continue
    }
    const p = clamp((m.time += dt) / m.duration, 0, 1)
    start.copy(from).sub(shell.position).divideScalar(shell.scale.x).applyQuaternion(inv)
    const size = obj.userData.original
    if (!m.highlight) {
      // A short outward flick keeps the object outside the peel as it comes
      // around the silhouette. It lands on the physical rolling shell.
      const f = 1 - (1 - p) ** 2
      const hop = Math.sin(pi * p)
      position.copy(start).lerp(to, f)
      arch.set(side * 0.324, 0.686, 0.135).applyQuaternion(cameraToShell)
      position.addScaledVector(arch, hop)
      if (position.lengthSq() < 0.307 && p > 0.095) position.setLength(0.555)
      obj.position.copy(position)
      obj.quaternion.copy(inv).slerp(orient, f)
      obj.scale.setScalar(T.MathUtils.lerp(m.initial, size, Math.sqrt(f)) * (1 + 0.465 * hop))
    } else {
      // Show the miniature in a clear three-quarter view at shoulder height,
      // then let it find its seat on the rotating rind. Keep Sands on the
      // crown as a trophy during the island run.
      const rise = smooth(0, 0.37, p),
        join = hero ? 0 : smooth(0.61, 1, p)
      const leap = Math.sin(pi * rise)
      const bounce = 0.035 * Math.sin(13 * clock + side) * Math.sin(pi * rise)
      const rock = hero ? Math.sin(clock * 2.91) : Math.cos(p * pi * 2)
      const radius = hero ? (won ? 0.616 : 0.584) : island ? 0.72 : 0.637
      const angle = hero ? (won ? 1.055 : 0.56) + rock * 0.043 : island ? 0.792 : 0.941 + rock * 0.055
      position.set(side * radius * Math.sin(angle), radius * Math.cos(angle) + bounce, 0.127)
      position.applyQuaternion(cameraToShell)
      direction.copy(position).lerp(to, join)
      // Prefer the outside arc if the shell rotated to the far side.
      if (join > 0 && join < 1) {
        direction.addScaledVector(arch.copy(up).applyQuaternion(cameraToShell), 0.147 * Math.sin(join * pi))
        direction.setLength(T.MathUtils.lerp(position.length(), to.length(), join))
      }
      arch.set(side * 0.39, island ? 0.79 : 0.66, 0.135).applyQuaternion(cameraToShell)
      obj.position.copy(start).lerp(direction, rise).addScaledVector(arch, leap)
      const spin = hero ? 0.43 + rock * 0.046 : island ? -0.23 + 0.26 * rock : -side * 0.48
      euler.set(island ? 1.224 + 0.16 * rock : 0.246, m.yaw + rock * 0.072, spin, 'ZXY')
      q.setFromEuler(euler).premultiply(cameraToShell)
      landingQ.copy(inv)
      if (island) landingQ.multiply(local.setFromAxisAngle(kUp, 0.18 * leap))
      obj.quaternion.copy(landingQ).slerp(q, rise).slerp(orient, join)
      const large = hero ? (won ? 0.346 : 0.489) + rock * 0.013 : island ? 0.419 : m.carriage ? 0.487 : 0.371
      const scale = T.MathUtils.lerp(m.initial, large, Math.sqrt(rise))
      obj.scale.setScalar(T.MathUtils.lerp(scale, size, join) * (1 + 0.165 * leap))
    }
    // The shell and the expression yaw separately. Bend a crossing arc
    // around the cheeks in face space and tuck it under the peel if the
    // rotating landing point is directly behind the eyes.
    projected.copy(obj.position).applyQuaternion(inHead)
    if (projected.z > 0.15 && !hero) {
      const edge = Math.hypot(projected.x, 1.27 * projected.y)
      const distance = 0.328 + 0.55 * obj.scale.x
      if (edge < distance) {
        const join = smooth(0.77, 1, p)
        const ahead = smooth(0.15, 0.335, projected.z)
        const push = ahead * (1 - join) * (distance - edge)
        const dx = projected.x + side * 0.048,
          dy = projected.y * 1.27 + 0.099
        const adjust = push / Math.max(0.056, Math.hypot(dx, dy))
        projected.x += dx * adjust
        projected.y += (dy * adjust) / 1.27
        obj.position.copy(projected).applyQuaternion(head.quaternion)
        obj.scale.multiplyScalar(1 - ahead * join * (1 - smooth(0.264, 0.445, edge)))
      }
    }
    if (p >= 1 && !hero) {
      obj.position.copy(to)
      obj.quaternion.copy(orient)
      obj.userData.flying = false
      flights.splice(i, 1)
    }
  }
}
