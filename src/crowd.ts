import { sandCrab, crabModel } from './sand-crab'
import * as T from 'three'
import { Art, cream, white, ink, red } from './art'
import { hash } from './geo'
import { outfits, walker } from './people'
import { distantCityBird } from './swarm/birdwatch/birds'
import {
  calico,
  corgi,
  hen,
  isBird,
  isCat,
  macaque,
  mynah,
  pigeon,
  rooster,
  seal,
  silver,
  tuxedo,
} from './neighbours'
import { marketOutfit, workday } from './swarm/workday-wardrobe/outfits'
import { dressForWork } from './swarm/workday-wardrobe/wear'

// A stable set of clothes follows a person from the street onto the shell,
// including a saved haul. Everyday clothes change colour without duplicating
// position, normal or index buffers for every step or passenger. Work clothes
// add their own vertices after the body's.
export function wardrobe(id: string) {
  const regular = marketOutfit(id)
  if (regular !== undefined) return regular
  return id.startsWith('walk/') || id.startsWith('local/') ? hash(id) >>> 30 : 0
}

// Each palette uses existing portrait colours. Choose a second top and
// bottom independently, keeping the character's own shoes and accessories.
const summer = [
  [0x087f8c, 0xff9437, 0x7559ce],
  [0x303e94, 0xadda39, 0xe63853],
  [0x8148b2, 0xf38f2b, 0x376ccc],
  [0x7ec8bc, 0xeaa634, 0x78b1d8],
  [0xeaca09, 0xc43984, 0x0c9ea1],
  [0xf1eaca, 0xcd618c, 0x326a8b],
]
const trousers = [0x454064, 0x254466, 0x1b4b49, 0x623344, 0x7c5b52, 0x44485e]
function palette(style: number, choice: number) {
  const original = outfits[style]
  if (!choice) return original
  const work = workday(style, choice)
  const skin = outfits[(style + choice) % outfits.length][0]
  return [
    skin,
    original[1],
    work?.shirt ?? summer[style][choice - 1],
    work?.pants ?? trousers[(style + choice) % trousers.length],
    original[4],
  ]
}

const recolour = new WeakMap<T.BufferGeometry, T.BufferGeometry[]>()
export function dress(base: T.BufferGeometry, style: number, choice: number) {
  if (!choice) return base
  let variants = recolour.get(base)
  if (!variants) recolour.set(base, (variants = []))
  if (variants[choice]) return variants[choice]
  const alt = palette(style, choice)
  const original = outfits[style]
  const geom = new T.BufferGeometry()
  for (const [key, val] of Object.entries(base.attributes)) geom.setAttribute(key, val)
  geom.setIndex(base.getIndex())
  geom.boundingBox = base.boundingBox
  geom.boundingSphere = base.boundingSphere
  const colour = base.attributes.color.clone()
  const source = [0, 2, 3].map((i) => new T.Color(original[i]))
  const target = [0, 2, 3].map((i) => new T.Color(alt[i]))
  for (let i = 0; i < colour.count; i++) {
    const r = colour.getX(i),
      g = colour.getY(i),
      b = colour.getZ(i)
    for (let j = 0; j < source.length; j++) {
      const c = source[j]
      if (Math.abs(c.r - r) + Math.abs(c.g - g) + Math.abs(c.b - b) < 0.00001) {
        const to = target[j]
        colour.setXYZ(i, to.r, to.g, to.b)
        break
      }
    }
  }
  geom.setAttribute('color', colour)
  return (variants[choice] = dressForWork(geom, base, style, choice))
}

