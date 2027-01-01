import { parkFlat } from './park-art'
import { kuti, zeroPoint } from './recess'
import { satay } from './satay'
import { representative, skylinePin, trophy } from './swarm/cargo-tumble/trophies'
import { animalCarrySize } from './swarm/rider-size/scale'
import { keruing, petai, rhododendron, taro } from './forest-art'
import { isAnimal, isLiving, isRider } from './neighbours'
import { dabao, firstKueh } from './kueh'
import * as T from 'three'
import { gold, cream, white, ink, Art } from './art'
import { isSite, souvenirKey } from './districts'
import { isMrt } from './mrt-data'
import { clamp, hash, mulberry } from './geo'
import type { Game } from './game'
import type { Item } from './items'

// A tray from the food centre is the length of a car wheel. Preserve a few
// favourites as little enamel-sized souvenirs once real proportions would
// push them below a pixel. Buildings remain in scale before contact.
export const maxCargo = 86
export function rarity(t: Item) {
  if (isLiving(t.k)) return 6
  if (t.k === -16 || t.k === -12) return 6
  if (t.k === -13) return 5
  if (t.k === -3) return 10
  if (t.id === 'LMarina Bay Sands') return 9
  if (t.k === -2 || t.k === -8 || t.k === -9) return 7
  if (t.k === -10 || t.k === -6 || t.k === 48 || t.k === 19) return 6
  if (isSite(t) || t.k === -7 || t.k === 13 || t.k === 15 || t.k === 2) return 5
  if (isMrt(t) || t.k >= 45 || [1, 5, 6, 11, 17, 18, 22, 24, 43].includes(t.k)) return 4
  if (t.k === -1 || t.k === 16 || t.k === 21 || t.k === 35) return 3
  if ([20, 39, 40, 41, 36, 8].includes(t.k)) return 1
  return 2
}
export function initialSize(t: Item, d: number) {
  if (t.id === 'LMarina Bay Sands') return 0.365
  if (isLiving(t.k)) return clamp((t.s / d) * 1.48, isRider(t.k) ? 0.257 : 0.246, 0.331)
  if (t.k === -16) return 0.356
  if (t.k === -3) return 0.318
  if (t.k === -12) return 0.431
  if (t.k === -15) return clamp((t.s / d) * 1.65, 0.199, 0.323)
  if (t.k === -13) return 0.258
  if (t.k === -9) return 0.477
  if (t.k === -8 || t.k === -10) return 0.365
  if (t.k === -6 || t.k === -7) return 0.275
  if (t.k === -5) return 0.191
  if (t.k === -2) return clamp((t.s / d) * 1.29, skylinePin(t.id) ? 0.246 : 0.175, 0.319)
  if (t.k === -1) return clamp((t.s / d) * 1.3, isSite(t) ? 0.21 : 0.167, 0.32)
  if ([13, 15, 16, 19, 21, 35, 47, 48, 50, 52, 54, 55, 56, 57].includes(t.k))
    return clamp((t.s / d) * 1.68, 0.208, 0.361)
  return clamp((t.s / d) * 1.57, 0.177, 0.337)
}
const flat = new Set([
  ...parkFlat,
  kuti,
  zeroPoint,
  satay,
  93,
  94,
  95,
  96,
  97,
  0,
  1,
  3,
  12,
  22,
  25,
  26,
  28,
  37,
  42,
  43,
  keruing,
  rhododendron,
  taro,
  120,
  123,
  127,
])
const narrow = new Set([petai, 124])
const favorite = new Set([1, 2, 6, 9, 10, 13, 15, 17, 19, 24, 45, 48, -6, -7, -8, -9, -10, -11])
// Limit repetition of signs, trees and railings, without continually
// evicting the small pickups players watched land a second ago.
export function trimCargo(list: T.Object3D[], t: Item, time: number, priority = false): number {
  const family = (a: Item) => {
    if (isRider(a.k)) return 'riders'
    if (a.k === -1) return isSite(a) ? 'CBD' : 'block'
    if (a.k === -2 || a.k === -3) return a.id
    // A full stand of short-haul planes mustn't cost the player their
    // first widebody or superjumbo.
    if (a.k === -16 || a.k === -9 || a.k === -12) return souvenirKey(a)
    return a.k
  }
  const incoming = family(t)
  const cap =
    incoming === 'riders'
      ? 8
      : t.k === 10
        ? 4
        : t.k === -15
          ? 9
          : incoming === 'block'
            ? 17
            : incoming === 'CBD'
              ? 12
              : t.k === -5
                ? 4
                : t.k === 17 || t.k === 18
                  ? 5
                  : t.k === -7
                    ? 4
                    : 3
  let doubles = 0,
    first = -1
  for (let i = 0; i < list.length; i++) {
    const a = list[i].userData.item as Item
    if (family(a) === incoming) {
      doubles++
      if (first < 0 && !representative(list, i)) first = i
    }
  }
  if (doubles >= (t.k === -12 ? 1 : cap)) {
    if (first < 0) return -2
    const data = list[first].userData
    if (
      (time - data.at < 4 || ((isLiving(t.k) || favorite.has(t.k)) && time - data.at < 11)) &&
      !isSite(t) &&
      !priority
    )
      return -2
    return first
  }
  if (list.length < maxCargo) return -1
  let index = -1,
    score = Infinity
  const copies = new Map<string, number>()
  for (const o of list) {
    const key = souvenirKey(o.userData.item)
    copies.set(key, 1 + (copies.get(key) || 0))
  }
  for (let i = 0; i < list.length; i++) {
    const data = list[i].userData,
      a = data.item as Item
    if (a.k === -3 || (a.k === -2 && skylinePin(a.id)) || representative(list, i)) continue
    const age = Math.max(0, time - data.at)
    const same = (copies.get(souvenirKey(a)) ?? 1) > 1
    const value =
      rarity(a) +
      ((favorite.has(a.k) || isLiving(a.k)) && !same ? 4 : 0) +
      (age < 4 ? 4 : 0) +
      (data.reclaimed && age < 12 ? 6 : 0) +
      i * 0.035 +
      (a.k === -1 && !isSite(a) ? 2 : 0) -
      (same ? 3 : 0)
    if (value < score) {
      index = i
      score = value
    }
  }
  return index < 0 ? -2 : index
}

