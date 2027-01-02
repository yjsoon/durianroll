import { festive } from './festive'
import { Body, type P } from './coachwork'
import { messTray, bookOutFerry, tekongItems, tekongModel } from './tekong'
import { gasing, zeroPoint, recessItems, recessModel } from './recess'
import { ketupat, satayCart, satayItems, satayModel } from './satay'
import { stoolStack, stackSpec, stackModel } from './breakfast-lane'
import { limeModel, limeSpec } from './swarm/wok-hei/food'
import { farPlate, kayaSet } from './swarm/kaya-set'
import { beachItem, beachItems, beachModel } from './beach-finds'
import { crabModel, sandCrab, sandCrabSpec } from './sand-crab'
import { dabao, takeaway, giftBox, kueh, firstKueh, pastries } from './kueh'
import { produce, pomelo, pineapple, melon, mandarin, wholeFruit } from './fruit'
import { outside, yardModel } from './playground'
import { bayItem, bayItems, bayModel } from './bay-souvenirs'
import { parkItems, parkItem, parkModel } from './park-art'
import { pavementItems, pavementItem, pavementModel } from './crumb-art'
import { erp } from './erp'
import { erpModel } from './erp-art'
import { cornerArt, cornerSpecs } from './corner-art'
import { oldTree } from './fig'
import { rainCanopy } from './park-canopy'
import { heritageTree, heritageHeight } from './heritage'
import { poleModel, bridgeModel, streetSpecs } from './crossings'
import { beacon, crossing, signal, overhead } from './wayfinding'
import { iceCreamCart } from './swarm/roadside-kiosk/cart'
import { household, householdModel } from './estate'
import { signGeometry } from './signs'
import { hawkerFood } from './kopitiam'
import { shelter } from './shelter'
import { trolley } from './swarm/tray-art/trolley'
import { busBody } from './bus-body'
import { vehicle, roadModel } from './vehicles'
import { moreCars, roadVehicle } from './fleet'
import { snack } from './snacks'
import { flora, forestModel, keruing, trailMarker, giantTaro, giantTaroSpec } from './forest-art'
import { animal } from './animals'
import { walker } from './people'
import { neighbours, wildlife, isRider, isAnimal, firstRider, tuxedo } from './neighbours'
import { husk } from './durian'
import * as T from 'three'
import { Art, white, cream, gold, red, ink, teal, gem, cone, palmTree } from './art'
export const specs = [
  ['Sweet wrapper', 0.064, 'Don’t litter lah!'],
  ['Chope tissue', 0.105, 'Seat taken!'],
  ['Kopi peng', 0.14, 'Kopi, gao gao!'],
  ['Curry puff', 0.125, 'Still hot sia!'],
  ['Drink can', 0.13, 'Shiok ah!'],
  ['Dragon fruit', 0.16, 'Pink power!'],
  ['Durian', 0.27, 'Eh, my cousin!'],
  ['Traffic cone', 0.44, 'Can pass already!'],
  ['Kopitiam stool', 0.46, 'Sit first lah.'],
  ['Community cat', 0.58, 'Meow leh!'],
  ['Otter', 0.85, 'Whole family coming!'],
  ['Auntie’s trolley', 1.02, 'Going market!'],
  ['Hawker table', 1.2, 'Table for ten!'],
  ['Shared bike', 1.76, 'Park properly hor!'],
  ['Market parasol', 2.45, 'Got shade!'],
  ['Taxi', 4.5, 'On call!'],
  ['Hatchback', 3.95, 'COE very ex!'],
  ['Palm', 6.6, 'So tropical!'],
  ['Rain tree', 9, 'Garden city!'],
  ['Double-decker', 12, 'Move in please!'],
  ['Street lamp', 8, 'Lights out!'],
  ['Market van', 5.2, 'Fresh delivery!'],
  ['Chicken rice', 0.25, 'More chilli please!'],
  ['Laksa', 0.19, 'Add hum, can?'],
  ['Bandung', 0.145, 'Pink and icy!'],
  ['Kaya toast', 0.21, 'Extra butter!'],
  ['Dim sum', 0.18, 'Last basket!'],
  ['Sugarcane juice', 0.15, 'With lemon!'],
  ['Food tray', 0.39, 'Return tray, please!'],
  ['Pasar bag', 0.34, 'Got good deal!'],
  ['Fruit crate', 0.56, 'Mango season!'],
  ['Tray cart', 1.48, 'Clear the tables!'],
  ['Recycling bin', 1.14, 'Blue bin only!'],
  ['Bicycle rack', 2.72, 'Lock up properly!'],
  ['Market stall', 3.25, 'Closing time!'],
  ['Bus shelter', 9, 'Wait here, can?'],
  ['Seat', 0.45, 'No need to chope!'],
  ['Takeaway box', 0.21, 'Dabao!'],
  ['Covered walkway', 4.8, 'Rain or shine!'],
  ['Road sign', 2.75, 'SLOW means slow lah!'],
  ['Bollard', 0.91, 'One less obstacle!'],
  ['Railing', 2.6, 'Whole row also can!'],
  ['Chwee kueh', 0.18, 'Extra chai poh!'],
  ['Nasi lemak', 0.25, 'More sambal, can?'],
  ['Prawn mee', 0.19, 'Wah, the broth!'],
  ...household,
  ...moreCars,
  ['Golden kopi', 0.15, 'Six seconds of snack power!'],
  ...streetSpecs,
  ['Heritage tree', heritageHeight, 'So old, still standing tall!'],
  ...cornerSpecs,
  ['ERP gantry', 16, 'Now everybody pass free!'],
  ['Zebra beacon', 3.18, 'Bright like the sun!'],
  ...outside,
  ...produce,
  ['Golden bell', 0.51, 'Left side, steady!'],
  ['Jade bell', 0.51, 'Right on time!'],
  ...pastries,
  giftBox,
  ...neighbours,
  ...wildlife,
  ...flora,
  ...pavementItems,
  giantTaroSpec,
  ...parkItems,
  ...bayItems,
  ...beachItems,
  sandCrabSpec,
  limeSpec,
  ...tekongItems,
  ...recessItems,
  ...satayItems,
  stackSpec,
] as const
const cache = new Map<number, T.BufferGeometry>()
export function model(k: number) {
  if (k === 32 || (k >= 70 && k < 70 + outside.length)) return yardModel(k, false, k === 76)
  if (k === 35) return shelter()
  if (k >= 63 && k < 63 + cornerSpecs.length) return cornerArt(k, false, true)
  if (k === 39) return signGeometry(2)
  const saved = cache.get(k)
  if (saved) return saved
  if (k === stoolStack) {
    const shape = stackModel()
    cache.set(k, shape)
    return shape
  }
  if (k >= ketupat && k <= satayCart) {
    const shape = satayModel(k, false)
    cache.set(k, shape)
    return shape
  }
  if (k >= gasing && k <= zeroPoint) {
    const shape = recessModel(k, false)
    cache.set(k, shape)
    return shape
  }
  if (k >= messTray && k <= bookOutFerry) {
    const shape = tekongModel(k)
    cache.set(k, shape)
    return shape
  }
  const set = kayaSet(k)
  if (set) {
    cache.set(k, set)
    return set
  }
  if (specs[k] === limeSpec) {
    const shape = limeModel()
    cache.set(k, shape)
    return shape
  }
  if ((k >= keruing && k <= trailMarker) || k === giantTaro) {
    const shape = forestModel(k)
    cache.set(k, shape)
    return shape
  }
  if (beachItem(k)) {
    const shape = beachModel(k)
    cache.set(k, shape)
    return shape
  }
  if (parkItem(k) || bayItem(k)) {
    const shape = parkItem(k) ? parkModel(k) : bayModel(k)
    cache.set(k, shape)
    return shape
  }
  if (pavementItem(k)) {
    const shape = pavementModel(k, false)
    cache.set(k, shape)
    return shape
  }
  if (isRider(k) || isAnimal(k)) {
    const shape = isRider(k) ? walker(k - firstRider, 0.7, true) : animal(k)
    cache.set(k, shape)
    return shape
  }
  if (k >= firstKueh && k <= dabao) {
    const made = k === dabao ? takeaway() : kueh(k)
    cache.set(k, made)
    return made
  }
  if (k >= pomelo && k < pomelo + produce.length) {
    const made = wholeFruit(k)
    cache.set(k, made)
    return made
  }
  if (k === erp) return erpModel()
  if (k === overhead) return bridgeModel(undefined, true)
  if (k === heritageTree) {
    const geo = oldTree()
    cache.set(k, geo)
    return geo
  }
  if (k === crossing || k === signal || k === beacon) {
    const geo = poleModel(k, true)
    cache.set(k, geo)
    return geo
  }
  if (roadVehicle(k)) return roadModel(k, 0, false)
  if (k >= 45 && k < 45 + household.length) {
    const made = householdModel(k)
    cache.set(k, made)
    return made
  }
  const a = new Art(),
    metal = 0xacc6cd,
    green = 0x85bc25
  const wheel = (x: number, y: number, z: number, d: number) => {
    a.cyl(ink, x, y, z, d, 0.086, d, Math.PI / 2)
    a.cyl(metal, x, y, z, d * 0.58, 0.092, d * 0.58, Math.PI / 2)
  }
  if ((k >= 22 && k <= 28) || (k >= 42 && k <= 44)) {
    cache.set(k, hawkerFood(k >= 42 ? k - 35 : k - 22))
    return cache.get(k)!
  }
  switch (k) {
    case 91:
    case 92: {
      const brass = k === 91 ? 0xffb51e : 0x00bf98,
        bright = k === 91 ? 0xffec69 : 0x71ffde
      a.add(new T.CylinderGeometry(0.27, 0.425, 0.31, 12), brass, 0, 0.426, 0)
      a.sphere(brass, 0, 0.573, 0, 0.542, 0.478, 0.542)
      a.add(new T.TorusGeometry(0.114, 0.038, 5, 12), red, 0, 0.845, 0)
      a.cyl(bright, 0, 0.254, 0, 0.902, 0.078)
      a.cyl(ink, 0, 0.206, 0, 0.789, 0.037)
      a.cyl(bright, 0, 0.594, 0, 0.571, 0.045)
      a.sphere(red, 0, 0.125, 0, 0.236)
      a.sphere(bright, -0.128, 0.687, 0.174, 0.083, 0.147, 0.076)
      break
    }
    case 40:
      a.cyl(0x324a57, 0, 0.49, 0, 0.126, 0.98)
      a.cyl(0xffc117, 0, 0.8, 0, 0.13, 0.142)
      a.cyl(0x98a7a9, 0, 0.98, 0, 0.13, 0.04)
      a.cyl(0x708282, 0, 0.048, 0, 0.204, 0.096)
      break
    case 41:
      for (const side of [-1, 1]) a.box(0x40595d, side * 0.495, 0.196, 0, 0.026, 0.398, 0.028)
      for (const y of [0.17, 0.385]) a.box(0x267e79, 0, y, 0, 1.014, 0.029, 0.03)
      break
    case 29:
      a.box(0x219d98, 0, 0.295, 0, 0.8, 0.59, 0.53)
      for (let j = 0; j < 8; j++)
        for (const side of [-1, 1]) {
          a.box(j % 2 ? 0xff7151 : cream, -0.35 + j * 0.1, 0.301, 0.267 * side, 0.055, 0.576, 0.012)
          a.box(j % 2 ? cream : 0xf6bd26, 0, 0.079 + 0.067 * j, 0.274 * side, 0.808, 0.031, 0.012)
        }
      a.box(ink, 0, 0.58, 0, 0.7, 0.024, 0.45)
      for (const side of [-1, 1]) {
        a.add(new T.TorusGeometry(0.23, 0.034, 5, 18, Math.PI), 0x167c6f, 0, 0.606, side * 0.19, 1, 1.48, 1)
        a.add(gem, green, 0.128 * side, 0.647, 0, 0.31, 0.254, 0.29)
      }
      break
    case 30:
      boxOfFruit(a, false)
      break
    case 31:
      cache.set(k, trolley())
      return cache.get(k)!
    case 33:
      for (let i = 0; i < 5; i++) {
        const f = (i - 2) * 0.22
        for (const j of [-1, 1]) a.cyl(ink, f, 0.123, j * 0.13, 0.024, 0.246)
        a.box(metal, f, 0.234, 0, 0.026, 0.031, 0.28)
      }
      for (const j of [-1, 1]) a.box(ink, 0, 0.028, j * 0.13, 1, 0.034, 0.037)
      break
    case 34:
      for (const i of [-1, 1])
        for (const j of [-1, 1]) a.box(ink, 0.402 * i, 0.359, 0.2 * j, 0.025, 0.718, 0.024)
      a.box(teal, 0, 0.154, 0, 0.822, 0.273, 0.42)
      a.box(cream, 0, 0.31, 0, 0.885, 0.043, 0.475)
      for (let n = 0; n < 9; n++) {
        const x = (n - 4) * 0.104
        a.box(n % 2 === 0 ? red : cream, x, 0.724, 0, 0.104, 0.046, 0.65, 0, 0, 0.137)
        a.box(n % 2 === 0 ? red : cream, x, 0.629, 0.316, 0.104, 0.13, 0.026)
        for (const j of [-1, 1]) a.add(gem, [gold, green, red][Math.floor(n / 3)], x, 0.362, j * 0.071, 0.102)
      }
      break
    case 38:
      a.box(teal, 0, 0.338, 0, 1, 0.03, 0.258)
      a.box(cream, 0, 0.353, 0, 1, 0.017, 0.26)
      for (const s of [-1, 1]) a.box(ink, 0.44 * s, 0.163, -0.1, 0.024, 0.33, 0.024)
      break
    case 36:
      a.cyl(0x4c6262, 0, 0.444, 0, 0.164, 0.888)
      a.cyl(0x637372, 0, 0.047, 0, 0.39, 0.094)
      a.cyl(0x9e3c2e, 0, 0.895, 0, 0.781, 0.135)
      a.cyl(0xf55e45, 0, 0.959, 0, 0.79, 0.081)
      break
    case 37:
      a.box(0xf3dfb6, 0, 0.164, 0, 0.9, 0.322, 0.691)
      a.box(white, 0, 0.35, 0, 1, 0.124, 0.774)
      a.box(red, 0, 0.416, 0, 0.048, 0.013, 0.777)
      for (const s of [-1, 1]) a.box(red, 0, 0.21, 0.392 * s, 0.048, 0.41, 0.014)
      break
    case 0:
    case 1:
    case 4:
    case 5:
      cache.set(k, snack(k))
      return cache.get(k)!
    case 6:
      a.add(husk(false, false), 0xffffff, 0, 0.441, 0, 0.866, 0.866, 0.866, 0.1, 0.39)
      break
    case 7:
      a.box(ink, 0, 0.05, 0, 0.73, 0.1, 0.73)
      a.add(cone, 0xff561b, 0, 0.55, 0, 0.62, 0.99, 0.62)
      a.add(new T.CylinderGeometry(0.132, 0.178, 0.15, 8), white, 0, 0.56, 0)
      break
    case 8:
      for (let x of [-0.29, 0.29])
        for (let z of [-0.29, 0.29]) a.box(red, x, 0.46, z, 0.11, 0.92, 0.11, 0, x * 0.28, -z * 0.28)
      a.cyl(red, 0, 0.922, 0, 0.884, 0.156)
      a.cyl(0xff7661, 0, 1, 0, 0.78, 0.015)
      a.cyl(0x732520, 0, 1.01, 0, 0.136, 0.012)
      for (const j of [-1, 1]) {
        a.box(0xcd272d, j * 0.291, 0.72, 0, 0.082, 0.26, 0.62)
        a.box(0xd33132, 0, 0.72, j * 0.291, 0.62, 0.26, 0.082)
        for (let i = -1; i <= 1; i++) a.box(0xff7851, i * 0.144, 0.725, j * 0.341, 0.016, 0.135, 0.013)
        for (const u of [-1, 1]) a.box(0x871e22, j * 0.326, 0.045, u * 0.326, 0.127, 0.07, 0.127)
      }
      break
    case 11:
      for (let j of [-1, 1]) {
        wheel(-0.12, 0.113, j * 0.21, 0.22)
        a.cyl(metal, -0.13, 0.54, 0.17 * j, 0.038, 0.893)
      }
      a.box(ink, -0.13, 0.98, 0, 0.072, 0.077, 0.42)
      a.box(0xb43848, 0, 0.484, 0, 0.41, 0.62, 0.452)
      a.box(0xe9475d, 0, 0.788, 0, 0.454, 0.106, 0.492)
      a.box(0x9d3346, 0, 0.157, 0, 0.427, 0.057, 0.48)
      for (let j = -2; j <= 2; j++) {
        a.box(0xf5a290, j * 0.078, 0.469, 0, 0.016, 0.568, 0.471)
        a.box(0xf5a290, 0, 0.469, j * 0.091, 0.433, 0.568, 0.016)
      }
      for (let i = 0; i < 4; i++) a.box(cream, 0, 0.24 + i * 0.15, 0, 0.421, 0.017, 0.465)
      break
    case 12:
      a.cyl(0xbab6a4, 0, 0.32, 0, 0.19, 0.64)
      a.cyl(metal, 0, 0.055, 0, 0.58, 0.09)
      a.cyl(cream, 0, 0.65, 0, 1, 0.09)
      a.cyl(0x55c5bb, 0, 0.696, 0, 0.945, 0.012)
      break
    case 13:
      cache.set(k, vehicle(k))
      return cache.get(k)!
    case 14:
      a.cyl(metal, 0, 0.452, 0, 0.034, 0.902)
      for (let i = 0; i < 12; i++)
        a.add(
          new T.ConeGeometry(0.5, 0.23, 1, 1, true, (i * Math.PI) / 6, Math.PI / 6),
          i % 2 ? white : red,
          0,
          0.872,
          0,
        )
      break
    case 17:
    case 18:
      cache.set(k, k === 17 ? palmTree() : rainCanopy(921, 2, 0.49, false))
      return cache.get(k)!
    case 20:
      a.cyl(0x63787c, 0, 0.481, 0, 0.017, 0.962)
      for (let j of [-1, 1]) {
        a.box(0x63787c, j * 0.103, 0.967, 0, 0.225, 0.015, 0.017, 0, j * 0.242)
        a.box(cream, j * 0.236, 0.99, 0, 0.1, 0.022, 0.04)
      }
      if (festive) {
        a.box(0xe2313c, 0.064, 0.63, 0, 0.09, 0.13, 0.005)
        a.box(cream, 0.064, 0.545, 0, 0.09, 0.04, 0.005)
      }
      break
  }
  const g = a.geo()
  cache.set(k, g)
  return g
}

