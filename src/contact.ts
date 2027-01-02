import { shell, spade, pail, ball, ring, castle, umbrella } from './beach-finds'
import { messTray, canteen, kitbag, bunk, bookOutFerry } from './tekong'
import { gasing, kuti, zeroPoint } from './recess'
import { ketupat, peanutSauce, satay, satayCart } from './satay'
import { sandCrab } from './sand-crab'
import { keruing, petai, rhododendron, taro, trailMarker, giantTaro } from './forest-art'
import { cub, instant, postcard, charm, planter } from './bay-souvenirs'
import { flyerPlan as wheel, flyerYaw, supports, passage, courtBeds } from './flyer-plan'
import { lion } from './merlion-jet'
import { isAnimal } from './neighbours'
import { jelutongColumns, jelutongClearance } from './forest-tower'
import { ionBase, ionCanopy, ionUpper, ionPosts, ionTower } from './orchard'
import {
  bollardPositions,
  canopyTop,
  ceiling,
  pillarPositions,
  poleHeight,
  postLocation,
  seat,
} from './platform'
import { erp, type Gantry } from './erp'
// Signed distance, in metres, from the centre of the rolling body to a
// footprint. Normals always point out of the solid, even on a bad spawn.
import { blade } from './street-name'
import { crossing, signal, beacon, overhead, overpasses, type Overpass } from './wayfinding'
import { buoy, crane, ship, isPort, type PortItem } from './harbour'
import { isAir, types } from './aviation'
import { vehicleDimensions } from './fleet'
import { area, clamp, inPoly, type Pt } from './geo'
import type { Item } from './items'
import { stoolStack, stackHeight } from './breakfast-lane'
import {
  duxton,
  museumPetals,
  museumPlinth,
  museumSides,
  sandsFeet,
  sandsLobby,
  supertrees,
} from './landmarks'
import { jewelBase, towerPlan } from './swarm/jewel-skin'
import { mrtBounds, mrtConcourse, mrtPier, isMrt } from './mrt-data'

export type Contact = { distance: number; nx: number; nz: number; top: number; bottom?: number }

// Slender street props can give under pressure. They still need to reach
// the ordinary 4× threshold to come off the ground.
const flexible = new Set([
  7,
  9,
  10,
  11,
  13,
  14,
  17,
  18,
  20,
  31,
  32,
  33,
  39,
  40,
  41,
  63,
  64,
  65,
  trailMarker,
  giantTaro,
])
export function yields(t: Item, d: number) {
  return (t.s < d * 1.2 || t.r < d * 0.115) && (flexible.has(t.k) || isAnimal(t.k))
}
export const pressedHeight = (d: number, height: number) => Math.min(height, d * 0.18)
export function polygon(x: number, z: number, points: Pt[], top: number): Contact {
  let dx = 0,
    dz = 0,
    best = Infinity,
    edge = 0
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [u, v] = points[j],
      ax = points[i][0] - u,
      az = points[i][1] - v
    const sq = ax * ax + az * az
    if (!sq) continue
    const t = clamp(((x - u) * ax + (z - v) * az) / sq, 0, 1)
    const a = x - u - ax * t,
      b = z - v - az * t
    const dist = a * a + b * b
    if (dist < best) {
      best = dist
      dx = a
      dz = b
      edge = i
    }
  }
  if (best < 1e-14) {
    const [u, v] = points[(edge + points.length - 1) % points.length],
      [a, b] = points[edge]
    const sign = area(points) < 0 ? -1 : 1
    const len = Math.hypot(b - v, a - u) || 1
    return { distance: 0, nx: (sign * (b - v)) / len, nz: (sign * (u - a)) / len, top }
  }
  const distance = Math.sqrt(best) * (inPoly(x, z, points) ? -1 : 1)
  return { distance, nx: dx / distance, nz: dz / distance, top }
}

export function box(
  x: number,
  z: number,
  u: number,
  v: number,
  yaw: number,
  length: number,
  width: number,
  top: number,
): Contact {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const a = (x - u) * c - (z - v) * s,
    b = (x - u) * s + (z - v) * c
  const ax = Math.abs(a) - length * 0.5,
    az = Math.abs(b) - width * 0.5
  const sx = a >= 0 ? 1 : -1,
    sz = b >= 0 ? 1 : -1
  const d = Math.hypot(Math.max(0, ax), Math.max(0, az))
  const dx = d ? (sx * Math.max(0, ax)) / d : ax >= az ? sx : 0
  const dz = d ? (sz * Math.max(0, az)) / d : az > ax ? sz : 0
  return { distance: d + Math.min(0, Math.max(ax, az)), nx: c * dx + s * dz, nz: c * dz - s * dx, top }
}