// Keep a permanent patch clear for the face and leave the stem a hinge.
// A seat stays usable through a full revolution and on saved postcards.
export function clearSeat(v: T.Vector3, size: number) {
  const edge = v.x * v.x + 1.6 * v.y * v.y
  if (v.z > 0 && edge < (0.614 + size * 0.52) ** 2) return false
  return v.y < 0.75 || Math.abs(v.x + 0.064) > 0.315 || Math.abs(v.z) > 0.19 + size * 0.53
}
const candidate = new T.Vector3(),
  localAxis = new T.Vector3(),
  ax = new T.Vector3()
const inv = new T.Quaternion(),
  up = new T.Vector3(0, 1, 0)
// A fixed seed gives the same packing on replay. The first candidates aim
// toward the visible shoulder at the end of the pickup's flight, the rest
// keep the shell covered even when dozens of items arrive from one block.
export function landing(
  obj: T.Group,
  shell: T.Group,
  stickers: T.Object3D[],
  t: Item,
  yaw: number,
  vx: number,
  vz: number,
  d: number,
  duration: number,
) {
  const rand = mulberry(hash(t.id) ^ stickers.length)
  inv.copy(shell.quaternion).invert()
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    speed = Math.hypot(vx, vz)
  ax.set(vz, 0, -vx).normalize()
  localAxis.copy(ax).applyQuaternion(inv)
  const n = stickers.length
  const side = n % 2 ? -1 : 1
  const big = rarity(t) >= 5
  // A full peel has very little space left. An additive preference for
  // the visible rim used to bury the newest catch in another rider.
  const alive = isLiving(t.k)
  const shoulder = (n < 9 ? 0.98 : big ? 0.52 : 0.24) / (1 + n * 0.051)
  const samples = alive ? 88 : 40
  let best = -Infinity
  const size = obj.userData.original
  const phi = rand() * Math.PI * 2
  for (let j = 0; j < 12 + samples; j++) {
    const near = j < 12
    if (near) {
      const b = (0.65 + rand() * 0.49) * (j < 7 ? side : -side),
        h = 0.053 + rand() * 0.795
      const rim = 0.12 + 0.36 * rand()
      candidate.set(c * b - s * rim, h, s * b + c * rim).normalize()
      if (speed > 0.001) candidate.applyAxisAngle(ax, (-speed * 2 * duration) / d)
      candidate.applyQuaternion(inv)
    } else {
      const y = 1 - (2 * (j - 11.5)) / samples
      const r = Math.sqrt(1 - y * y)
      const a = phi + 2.39996323 * j
      candidate.set(Math.cos(a) * r, y, Math.sin(a) * r)
    }
    if (!clearSeat(candidate, size)) continue
    let separation = 2.2
    for (const o of stickers) {
      const dir = o.userData.direction as T.Vector3
      const space = o.userData.rider ? (alive ? 1.28 : 1.13) : trophy(o.userData.item?.k) ? 1.16 : 1
      const width = (size + o.userData.original) * space
      const score = (1 - candidate.dot(dir)) / (width * width)
      if (score < separation) separation = score
    }
    // Put a stool in the rolling track rather than at the end of the axle.
    const track = t.k === 8 ? 1 - 0.94 * candidate.dot(localAxis) ** 2 : 1
    const mark = separation * track * (1 + (near ? shoulder : 0) + rand() * 0.007)
    if (mark > best) {
      best = mark
      obj.position.copy(candidate)
    }
  }
  obj.userData.direction = obj.position.clone()
  const long = t.k === -12 || t.k === -8 || t.k === -7 || t.k === 19
  obj.position.multiplyScalar(
    trophy(t.k) || (t.k === -2 && skylinePin(t.id)) ? 0.548 : alive
      ? 0.536
      : narrow.has(t.k) || (t.k >= keruing && t.k <= taro) || t.k === 123
        ? 0.523
        : t.k >= 0 && t.s < 0.4
          ? t.k >= firstKueh && t.k <= dabao
            ? 0.47
            : 0.503
          : t.k === -3
            ? 0.627
            : t.k === -9
              ? 0.597
              : long
                ? 0.563
                : t.k === -15
                  ? 0.55
                  : t.k === -1
                    ? 0.515
                    : 0.531,
  )
  obj.quaternion.setFromUnitVectors(up, obj.userData.direction)
  obj.rotateY(t.yaw + rand() * 0.7)
  const lift =
    t.k === -3 || t.k === -9
      ? 0.55
      : t.k === -12 || t.k === -15
        ? 0.24
        : t.k === -8 || t.k === -7
          ? 0.38
          : t.k === 19 || t.k === 15
            ? 0.2
            : 0.081
  if (narrow.has(t.k)) obj.rotateZ((rand() < 0.5 ? -1 : 1) * (0.42 + rand() * 0.35))
  if (flat.has(t.k)) obj.rotateX((rand() < 0.5 ? -1 : 1) * (0.33 + rand() * 0.39))
  obj.rotateX((rand() - 0.5) * lift * 2)
  obj.rotateZ((rand() > 0.5 ? 1 : -1) * lift * (0.35 + rand() * 0.65))
}