const liveries = new Map<string, T.BufferGeometry>()
export function bus(route: string, dest: string, open = false) {
  const key = route + ' ' + dest + (open ? '*' : '')
  const geometry = liveries.get(key) ?? busBody(route, dest, open)
  liveries.delete(key)
  liveries.set(key, geometry)
  if (liveries.size > 36) {
    const oldest = liveries.keys().next().value!
    liveries.get(oldest)!.dispose()
    liveries.delete(oldest)
  }
  return geometry
}
// Distant objects are simplified before instancing to keep a street playable on phones.
const beaker = new T.CylinderGeometry(0.5, 0.5, 1, 7, 1, true)
const top = new T.CylinderGeometry(0.5, 0.5, 1, 8)
const coarse = new Map<number, T.BufferGeometry>()
export function smallModel(k: number) {
  if (k === stoolStack) {
    if (!coarse.has(k)) coarse.set(k, stackModel(true))
    return coarse.get(k)!
  }
  if (k >= ketupat && k <= satayCart) {
    if (!coarse.has(k)) coarse.set(k, satayModel(k, true))
    return coarse.get(k)!
  }
  if (k >= gasing && k <= zeroPoint) {
    if (!coarse.has(k)) coarse.set(k, recessModel(k, true))
    return coarse.get(k)!
  }
  if (beachItem(k) || k === sandCrab) {
    if (!coarse.has(k))
      coarse.set(k, k === sandCrab ? crabModel(undefined, false, true) : beachModel(k, true))
    return coarse.get(k)!
  }
  if (parkItem(k) || bayItem(k)) {
    if (!coarse.has(k)) coarse.set(k, parkItem(k) ? parkModel(k, true) : bayModel(k, true))
    return coarse.get(k)!
  }
  if ((k >= keruing && k <= trailMarker) || k === giantTaro) {
    if (!coarse.has(k)) coarse.set(k, forestModel(k, true))
    return coarse.get(k)!
  }
  if (pavementItem(k)) {
    if (!coarse.has(k)) coarse.set(k, pavementModel(k, true))
    return coarse.get(k)!
  }
  if (k === 48) {
    if (!coarse.has(k)) coarse.set(k, iceCreamCart(true))
    return coarse.get(k)!
  }
  if (k >= tuxedo || isRider(k)) return model(k)
  if (k === 32 || (k >= 70 && k < 70 + outside.length)) return yardModel(k, true)
  if (k === 35) return shelter(9, true)
  if (k >= 63 && k < 63 + cornerSpecs.length) return cornerArt(k, true)
  if (k === erp) return erpModel()
  if (k === overhead) return bridgeModel(undefined, true)
  if (k === heritageTree) {
    if (!coarse.has(k)) coarse.set(k, oldTree(true))
    return coarse.get(k)!
  }
  if (k === crossing || k === signal || k === beacon) {
    if (!coarse.has(k)) coarse.set(k, poleModel(k, true, false, false, true))
    return coarse.get(k)!
  }
  if (roadVehicle(k)) return roadModel(k, 0, true)
  const found = coarse.get(k)
  if (found) return found
  const set = kayaSet(k, true)
  if (set) {
    coarse.set(k, set)
    return set
  }
  if (k >= firstKueh && k <= dabao) {
    const made = k === dabao ? takeaway(true) : kueh(k, true)
    coarse.set(k, made)
    return made
  }
  const a = new Art()
  if ([4, 24, 27].includes(k)) {
    const color = k === 4 ? 0xff651e : k === 24 ? 0xf7558a : 0xb3ce56
    const h = k === 4 ? 0.938 : 0.724
    a.add(beaker, color, 0, h / 2, 0, 0.55, h, 0.55)
    a.add(top, white, 0, h - 0.004, 0, 0.616, 0.069, 0.616)
    if (k === 4) a.add(beaker, red, 0, 0.376, 0, 0.577, 0.217, 0.577)
    if (k !== 4) a.box(k === 24 ? white : red, 0.047, 0.86, 0, 0.064, 0.287, 0.051, 0, 0.14)
  } else if (k === 28) {
    a.box(0xcf392c, 0, 0.047, 0, 0.95, 0.07, 0.63)
    a.add(top, white, -0.127, 0.149, 0, 0.412, 0.172, 0.412)
  } else if ((k >= 22 && k <= 26) || (k >= 42 && k <= 44)) {
    const c = k === 26 ? 0xd48b3e : 0xb3361d
    const h = k === 23 || k === 44 || k === 26 ? 0.335 : 0.101
    const plate = farPlate(k)
    if (plate) a.add(plate, 0xffffff, 0, 0, 0)
    else a.add(top, c, 0, h / 2, 0, 0.942, h, 0.942)
    a.add(
      gem,
      k === 26 || k === 43 || k === 22 || k === 42 ? cream : 0xf8b54b,
      0.027,
      h + 0.027,
      0.02,
      0.694,
      0.219,
      0.611,
    )
    a.add(gem, k === 42 ? 0x6a3316 : 0xcd5731, 0.11, h + 0.129, 0, 0.282, 0.09, 0.351)
  } else if (k === 1) {
    a.box(0x288fe1, 0, 0.11, 0, 0.951, 0.22, 0.55)
    a.box(white, 0, 0.232, 0, 0.938, 0.027, 0.251)
  } else if (k === 5 || k === 6) {
    a.add(gem, k === 5 ? 0xf8446c : 0x9eac28, 0, 0.394, 0, 0.92, 0.81, 0.78)
    a.add(cone, 0x779729, 0.116, 0.823, 0.121, 0.33, 0.281, 0.211)
  } else if (k === 36) {
    a.add(beaker, 0x4c6262, 0, 0.445, 0, 0.167, 0.89, 0.167)
    a.add(top, 0xf55e45, 0, 0.893, 0, 0.79, 0.21, 0.79)
  } else if (k >= pomelo && k <= mandarin) {
    // These can appear in small groups all along a road. Keep the colour
    // and fruit silhouette at a distance, skipping the hand-painted rind.
    if (k === pineapple) {
      a.add(gem, 0xf0a515, 0, 0.316, 0, 0.493, 0.651, 0.493)
      a.add(cone, 0x81b836, 0, 0.733, 0, 0.33, 0.482, 0.32)
      for (const d of [-1, 1]) a.add(cone, 0x278437, d * 0.079, 0.671, 0, 0.247, 0.425, 0.193, 0, -0.58 * d)
    } else if (k === melon) {
      a.add(gem, 0x3e933d, 0, 0.47, 0, 0.894, 0.983, 0.894)
      a.add(gem, 0x9ccf56, 0, 0.47, 0, 0.382, 0.995, 0.943)
      a.box(0x6d5c21, 0.022, 0.943, 0, 0.056, 0.082, 0.048, 0, -0.39)
    } else {
      a.add(gem, k === mandarin ? 0xff8721 : 0xcfd945, 0, 0.434, 0, 0.989, 0.912, 0.989)
      a.add(gem, 0x55a338, 0.127, 0.888, 0, 0.454, 0.081, 0.17, 0.08, 0.14)
      a.box(0x8a6322, 0.007, 0.902, 0, 0.061, 0.142, 0.06)
    }
  } else if (k === 29) {
    a.box(0x219d98, 0, 0.295, 0, 0.8, 0.59, 0.53)
    a.box(0xff7151, -0.221, 0.295, 0, 0.134, 0.584, 0.55)
    a.box(gold, 0.189, 0.295, 0, 0.118, 0.584, 0.55)
    a.box(cream, 0, 0.307, 0, 0.807, 0.133, 0.564)
    for (const sign of [-1, 1])
      a.add(new T.TorusGeometry(0.226, 0.041, 3, 6, Math.PI), 0x167c6f, 0, 0.582, sign * 0.18, 1, 1.48, 1)
  } else if (k === 45) {
    a.add(top, 0x58c5b0, 0, 0.343, 0, 0.617, 0.661, 0.617)
    a.add(beaker, cream, 0, 0.352, 0, 0.648, 0.19, 0.648)
    for (const d of [-1, 1]) a.box(0x516574, d * 0.323, 0.478, 0, 0.043, 0.857, 0.069)
    a.box(0xbf5a37, 0, 0.904, 0, 0.683, 0.065, 0.086)
  } else if (k === 40) {
    a.box(0x324a57, 0, 0.5, 0, 0.13, 1, 0.13)
    a.box(gold, 0, 0.798, 0, 0.139, 0.142, 0.139)
  } else if (k === 31) {
    const cart = trolley(true)
    coarse.set(k, cart)
    return cart
  } else if (k >= 29 && k !== 30) return model(k)
  else if (k === 30) {
    a.box(0xbc7934, 0, 0.24, 0, 0.99, 0.48, 0.71)
    a.box(gold, 0, 0.47, 0, 0.84, 0.093, 0.545)
  } else if (k === 17) {
    // Match the leaning trunk and thirteen fronds of the near palm.
    // A folded diamond per leaf is enough to keep the skyline intact.
    const palm = new Body()
    palm.tube([0, 0, 0], [0.06, 0.688, -0.017], 0.023, 0x896248, 5)
    for (let i = 0; i < 13; i++) {
      const angle = i * 2.4,
        c = Math.cos(angle),
        s = Math.sin(angle)
      const leaf = (t: number, w = 0): P => {
        const d = t * (0.43 - 0.015 * i)
        return [
          0.06 + c * d + s * w,
          0.688 + t * (0.2 + 0.036 * i) - t * t * (0.38 - 0.008 * i) - Math.abs(w) * 0.37,
          -0.017 + s * d - c * w,
        ]
      }
      const tone = [0x207849, 0x309242, 0x78b93a, 0x9bcc36][Math.floor(i / 3.5)]
      for (const side of [-0.061, 0.061]) {
        palm.face(tone, leaf(0), leaf(0.5, side), leaf(0.5))
        palm.face(tone, leaf(0.5), leaf(0.5, side), leaf(1.06))
      }
    }
    const canopy = palm.geo()
    coarse.set(k, canopy)
    return canopy
  } else if (k === 18) {
    const canopy = rainCanopy(921, 0, 0.49, false)
    coarse.set(k, canopy)
    return canopy
  } else if (k === 20) a.box(0x4b626b, 0, 0.5, 0, 0.018, 1, 0.018)
  else if (k === 13) {
    for (const d of [-1, 1]) {
      a.add(new T.TorusGeometry(0.18, 0.022, 3, 8), ink, 0.312 * d, 0.205, 0)
      a.box(gold, 0.172 * d, 0.32, 0, 0.352, 0.036, 0.04, 0, -0.606 * d)
    }
    a.box(gold, 0, 0.441, 0, 0.42, 0.053, 0.043)
    a.box(ink, 0.219, 0.525, 0, 0.037, 0.156, 0.226)
  } else if (k === 12) {
    a.cyl(teal, 0, 0.66, 0, 0.998, 0.092)
    a.box(ink, 0, 0.309, 0, 0.147, 0.623, 0.147)
  } else if (k === 7) {
    a.add(cone, 0xff632d, 0, 0.512, 0, 0.65, 0.911, 0.65)
    a.box(ink, 0, 0.043, 0, 0.718, 0.08, 0.718)
  } else if (k === 8) {
    a.add(top, red, 0, 0.879, 0, 0.872, 0.24, 0.872)
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        a.box(0xcd272d, x * 0.283, 0.406, z * 0.283, 0.119, 0.805, 0.119, 0, x * 0.103, -z * 0.103)
  } else if (k === 9 || k === 10) {
    const c = k === 9 ? 0xe98428 : 0x88614b
    a.add(gem, c, 0, 0.26, 0, 0.81, 0.38, 0.38)
    a.add(gem, c, 0.275, 0.507, 0, 0.424, 0.422, 0.422)
  } else if (k === 11) {
    // The trolley must keep the same footprint when it gets closer.
    a.box(0xb43848, 0, 0.457, 0, 0.41, 0.65, 0.452)
    a.box(0xe9475d, 0, 0.788, 0, 0.454, 0.106, 0.492)
    a.box(cream, 0, 0.47, 0, 0.421, 0.046, 0.465)
    a.box(ink, -0.13, 0.98, 0, 0.072, 0.077, 0.42)
    for (const side of [-1, 1]) {
      a.box(ink, -0.13, 0.89, side * 0.17, 0.038, 0.22, 0.038)
      a.add(top, ink, -0.12, 0.113, side * 0.21, 0.22, 0.054, 0.22, 0, 0, Math.PI / 2)
    }
  } else if (k === 14) {
    a.add(cone, red, 0, 0.83, 0, 1, 0.28, 1)
    a.box(ink, 0, 0.4, 0, 0.05, 0.8, 0.05)
  } else {
    const colors = [
      0xf44873,
      0x20d5fe,
      red,
      gold,
      red,
      0xff4493,
      0xa1c941,
      0xff6c16,
      red,
      0xff9a26,
      0x87573c,
      0xff5e86,
      cream,
      gold,
    ]
    const h = [0.34, 0.27, 0.79, 0.42, 1, 0.86, 0.84, 0.85, 0.89, 0.49, 0.42, 1, 0.68, 0.53][k]
    a.box(colors[k], 0, h * 0.5, 0, k === 2 || k === 4 ? 0.54 : 0.93, h, 0.56)
  }
  const geo = a.geo()
  coarse.set(k, geo)
  return geo
}

