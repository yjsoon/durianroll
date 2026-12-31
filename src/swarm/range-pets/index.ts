import * as T from 'three'
import { distantAnimal } from '../../crowd'
import type { Item } from '../../items'
import { tau } from '../../motion'
import { corgi, hen, isBird, isCat, rooster, villageDog } from '../../neighbours'

// Poses for the single-instance models past the 12 m switch.
// Dogs and cats use the first three, birds all four.
export const stand = 0, left = 1, right = 2, peck = 3
export const ranges = (k: number) => isCat(k) || isBird(k) || k === villageDog || k === corgi

// Two footfalls per stride with the legs passing between them. The beats
// match the near gait, so a pet keeps its leading foot across the switch.
const beats = [stand, left, stand, right]
export function rangePose({ k, motion }: Item) {
  if (!motion || !ranges(k)) return stand
  if (isBird(k) && (motion.peck ?? 0) > 0.5) return peck
  // An idle pet's phase trembles in place. Don't let it shuffle its feet.
  if (motion.velocity <= motion.speed * 0.1) return stand
  return beats[((Math.round((motion.phase / tau) * 4) % 4) + 4) % 4]
}

const poses = new Map<number, T.BufferGeometry[]>()
const v = new T.Vector3(), z = new T.Vector3(0, 0, 1)
const hips = new T.Vector3(0, 0.2, 0), neck = new T.Vector3(0.16, 0.42, 0)

// Deform the existing far model, so its triangles, colours and markings stay.
// Only the soles of the leg boxes lie at ground level.
export function rangeAnimal(k: number, pose: number) {
  let set = poses.get(k)
  if (!set) poses.set(k, (set = [distantAnimal(k)]))
  if (set[pose]) return set[pose]
  const base = set[0], bird = isBird(k)
  const geo = new T.BufferGeometry()
  for (const [key, value] of Object.entries(base.attributes)) geo.setAttribute(key, value)
  geo.setIndex(base.getIndex())
  geo.userData = { ...base.userData }
  const p = base.attributes.position.clone()
  const n = pose === peck ? base.attributes.normal.clone() : undefined
  const chicken = k === hen || k === rooster, bow = chicken ? 0.88 : 0.62
  const step = pose === left ? 1 : -1
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const sole = v.y < 0.02
    if (n) {
      if (sole) continue
      // Bow from the hips, with the head turning further at the neck.
      // A chicken's breast and skull overlap, so it tips in one piece.
      const nod = !chicken && v.x > 0.12 && v.y > 0.44 ? 0.7 : 0
      v.sub(neck).applyAxisAngle(z, -nod).add(neck)
      v.sub(hips).applyAxisAngle(z, -bow).add(hips)
      p.setXYZ(i, v.x, v.y, v.z)
      v.fromBufferAttribute(n, i).applyAxisAngle(z, -nod - bow)
      n.setXYZ(i, v.x, v.y, v.z)
      continue
    } else if (sole) {
      // Twist each slab of legs: one side reaches as the other pushes off.
      const side = Math.sign(v.z) * (bird || v.x < 0 ? 1 : -1)
      v.x += step * side * (bird ? 0.1 : k === corgi ? 0.09 : 0.125)
    } else {
      // Rock over the planted feet, which reads from ahead and behind too.
      v.z += step * v.y * 0.13
      if (v.x < -0.3) v.z -= step * (bird ? 0.03 : 0.12)
      else if (bird && !chicken && v.x > 0.12 && v.y > 0.44) v.x += 0.045
    }
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geo.setAttribute('position', p)
  if (n) geo.setAttribute('normal', n)
  return (set[pose] = geo)
}