export function positionCargo(list: T.Object3D[], d: number, winning: boolean, game?: Game) {
  const impact = game ? game.elapsed - game.lastHit : 10
  const bump = game && impact < 0.455 ? Math.sin(impact * 34) * Math.exp(-impact * 8.6) * game.hitPower : 0
  const load = game?.traction
  const launch = load && game ? load.compress(game.elapsed) : 0
  const shake =
    game && !game.steady && !winning
      ? Math.min(0.18, Math.abs(bump * 0.12 + launch * 0.16) + load!.brake * 0.045)
      : 0
  for (const o of list) {
    const a = o.userData,
      it = a.item as Item
    if (a.flying || (it.id === 'LMarina Bay Sands' && a.finalRot && !a.released)) {
      o.visible = true
      continue
    }
    if (winning && it.k === -3) {
      o.visible = true
      continue
    }
    // The distance from the floor is handled by the support solver.
    // Keep the same mesh at full size throughout a complete revolution.
    o.visible = true
    if (!a.seat) a.seat = o.position.clone()
    const spring = shake ? shake * (0.44 + 0.55 * Math.sin(a.direction.x * 4.3 + a.direction.z * 3)) : 0
    // A wrapper, kopi or kueh must stay nestled among spikes during
    // the little loads and rebounds, even with a sparse first layer.
    const small = it.k >= 0 && it.s < 0.4
    o.position.copy(a.seat).multiplyScalar(1 + (small ? Math.min(0.055, spring) : spring))
    // Keep the saved scale as the seat reservation, separate from the drawn scale.
    if (isAnimal(it.k)) {
      o.scale.setScalar(animalCarrySize(it.s, d))
      continue
    }
    const base =
      it.k === -3
        ? 0.271
        : it.id === 'LMarina Bay Sands'
          ? 0.396
          : it.k === -12
            ? 0.294
            : it.k === -9
              ? 0.395
              : it.k === -8
                ? 0.286
                : it.k === -2
                  ? skylinePin(it.id) ? 0.246 : 0.192
                  : it.k === 19
                    ? 0.222
                    : it.k === -1
                      ? isSite(it)
                        ? 0.211
                        : 0.191
                      : isRider(it.k)
                        ? 0.214
                        : favorite.has(it.k)
                          ? 0.211
                          : 0.165
    const shrink = Math.min(1, a.d / d) ** 0.114
    const size = Math.max(trophy(it.k) ? 0.262 : base, a.original * shrink)
    o.scale.setScalar(size)
  }
}