export function circle(dx: number, dz: number, r: number, top: number): Contact {
  const d = Math.hypot(dx, dz)
  return { distance: d - r, nx: d ? dx / d : 1, nz: d ? dz / d : 0, top }
}

// At water level the lotus is a 24-sided podium. The wider radius
// used to find nearby landmarks extends over open water.
// Sample each petal only up to the player's head to keep the promenade
// and the three reflecting pools open beneath the cantilevers.
const museumBase: Pt[] = Array.from({ length: museumSides }, (_, i) => {
  const a = (i * 2 * Math.PI) / museumSides
  return [museumPlinth * Math.cos(a), museumPlinth * Math.sin(a)]
})
function museum(x: number, z: number, reach: number) {
  const hits = [polygon(x, z, museumBase, 2)]
  if (reach <= 2) return hits
  const post = circle(x, z, 13 + ((Math.min(reach, 13) - 2) * 5) / 11, 13)
  post.bottom = 2
  hits.push(post)
  if (reach <= 11) return hits
  if (reach > 12) hits.push({ ...circle(x, z, 16 + Math.min(10, reach - 12) * 0.9, 22.4), bottom: 12 })
  for (const { angle, height, sections } of museumPetals) {
    // Interpolate along the same eight rising sections drawn by lotus().
    // At its tip a petal curves back slightly over the previous section.
    let depth = 0,
      half = 0
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1],
        b = sections[i]
      const f = Math.min(1, (reach - a.y) / (b.y - a.y))
      depth = Math.max(depth, a.x + f * (b.x - a.x))
      half = Math.max(half, a.w + f * (b.w - a.w))
      if (f < 1) break
    }
    if (depth < 13) continue
    const along = x * Math.cos(angle) + z * Math.sin(angle)
    if (along + reach * 0.79 < 9) continue
    const mid = (depth + 9) / 2
    const petal = box(
      x,
      z,
      mid * Math.cos(angle),
      mid * Math.sin(angle),
      -angle,
      depth - 9,
      half * 2,
      height + 1.1,
    )
    petal.bottom = 11
    hits.push(petal)
  }
  return hits
}