const tiny = new T.IcosahedronGeometry(0.5)
const flat = new T.CylinderGeometry(0.5, 0.5, 1, 6)
const cap = new T.ConeGeometry(0.5, 1, 8)
const point = new T.OctahedronGeometry(0.5)
function distantWalker(s: number, phase: number) {
  const [skin, hair, shirt, pants, shoe] = outfits[s],
    a = new Art()
  const t = Math.sin(phase),
    jog = s === 1 || s === 4,
    bag = s === 0
  const bob = 0.015 * (1 - t * t)
  for (const side of [-1, 1]) {
    const u = side * t * (jog ? 0.38 : 0.26),
      z = side * 0.063
    a.box(pants, 0.2 * u, 0.235, z, 0.104, 0.41, 0.093, 0, u)
    a.box(shoe, 0.032 + 0.4 * u, 0.04, z, 0.179, 0.064, 0.095)
    a.box(skin, -0.186 * u, 0.528, 0.157 * side, 0.069, 0.309, 0.08, 0, -u)
  }
  a.add(flat, shirt, 0, 0.56 + bob, 0, s === 0 || s === 3 ? 0.239 : 0.201, 0.33, 0.285)
  a.add(tiny, skin, 0.027, 0.848 + bob, 0, 0.271, 0.304, 0.284)
  a.add(tiny, hair, -0.018, 0.91 + bob, 0, 0.31, 0.22, 0.312)
  if (s === 5) a.box(ink, -0.123, 0.572 + bob, 0, 0.091, 0.246, 0.231)
  if (jog) a.box(shirt, 0.096, 0.944 + bob, 0, 0.263, 0.052, 0.241)
  if (s === 2) {
    a.add(flat, pants, 0, 0.303, 0, 0.292, 0.23, 0.355)
    a.box(ink, 0.152, 0.818, -0.18, 0.016, 0.64, 0.016)
    a.add(cap, 0xf59356, 0.047, 1.183, -0.1, 0.806, 0.215, 0.806)
  }
  if (bag) a.add(flat, red, 0.065, 0.315, 0.21, 0.19, 0.22, 0.148)
  const g = a.geo()
  g.userData.fit = { far: bob, style: s }
  return g
}
const stride = new Map<number, T.BufferGeometry>()
export function walkerPose(style: number, frame: number, far: boolean, choice: number, lunch = false) {
  const id = lunch ? 192 + style * 17 + frame : (far ? 96 : 0) + style * 16 + frame
  let g = stride.get(id)
  if (!g) {
    const phase = (frame * 2 * Math.PI) / (far ? 4 : 16)
    g = far ? distantWalker(style, phase) : walker(style, phase, frame === 16, false, lunch)
    stride.set(id, g)
  }
  return dress(g, style, choice)
}

const coats: Record<number, number> = {
  9: 0xea8b3c,
  10: 0x935438,
  [tuxedo]: 0x383845,
  [calico]: 0xf3e3c9,
  [silver]: 0x8f929b,
  [seal]: 0xeed2b2,
  [corgi]: 0xe49851,
  [macaque]: 0x8f8173,
}

// At street scale most animals in the distance are less than 15 pixels
// tall. Keep the identifying shapes and colours in a single tiny instance.
export function distantAnimal(k: number) {
  if (k === sandCrab) return crabModel(undefined, false, true)
  if (k === mynah || k === pigeon) return distantCityBird(k)
  const a = new Art()
  const coat = coats[k] ?? 0xb17343
  if (isBird(k)) {
    const chicken = k === hen || k === rooster
    const c = k === mynah ? 0x373340 : k === pigeon ? 0x9da9bf : k === hen ? 0xb7764b : 0xa44429
    a.add(tiny, c, 0, 0.315, 0, 0.681, 0.479, 0.45)
    a.add(tiny, k === pigeon ? 0x307b80 : c, 0.265, chicken ? 0.661 : 0.525, 0, 0.345, 0.393, 0.36)
    a.add(point, 0xffbf14, 0.47, chicken ? 0.674 : 0.504, 0, 0.239, 0.118, 0.098)
    a.add(
      point,
      k === rooster ? 0x193939 : c,
      -0.295,
      chicken ? 0.511 : 0.368,
      0,
      0.59,
      0.172,
      0.231,
      0,
      chicken ? -0.71 : -0.12,
    )
    if (k === rooster) a.add(tiny, red, 0.29, 0.843, 0, 0.225, 0.212, 0.097)
    a.box(0xd29746, 0, 0.101, 0, 0.06, 0.195, 0.143)
  } else {
    const cat = isCat(k),
      small = k === 10 || k === corgi || k === macaque
    const h = small ? 0.25 : 0.389
    a.add(tiny, coat, 0, h, 0, 0.74, 0.356, 0.327)
    a.add(tiny, k === seal ? 0x634331 : coat, 0.284, h + 0.207, 0, 0.353, 0.367, 0.373)
    a.add(tiny, k === tuxedo ? white : cream, 0.411, h + 0.16, 0, 0.184, 0.15, 0.229)
    for (const dir of [-1, 1]) {
      a.box(coat, dir * 0.194, h / 2, 0, 0.108, h, 0.207)
      if (k !== macaque && k !== 10) a.add(point, coat, 0.284, h + 0.368, dir * 0.122, 0.126, 0.212, 0.128)
    }
    if (k === calico) a.add(tiny, 0x282635, -0.076, h + 0.062, 0, 0.334, 0.284, 0.355)
    a.add(
      point,
      k === seal ? 0x674737 : coat,
      -0.39,
      h + (cat ? 0.119 : 0.027),
      0,
      0.441,
      0.142,
      0.095,
      0,
      cat ? -1.05 : -0.273,
    )
  }
  return a.geo()
}