// Small independent models keep thousands of market details and stall
// lettering from being redrawn on every turn of the fruit.
let marketModel: T.BufferGeometry | undefined, estateModel: T.BufferGeometry | undefined
export function homeModel(market: boolean) {
  if (market && marketModel) return marketModel
  if (!market && estateModel) return estateModel
  const a = new Art()
  if (market) {
    a.cyl(0xe9b186, 0, 0.08, 0, 0.91, 0.16, 0.82)
    a.cyl(0x256476, 0, 0.115, 0, 0.926, 0.054, 0.84)
    a.cyl(cream, 0, 0.176, 0, 0.962, 0.065, 0.886)
    a.cyl(0xd3462c, 0, 0.204, 0, 0.978, 0.017, 0.901)
    a.cyl(0x72978e, 0, 0.216, 0, 0.96, 0.008, 0.888)
    a.cyl(gold, 0, 0.24, 0, 0.342, 0.046, 0.326)
    for (let j = 0; j < 20; j++) {
      const t = (Math.PI * 2 * j) / 20
      a.box(white, 0.46 * Math.cos(t), 0.075, 0.415 * Math.sin(t), 0.025, 0.15, 0.031, -t)
    }
    marketModel = a.geo()
    return marketModel
  }
  a.box(cream, 0, 0.127, 0, 0.932, 0.254, 0.357)
  for (const x of [-0.465, 0.465]) a.cyl(cream, x, 0.125, 0, 0.11, 0.25, 0.356)
  for (let i = 0; i < 3; i++) {
    const y = i * 0.078 + 0.052
    for (const s of [-1, 1])
      for (let j = -5; j <= 5; j++) {
        a.box(ink, 0.079 * j, y, 0.182 * s, 0.064, 0.05, 0.007)
        a.box(white, 0.079 * j, y - 0.033, 0.199 * s, 0.081, 0.013, 0.065)
      }
  }
  a.box(0xb46139, 0, 0.257, 0, 0.937, 0.024, 0.353)
  a.box(white, 0, 0.28, 0, 0.25, 0.066, 0.162)
  estateModel = a.geo()
  return estateModel
}