// Horizontal sections through the granite, wave crest, curved back and mane.
// The base is wider than the body. Only test the head when it can be reached.
const lionMane: Pt[] = Array.from({ length: 16 }, (_, i) => {
  const a = (Math.PI * i) / 8
  return [-0.21 + 2.16 * Math.cos(a), 1.51 * Math.sin(a)]
})
// The air between the towers is navigable. The park and the two Duxton
// skybridges only get a collision body once the durian reaches their level.
function architecture(t: Item, x: number, z: number, reach: number): Contact[] | undefined {
  const u = x - t.x,
    v = z - t.z
  if (t.id === 'LSingapore Flyer') {
    // The three slabs step back around the open courtyard. A contact
    // from inside it must push towards the garden, away from the wall.
    const hits: Contact[] = []
    if (reach <= wheel.entry.height) {
      hits.push(polygon(u, v, passage, 7))
    } else {
      const garden = polygon(u, v, wheel.inner, 21)
      for (const { points, h } of wheel.floors) {
        if (reach <= h - 7) break
        const outer = polygon(u, v, points, h)
        const wall =
          outer.distance >= -garden.distance
            ? outer
            : { distance: -garden.distance, nx: -garden.nx, nz: -garden.nz, top: h }
        if (h > 7) wall.bottom = h - 7
        hits.push(wall)
      }
    }
    for (const [a, b] of supports) hits.push(circle(u - a, v - b, wheel.post, wheel.hub + 2.5))
    // The garden tubs are below the main deck. Do not test the garden
    // furniture from outside the terminal or turn it into roof supports.
    if (reach < wheel.hub - wheel.outer && u > -42 && u < 54 && v > -41 && v < 38)
      for (const [x, z, r] of courtBeds) {
        const dx = u - x,
          dz = v - z
        if (dx * dx + dz * dz > (r + reach + 1) ** 2) continue
        hits.push(circle(dx, dz, r, 0.49), circle(dx, dz, 0.37, 6.2))
      }
    if (reach > 20.72) {
      // Use the same local origin and orientation as the roof lettering.
      // The physics frame uses the inverse sign of Batch.box's rotation.
      const { x, z, yaw, span, top } = wheel.sign
      hits.push({ ...box(u, v, x, z, -yaw, span, 0.69, top), bottom: 20.72 })
      if (reach > 21)
        for (const [x, z, yaw] of wheel.vents) {
          if (Math.abs(u - x) > reach + 4 || Math.abs(v - z) > reach + 4) continue
          hits.push({ ...box(u, v, x, z, -yaw, 5.55, 3.72, 22.69), bottom: 21 })
        }
    }
    // Intersection of the player's height and the lower arc, in the
    // plane of the wheel. Do not give a small fruit a 165 m wall.
    if (reach > wheel.hub - wheel.outer) {
      const dy = Math.max(0, wheel.hub - reach)
      const half = Math.sqrt(wheel.outer ** 2 - dy ** 2)
      hits.push({
        ...box(u, v, 0, 0, flyerYaw, half * 2, wheel.halfCabin * 2, wheel.hub + wheel.outer),
        bottom: wheel.hub - wheel.outer,
      })
    }
    return hits
  }
  if (t.id === 'LMerlion') {
    const hits = [
      circle(u, v, lion.plinth, 0.84),
      circle(u - 0.2, v, 2.97, 1.55),
      circle(u + 0.3, v, 1.48, 4.21),
    ]
    if (reach > 4) hits.push({ ...polygon(u, v, lionMane, 9.74), bottom: 4 })
    return hits
  }
  if (t.id === 'LArtScience Museum') return museum(u, v, reach)
  if (t.id === 'LION Orchard') {
    const hits = [polygon(u, v, ionBase.local, ionBase.high)]
    for (const [a, b] of ionPosts) hits.push(circle(u - a, v - b, 0.91, ionCanopy.low))
    for (const { local, low, high } of [ionUpper, ionCanopy, ionTower]) {
      if (reach > low) hits.push({ ...polygon(u, v, local, high), bottom: low })
    }
    return hits
  }
  if (t.id === 'LChangi Control Tower') {
    const out: Contact[] = [circle(u, v, towerPlan.shaft, towerPlan.soffit)]
    if (reach > towerPlan.soffit)
      out.push({ ...circle(u, v, towerPlan.deck, towerPlan.top), bottom: towerPlan.soffit })
    return out
  }
  if (t.id === 'LJewel Changi Airport') return [polygon(u, v, jewelBase, 37)]
  if (t.id === 'LMarina Bay Sands') {
    const hits = sandsFeet.map(([a, b, l, yaw, w]) =>
      box(u, v, a - Math.sin(yaw) * w * 0.5, b + Math.cos(yaw) * w * 0.5, -yaw, l, w, 192),
    )
    for (let i = 1; i < sandsLobby.length; i++) {
      const [a, b] = sandsLobby[i - 1],
        [c, d] = sandsLobby[i]
      hits.push(
        box(
          u,
          v,
          (a + c) * 0.5,
          (b + d) * 0.5,
          Math.atan2(b - d, c - a),
          Math.hypot(c - a, d - b) + 2.4,
          22.8,
          16,
        ),
      )
    }
    if (reach > 190) hits.push({ ...box(u, v, 0, 8, 1.18, 337, 42, 206), bottom: 190 })
    return hits
  }
  if (t.id === 'LThe Pinnacle@Duxton') {
    const hits = duxton.map(([a, b, yaw]) => box(u, v, a, b, -yaw, 39, 23, 155))
    if (reach > 76)
      for (let i = 1; i < duxton.length; i++) {
        const [a, b] = duxton[i - 1],
          [c, d] = duxton[i]
        const h = reach > 148 ? 148 : 76
        hits.push({
          ...box(
            u,
            v,
            (a + c) * 0.5,
            (b + d) * 0.5,
            Math.atan2(b - d, c - a),
            Math.hypot(d - b, c - a),
            12,
            h + 4,
          ),
          bottom: h,
        })
      }
    return hits
  }
  if (t.id === 'LSupertree Grove')
    return supertrees.map(([a, b, h, w]) => circle(u - a, v - b, w * (reach > h * 0.7 ? 0.46 : 0.15), h))
  if (t.id === 'LFlower Dome') return [box(u, v, 0, 0, -0.32, 146, 80, 38)]
  if (t.id === 'LCloud Forest') return [box(u, v, 0, 0, -0.46, 95, 75, 55)]
  if (t.id === 'LEsplanade') return [circle(u - 19, v + 46, 46, 38), circle(u + 21, v - 47, 46, 38)]
  return
}