let tipped: T.BufferGeometry | undefined
export function openBox() {
  if (!tipped) {
    const a = new Art()
    boxOfFruit(a, true)
    tipped = a.geo()
  }
  return tipped
}
function boxOfFruit(a: Art, opened: boolean) {
  a.box(0xe09847, 0, 0.075, 0, 1, 0.128, 0.72)
  for (let n = 0; n < 3; n++) {
    for (const side of [-1, 1]) {
      a.box(n % 2 ? 0xe1a357 : 0xd88e41, 0, 0.115 + n * 0.135, 0.35 * side, 1, 0.095, 0.032)
      a.box(0xb76c2b, 0.48 * side, 0.115 + n * 0.135, 0, 0.032, 0.095, 0.67)
    }
    if (!opened || n === 0)
      for (let j = 0; j < (opened ? 2 : 4); j++)
        a.add(
          gem,
          [gold, 0xf79c19, 0x8ebf36][n],
          j * 0.219 - 0.328,
          opened ? 0.231 : 0.382 + 0.04 * (j % 2),
          n * 0.195 - 0.19,
          0.227,
          0.224,
          0.214,
          j,
        )
  }
  for (const side of [-1, 1])
    for (const s of [-1, 1]) a.box(0xffca80, 0.436 * side, 0.234, 0.333 * s, 0.072, 0.455, 0.069)

  for (const side of [-1, 1]) {
    a.box(0xeae5ca, 0, 0.275, 0.371 * side, 0.54, 0.197, 0.027)
    a.box(0x1c917c, 0.135, 0.284, 0.388 * side, 0.173, 0.073, 0.016)
    a.box(0xef6c21, -0.135, 0.267, 0.394 * side, 0.16, 0.12, 0.01)
    a.box(0x3d9f42, -0.092, 0.339, 0.395 * side, 0.095, 0.048, 0.016, 0.035, 0.4)
  }
}