export const landmarkHeights: Record<string, number> = {
  'Singapore Flyer': 165,
  'ArtScience Museum': 60,
  'The Fullerton Hotel': 40,
  'ION Orchard': 218,
  'Jewel Changi Airport': 40,
  'Changi Control Tower': 81,
  'National Stadium': 83,
  'Sultan Mosque': 41,
  'Buddha Tooth Relic Temple': 45,
  'St Andrew’s Cathedral': 63,
  'Tiong Bahru Market': 12,
  'Block 71': 13,
  'Block 58': 13,
}

export function surfaces(t: Item, x: number, z: number, reach: number): Contact[] {
  const dx = x - t.x,
    dz = z - t.z,
    h = t.height ?? landmarkHeights[t.name] ?? t.s
  if (t.k === erp && 'clearance' in t) {
    const g = t as Gantry
    const hits = [-1, 1].map((sign) => {
      const offset = sign * g.span * 0.5
      return box(
        x,
        z,
        t.x + offset * Math.cos(t.yaw),
        t.z - offset * Math.sin(t.yaw),
        t.yaw,
        0.72,
        0.91,
        g.height,
      )
    })
    if (reach >= g.clearance)
      hits.push({ ...box(x, z, t.x, t.z, t.yaw, g.span + 0.8, 1.55, g.height), bottom: g.clearance })
    return hits
  }
  if (t.k === overhead) {
    const o = 'piers' in t ? (t as Overpass) : overpasses[t.idx!]
    if (!o) return []
    const hits = o.piers.map(([u, v]) => box(x, z, u, v, 0, 1.17, 1.17, o.clearance))
    if (o.banks) for (const pad of o.banks) hits.push(polygon(x, z, pad, o.clearance + 2.65))
    if (reach >= o.clearance) hits.push({ ...polygon(x, z, o.points, o.height), bottom: o.clearance })
    return hits
  }
  if (t.k === beacon) return [circle(dx, dz, reach >= 2.73 ? 0.215 : 0.086, t.s)]
  if (t.k === signal || t.k === crossing) return [circle(dx, dz, reach < t.s * 0.66 ? 0.117 : 0.34, t.s)]
  if (t.id === 'LJelutong Tower' && reach < jelutongClearance) {
    // Under the first platform the four column feet and spiral stairs
    // are solid. A small durian can pass between the two.
    const contacts = [circle(dx, dz, 1.05, h)]
    for (const [u, v] of jelutongColumns) contacts.push(circle(x - u, z - v, 0.247, h))
    return contacts
  }
  if (t.points && t.id !== 'LION Orchard') return [polygon(x, z, t.points, h)]
  if (t.k === -2) {
    const pieces = architecture(t, x, z, reach)
    if (pieces) return pieces
  }
  if (isPort(t)) {
    const { length: l, width: w, height: h, idx, raised } = t as PortItem
    if (t.k === buoy) return [circle(dx, dz, w * 0.46, h)]
    const c = Math.cos(t.yaw),
      sn = Math.sin(t.yaw)
    const part = (a: number, b: number, len: number, beam: number, top: number, bottom = 0) => ({
      ...box(x, z, t.x + a * c + b * sn, t.z - a * sn + b * c, t.yaw, len, beam, top),
      bottom,
    })
    if (t.k === ship) {
      // Follow the taper rather than pushing the player away from a
      // rectangular volume of empty water either side of the bow.
      const deck =
        h * (idx === 5 || idx === 10 ? 0.81 : idx === 9 ? 0.91 : idx === 1 || idx === 0 ? 0.69 : 0.39)
      const hits = [
        part(-l * 0.055, 0, l * 0.84, w, deck),
        part(l * 0.401, 0, l * 0.073, w * 0.77, deck),
        part(l * 0.461, 0, l * 0.072, w * 0.43, deck),
      ]
      if (idx !== 9)
        hits.push(
          part(
            l * (idx === 7 || idx === 8 ? 0.1 : idx === 11 || idx === 10 || idx === 5 ? 0.26 : -0.31),
            0,
            l * 0.15,
            w * 0.8,
            h,
            deck,
          ),
        )
      return hits
    }
    if (t.k === crane) {
      const lift = idx === 12 ? 53 : h * 0.77
      const hits: Contact[] = []
      for (const side of [-1, 1])
        for (const end of [-1, 1]) {
          const leg = idx === 12 ? 3 : idx === 14 ? 4 : 1.7
          hits.push(
            part(end * (idx === 12 ? 15 : idx === 13 ? 6 : l * 0.434), side * w * 0.415, leg, leg, lift),
          )
        }
      if (reach >= lift)
        hits.push(part(idx === 12 ? (raised ? -9 : 19) : 0, 0, raised ? 57 : l, w * 0.49, h, lift))
      return hits
    }
    return [part(0, 0, l, w, h)]
  }
  if (isAir(t)) {
    const { length, span, height } = types[t.idx!]
    const y = t.lift || 0
    const body = (offset: number, l: number, w: number, low: number, high: number): Contact => ({
      ...box(x, z, t.x + offset * Math.cos(t.yaw), t.z - offset * Math.sin(t.yaw), t.yaw, l, w, high + y),
      bottom: y + low,
    })
    if (t.k !== -9) return [body(0, length, span, 0, height)]
    const bodies = [
      body(0, length * 0.968, span * 0.099, height * 0.14, height * 0.55),
      body(-length * 0.396, length * 0.15, span * 0.039, height * 0.2, height),
      body(-length * 0.056, length * 0.066, span * 0.161, 0, height * 0.23),
      body(length * 0.365, length * 0.037, span * 0.021, 0, height * 0.23),
    ]
    if (reach > y + height * 0.148) {
      bodies.push(body(0, length * 0.195, span * 0.415, height * 0.148, height * 0.326))
      for (const s of [-1, 1]) {
        const c = Math.cos(t.yaw),
          q = Math.sin(t.yaw)
        const u = -length * 0.136,
          v = s * span * 0.311
        bodies.push({
          ...box(
            x,
            z,
            t.x + u * c + v * q,
            t.z + v * c - u * q,
            t.yaw + s * 1.005,
            span * 0.466,
            length * 0.092,
            y + height * 0.41,
          ),
          bottom: y + height * 0.226,
        })
      }
    }
    return bodies
  }
  if (isMrt(t)) {
    const b = mrtBounds(t),
      p = mrtPier(t)
    const out: Contact[] = []
    const c = t.k === -6 ? mrtConcourse(t) : undefined
    if (c && reach < c.height) {
      out.push(box(x, z, c.x, c.z, c.yaw, c.length, c.width, c.height))
    } else if (reach > b.bottom) {
      out.push({ ...box(x, z, t.x, t.z, t.yaw, b.length, b.width, b.bottom + b.height), bottom: b.bottom })
    }
    if (p) out.push(circle(x - p.x, z - p.z, p.r, p.height))
    return out
  }
  const l = t.s
  const fixed = (length: number, width: number, height: number) => [
    box(x, z, t.x, t.z, t.yaw, length, width, height),
  ]
  switch (t.k) {
    case messTray:
      return fixed(l, l * 0.72, l * 0.26)
    case canteen:
      return fixed(l * 0.67, l * 0.47, l)
    case kitbag:
      return fixed(l, l * 0.54, l * 0.54)
    case bunk:
      return fixed(l, l * 0.48, l * 0.92)
    case bookOutFerry:
      return fixed(l, l * 0.215, l * 0.2)
    case gasing:
      return [circle(dx, dz, l * 0.5, l)]
    case kuti:
      return fixed(l, l * 0.84, l * 0.15)
    case zeroPoint:
      return [circle(dx, dz, l * 0.46, l * 0.15)]
    case ketupat:
      return fixed(l * 0.92, l * 0.42, l)
    case peanutSauce:
      return [circle(dx, dz, l * 0.5, l * 0.4)]
    case satay:
      return fixed(l, l * 0.72, l * 0.2)
    case satayCart:
      return fixed(l * 0.92, l * 0.44, l)
    case shell:
      return fixed(l, l * 0.77, l * 0.16)
    case spade:
      return fixed(l * 0.36, l, l * 0.17)
    case pail:
      return [circle(dx, dz, l * 0.426, l)]
    case ball:
      return [circle(dx, dz, l * 0.488, l)]
    case ring:
      return [circle(dx, dz, l * 0.486, l * 0.285)]
    case castle:
      return fixed(l * 0.94, l * 0.87, l * 0.79)
    case umbrella: {
      const pole = circle(dx, dz, l * 0.023, l)
      const bottom = l * 0.638
      return reach < bottom ? [pole] : [pole, { ...circle(dx, dz, l * 0.493, l), bottom }]
    }
    case sandCrab:
      return fixed(l * 0.83, l * 0.43, l * 0.34)
    case cub:
      return [circle(dx, dz, l * 0.486, 0.36), circle(dx, dz, l * 0.25, l)]
    case instant:
      return fixed(l, l * 0.53, l * 0.7)
    case postcard:
      return fixed(l, l * 0.692, l * 0.102)
    case charm:
      return fixed(l, l * 0.601, l * 0.203)
    case planter:
      return fixed(l, l * 0.58, l * 0.69)
    case trailMarker: {
      const stem = circle(dx, dz, 0.117, l)
      return reach < 0.87
        ? [stem]
        : [stem, { ...box(x, z, t.x, t.z, t.yaw, 1.39, 0.171, 1.35), bottom: 0.87 }]
    }
    case keruing:
      return fixed(l * 0.64, l, l * 0.18)
    case petai:
      return fixed(l, l * 0.24, l * 0.104)
    case rhododendron:
      return [circle(dx, dz, l * 0.46, l * 0.28)]
    case giantTaro:
      return [circle(dx, dz, l * (reach < 0.23 * l ? 0.139 : 0.396), l)]
    case taro:
      return fixed(l * 0.79, l, l * 0.123)
    case 15:
    case 16:
    case 54:
    case 55:
    case 56:
    case 57:
    case 21:
    case 19: {
      const [width, height] = vehicleDimensions(t.k, t.route)
      return fixed(l * (t.k === 19 ? 0.98 : 0.97), width, t.height ?? height)
    }
    case 13:
      return fixed(l * 0.92, 0.37, 1.05)
    case 11:
    case 31:
      return fixed(l * 0.62, l * 0.49, l * 0.91)
    case 33:
      return fixed(l, 0.58, 0.9)
    case 34: {
      // Fruit counter below, striped canopy above. The eaves project
      // further out but a small roller can duck under them.
      const counter = fixed(l * 0.885, l * 0.475, l * 0.413)
      const bottom = l * 0.564
      if (reach >= bottom)
        counter.push({ ...box(x, z, t.x, t.z, t.yaw, l * 0.936, l * 0.658, l * 0.791), bottom })
      return counter
    }
    case 30:
      return fixed(l, l * 0.71, l * 0.6)
    case 32:
      return fixed(1.081, 0.82, 1.1)
    case 41:
      return fixed(t.rail ?? l, 0.085, 1.05)
    case 12:
      return [circle(dx, dz, l * 0.48, 0.79)]
    case 45:
      return [circle(dx, dz, 0.112, l * 0.94)]
    case 46:
      return [circle(dx, dz, l * 0.24, l * 0.94)]
    case 47:
      return fixed(l * 0.98, l * 0.405, l * 0.74)
    case 48:
      return fixed(l * 0.78, l * 0.39, l * 0.98)
    case 49:
      return [circle(dx, dz, l * 0.48, l * 0.79)]
    case 50:
      return fixed(l, 0.22 * l, l * 0.97)
    case 51:
      return [circle(dx, dz, l * 0.32, l)]
    case 52:
      return fixed(l * 0.77, l * 0.46, l)
    case 53:
      return fixed(l, l * 0.29, l * 0.52)
    case 8:
    case 36:
      return [circle(dx, dz, 0.178, l)]
    case stoolStack:
      return [circle(dx, dz, 0.2, l * stackHeight)]
    case 62:
      return [circle(dx, dz, reach < l * 0.45 ? l * 0.034 : l * 0.32, l)]
    case 65:
    case 17:
    case 18:
      return [circle(dx, dz, reach < l * 0.54 ? Math.min(0.32, l * 0.043) : l * 0.24, l)]
    case 63: {
      if (t.trailFace !== undefined && reach >= 1.58) return fixed(3.12, 0.14, l)
      const { width, post, upper } = blade(t.stop, t.idx)
      if (reach >= upper) return fixed(width, 0.084, l)
      if (post) {
        const u = post * Math.cos(t.yaw),
          v = -post * Math.sin(t.yaw)
        return [circle(dx - u, dz - v, 0.068, l), circle(dx + u, dz + v, 0.068, l)]
      }
      return [circle(dx, dz, 0.068, l)]
    }
    case 64:
      if (reach > l * 0.71) return fixed(l * 0.295, 0.14, l)
      return [circle(dx, dz, 0.069, l)]
    case 66:
      return fixed(0.42, 0.78, l)
    case 67:
      return [circle(dx, dz, 0.254, l)]
    case 70:
      return fixed(0.448, 0.481, 1.1)
    case 71:
      return fixed(1.366, 0.8, 1.086)
    case 72:
    case 74:
    case 75:
    case 81:
    case 84:
    case 85:
    case 86: {
      const c = Math.cos(t.yaw),
        s = Math.sin(t.yaw)
      // Local X along the long edge, Z across. Keep the air under
      // canopies, goals and the backboard open to a small roller.
      const solid = (
        u: number,
        v: number,
        length: number,
        width: number,
        top: number,
        bottom?: number,
      ): Contact => {
        const b = box(x, z, t.x + u * c + v * s, t.z - u * s + v * c, t.yaw, length, width, top)
        if (bottom !== undefined) b.bottom = bottom
        return b
      }
      if (t.k === 72) {
        const steps = [solid(-0.36, 0, 0.78, 1.008, 1.225)]
        for (let i = 0; i < 6; i++) steps.push(solid(-1.518 + i * 0.138, 0, 0.145, 0.78, 0.196 + i * 0.182))
        for (let i = 0; i < 9; i++) steps.push(solid(0.106 + 0.177 * i, 0, 0.19, 0.733, 1.202 - 0.126 * i))
        for (const f of [-1, 1]) steps.push(solid(-0.36, f * 0.432, 0.75, 0.096, 1.832))
        if (reach > 2.01) steps.push(solid(-0.36, 0, 1.45, 1.45, 2.69, 2.01))
        return steps
      }
      if (t.k === 74)
        return [
          solid(0, 0, l, 0.781, 0.856),
          solid(0, -0.684, 2.52, 0.333, 0.502),
          solid(0, 0.684, 2.52, 0.333, 0.502),
        ]
      if (t.k === 75) {
        const hits = [solid(0, -0.608, 0.298, 0.31, 3.089)]
        if (reach > 2.84)
          hits.push(solid(0, 0.2, 1.83, 0.102, 3.95, 2.84), solid(0, -0.21, 0.159, 0.875, 3.12, 2.91))
        if (reach > 2.66) hits.push(solid(0, 0.559, 0.456, 0.454, 3.1, 2.66))
        return hits
      }
      if (t.k === 81) {
        const hits = [solid(0, 0, 3.42, 3.42, 0.156)]
        for (const i of [-1, 1])
          for (const j of [-1, 1]) hits.push(solid(i * 1.322, j * 1.322, 0.217, 0.217, 2.436))
        if (reach > 2.118) hits.push(solid(0, 0, l, l, 3.51, 2.118))
        return hits
      }
      if (t.k === 84) {
        // The net slopes from the grass at the back towards the
        // crossbar. Approximate it with four overlapping fabric panels.
        const hits: Contact[] = []
        for (let i = 0; i < 4 && reach > i * 0.592; i++)
          hits.push(solid(0, -0.53 + i * 0.334, l, 0.359, (i + 1) * 0.592, i * 0.592))
        for (const f of [-1, 1]) hits.push(solid(f * 3.593, 0, 0.116, 1.42, 2.47))
        if (reach > 2.37) hits.push(solid(0, 0.65, l, 0.124, 2.49, 2.37))
        return hits
      }
      const tennis = t.k === 85,
        y = tennis ? 1.09 : 1.585
      const hits = [solid(0.5 * l - 0.05, 0, 0.123, 0.154, y), solid(-0.5 * l + 0.05, 0, 0.123, 0.154, y)]
      if (tennis || reach > 0.82) hits.push(solid(0, 0, l, 0.05, y, tennis ? 0.137 : 0.82))
      return hits
    }
    case 73:
      return fixed(1.83, 0.793, 1.428)
    case 76:
      return reach > 1.633 ? fixed(1.296, 0.124, l) : [circle(dx, dz, 0.083, l)]
    case 77:
      return fixed(1.311, 0.116, l)
    case 78:
    case 82:
      return [circle(dx, dz, l * 0.494, l)]
    case 79:
      return [circle(dx, dz, 0.032, l)]
    case 80:
      return fixed(1.22, 0.68, 1.1)
    case 83:
      return [circle(dx, dz, 0.052, l)]
    case 14:
    case 20:
    case 39:
      return [circle(dx, dz, reach < l * 0.7 ? 0.065 : t.r, l)]
    case 35: {
      const length = t.platform?.[0] ?? 9
      if (!length) return reach > 1.1 ? fixed(0.158, 0.823, poleHeight) : [circle(dx, dz, 0.094, poleHeight)]
      const c = Math.cos(t.yaw),
        s = Math.sin(t.yaw)
      const offset = (u: number, v: number, w: number, depth: number, h: number) =>
        box(x, z, t.x + c * u + s * v, t.z - s * u + c * v, t.yaw, w, depth, h)
      const pole = (u: number, v: number, r: number, h: number) =>
        circle(dx - c * u - s * v, dz + s * u - c * v, r, h)
      const [left, right] = seat(length)
      const parts = [
        offset(0, -1.075, length, 0.134, 1.3),
        offset((left + right) * 0.5, -0.569, right - left, 0.56, 0.675),
        reach > 1.1
          ? offset(postLocation(length), 0.955, 0.152, 0.835, poleHeight)
          : pole(postLocation(length), 0.955, 0.093, poleHeight),
      ]
      if (reach > 0.76)
        parts.push({ ...offset(length * 0.5 - 1.53, -0.924, 2.41, 0.229, 2.81), bottom: 0.76 })
      if (reach > 1.3) for (const u of pillarPositions(length)) parts.push(pole(u, -1.079, 0.092, ceiling))
      if (reach > 2.46) {
        parts.push({ ...offset(0, -1.092, length, 0.076, 2.79), bottom: 2.46 })
        for (const side of [-1, 1])
          parts.push({ ...offset(side * length * 0.5, -0.457, 0.12, 1.576, 2.87), bottom: 2.47 })
      }
      if (reach > ceiling) parts.push({ ...offset(0, 0, length + 0.24, 2.68, canopyTop), bottom: ceiling })
      for (const u of bollardPositions(length)) parts.push(pole(u, 1.042, 0.081, 0.98))
      return parts
    }
    case 38: {
      // A covered walkway has room underneath, with thin support posts.
      if (reach > 2.55) return fixed(l, 2.54, 3.16)
      const c = Math.cos(t.yaw),
        s = Math.sin(t.yaw)
      return [-1, 1].map((side) =>
        circle(dx - side * c * l * 0.39 + s * 0.91, dz + side * s * l * 0.39 + c * 0.91, 0.092, 2.82),
      )
    }
    default:
      return [circle(dx, dz, t.r, h)]
  }
}

// A sphere meeting a step of height h is supported on its leading edge.
// A smooth ramp just outside the tangent keeps high steps rollable without
// the vertical snap of a box collider. The analytic arc is a lower bound.
export function support(distance: number, r: number, h: number) {
  if (distance <= 0) return h
  if (distance > r * 1.57) return 0
  const tangent = distance < r ? h - r + Math.sqrt(r * r - distance * distance) : 0
  // A ramp extending beyond the nose of the sphere bridges the
  // vertical tangent of a step higher than the centre of the ball.
  const k = clamp(1 - distance / (r * (1.03 + 0.53 * Math.min(1, h / r))), 0, 1)
  const incline = h * (1 - (1 - k) * (1 - k))
  return Math.max(0, tangent, h > r * 0.92 ? incline : h * k * k * (3 - 2 * k))
}
