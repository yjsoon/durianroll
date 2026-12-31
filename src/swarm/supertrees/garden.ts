import * as T from 'three'
import { Batch, landmarks, pocketLandmark } from '../../landmarks'
import { cream, gold, white, teal } from '../../art'
import { stencil } from '../../stencil'
import { mulberry, segDist, type Pt } from '../../geo'
import { bearing, half, height, petals, platform, pond, start, trail, trees, type Grove } from './grove'

type V = [number, number, number]
const tau = 2 * Math.PI,
  steel = 0x455671,
  plum = 0x832866,
  rose = 0xf04a9c
const sides = [-1, 1]
const leaves = [0x247359, 0x319867, 0x89c845, 0xc2de4d, 0x51b450]

function crown({ x, z, h, r }: (typeof trees)[number]) {
  const b = new Batch(),
    count = 14
  const pt = (i: number, rad: number, y: number): V => [
    x + r * rad * Math.cos((i * tau) / count),
    h * y,
    z + r * rad * Math.sin((i * tau) / count),
  ]
  b.drum(x, 0, z, r * 0.93, h * 0.78, 0x25534e, count, r * 0.68)
  b.drum(x, h * 0.77, z, r, h * 0.137, plum, count, r * 1.68)
  b.drum(x, h * 0.91, z, r * 1.7, 0.35, 0xff93cd, count)
  if (h === 50) {
    b.drum(x, 39, z, 8.1, 4, steel, 20, 10)
    b.drum(x, 43, z, 11, 0.9, white, 20)
    b.drum(x, 43.9, z, 8, 2, rose, 20)
  }
  for (let i = 0; i < count; i++) {
    const waist = pt(i + 0.26, 0.88, 0.57),
      joint = pt(i + 0.6, 1.48, 0.81)
    const top = pt(i + 1.2, 3.25, 1)
    b.rod(pt(i, 1, 0), waist, 0.135, i % 2 ? plum : rose)
    b.rod(waist, joint, 0.18, 0xbd3485)
    b.rod(joint, top, 0.19, rose)
    b.rod(joint, pt(i - 0.8, 3.25, 1), 0.12, plum)
    b.rod(joint, pt(i + 0.6, 2.45, 0.94), 0.09, 0xff92c1)
    b.rod(top, pt(i + 2.2, 3.25, 1), 0.17, 0xfc81c5)
    b.rod(pt(i, 2.45, 0.94), pt(i + 1, 2.45, 0.94), 0.11, plum)
    for (let j = 0; j < 10; j++) {
      const y = j * 0.067,
        a = i + 0.4 * y,
        radius = 0.956 - y * 0.22
      b.quad(
        pt(a, radius, y),
        pt(a, radius, y + 0.066),
        pt(a + 1, radius, y + 0.066),
        pt(a + 1, radius, y),
        leaves[(i * 3 + j + (j > 6 ? 2 : 0)) % 5],
      )
      if ((j + i) % 3 === 1) {
        const p = pt(a + 0.5, radius, y + 0.043)
        b.orb(...p, 0.51, 0.87, 0.51, leaves[(i + j * 2) % 5], 5, 3)
        b.orb(...pt(a + 0.51, radius + 0.13, y + 0.055), 0.31, 0.32, 0.31, petals[(i + 2 * j) % 3], 4, 2)
      }
    }
  }
  return b.build('Vertical garden')
}

function path(b: Batch, points: Pt[], width: number, y: number, color: number) {
  // Flat paving needs no buried side faces. Join adjacent ribbons at a
  // shared cross section, including the ring paths around the towers.
  const edge = (i: number, side: number): V => {
    const [x, z] = points[i]
    const a = bearing(points[Math.max(0, i - 1)], points[Math.min(i + 1, points.length - 1)])
    return [x + (Math.cos(a) * width * side) / 2, y, z + (Math.sin(a) * width * side) / 2]
  }
  for (let i = 1; i < points.length; i++) {
    b.quad(edge(i - 1, -1), edge(i - 1, 1), edge(i, 1), edge(i, -1), color)
  }
}

function gardens(r: Grove) {
  const b = new Batch(),
    rand = mulberry(172297319)
  b.box(880, -0.55, 335, 565, 0.48, 526, 0x8ed35a)
  // Beyond the park, the reservoir, downtown silhouettes and the real
  // landmark miniatures stay in the same metre frame as the towers.
  b.box(210, -0.55, 100, 750, 0.47, 1420, 0x39badb)
  for (let i = 0; i < 44; i++) {
    const h = 32 + rand() * 176,
      x = 40 + rand() * 305,
      z = -349 + rand() * 900
    b.box(x, 0, z, 28, h, 34, i % 2 ? 0x6f95be : 0x7dbac3)
    b.box(x, h, z, 23, 4, 29, cream)
  }
  for (const p of r.survey.paths) path(b, p, 3.7, -0.02, 0xf2d098)
  path(b, [start, r.walk.lifts[0]], 4.6, 0.012, 0xffe1a8)
  path(b, trail.slice(1), 3.7, 0.015, 0xffdda4)
  path(b, trail.slice(1), 0.18, 0.021, teal)
  path(b, [start, r.walk.lifts[0]], 0.16, 0.023, 0xe39133)
  for (let i = 0; i < 88; i++) {
    const a = (i * tau) / 88,
      radius = 108 + rand() * 22,
      h = 5 + rand() * 9
    const x = 880 + radius * Math.cos(a),
      z = 338 + radius * Math.sin(a)
    b.drum(x, 0, z, 0.42, h, 0x995948, 5)
    b.orb(x, h, z, 7, 3.4, 7, leaves[i % 5], 7, 3)
  }
  for (const { x, z, r } of trees) b.drum(x, -0.067, z, r * 2.6, 0.018, 0x6cb853, 18)
  const paving = b.build('Bay South')
  const beds = new Batch()
  for (let i = 0; i < 350; i++) {
    const x = 803 + rand() * 157,
      z = 253 + rand() * 168
    // Keep the entire low camera boom clear, including behind spawn.
    if (
      Math.hypot(x - start[0], z - start[1]) < 7 ||
      Math.hypot(x - pond.x, z - pond.z) < 10 ||
      segDist(x, z, start, r.walk.lifts[0]) < 3.7 ||
      trail.some((p, i) => i && segDist(x, z, trail[i - 1], p) < 3.3)
    )
      continue
    beds.orb(x, 0, z, 1.38, 0.32, 1, leaves[i % 5], 5, 2)
    beds.orb(x, 0.32, z, 0.24, 0.23, 0.24, petals[i % 3], 4, 2)
  }
  for (let i = 0; i < 49; i++) {
    const x = 830 + i * 0.45
    for (const side of sides) {
      if (side < 0 && Math.abs(x - 841) < 3) continue
      const z = 370.3 + (x - 830.8) * 0.18 + side * (2.83 + 0.24 * rand())
      const h = 0.36 + 0.36 * rand()
      beds.orb(x, 0, z, 0.57, h, 0.58, leaves[i % 5], 6, 4)
      beds.orb(x, h, z, 0.18, 0.14, 0.18, petals[(i >> 2) % 3], 5, 3)
      beds.orb(x, h + 0.03, z - side * 0.14, 0.09, 0.09, 0.09, cream, 5, 2)
    }
  }
  const { x, z, radius } = pond
  const basin = new Batch()
  basin.drum(x, -0.065, z, radius, 0.071, 0x24cedc, 48)
  for (let i = 0; i < 36; i++) {
    const a = (i * tau) / 36
    for (const r of [radius, 2.6]) {
      const u = x + r * Math.cos(a),
        v = z + r * Math.sin(a)
      basin.drum(u, 0.02, v, r === radius ? 0.62 : 0.19, 0.04, i % 2 ? 0x299867 : 0xd4f463, 8)
      if (i % 3 === 1) basin.orb(u, 0.13, v, 0.14, 0.14, 0.14, 0xff80b4, 6, 3)
    }
  }
  for (const [x, z, text, color] of [
    [838, 368.9, 'GARDEN', teal],
    [838, 373.8, 'SKYWAY', plum],
  ] as const) {
    beds.box(x, 0, z, 0.11, 1.55, 0.11, steel)
    beds.box(x, 1.13, z, 0.12, 0.56, 2.08, color)
    stencil(beds, text, (u, v) => [x - 0.065, 1.42 + v, z + u], 1.76, 0.31, white)
  }
  paving.add(basin.build('Lily pond'))
  return { ground: paving, planting: beds.build('Flower trail') }
}

function crossing(r: Grove) {
  const b = new Batch(),
    w = r.walk
  // Shared cross sections keep the soffit closed through each bend.
  const section = (s: number) => {
    const [x, z] = w.at(s),
      a = bearing(w.at(s - 1.8), w.at(s + 1.8))
    return (o: number, y: number): V => [x + Math.cos(a) * o, height + y, z + Math.sin(a) * o]
  }
  let p = section(1.25)
  for (let i = 1; i <= 88; i++) {
    const s = 1.25 + ((w.length - 2.5) * i) / 88,
      q = section(s)
    b.quad(p(-half, 0), p(half, 0), q(half, 0), q(-half, 0), i % 2 ? 0xffce64 : 0xffd878)
    b.quad(p(-half, -0.46), p(half, -0.46), q(half, -0.46), q(-half, -0.46), plum)
    for (const side of sides) {
      const h = half * side
      b.quad(p(h, 0), q(h, 0), q(h, -0.46), p(h, -0.46), gold)
      b.quad(p(h, 0.012), p(h * 0.87, 0.012), q(h * 0.87, 0.012), q(h, 0.012), 0xe48b30)
      b.rod(p(h, 0), p(h, 1.18), 0.054, i % 4 ? steel : plum)
      for (const y of [0.18, 0.56, 1.13])
        b.rod(p(h, y), q(h, y), y > 1 ? 0.075 : 0.026, y > 1 ? white : steel)
      if (i % 6 === 0) {
        const tower = trees[i < 45 ? 2 : 1]
        b.rod(q(h, 1.18), q(h, 4), 0.047, steel)
        b.rod(q(h, 4), [tower.x, 35, tower.z], 0.057, cream)
        b.drum(...q(h, 0), 0.12, 1.38, rose, 6)
      }
    }
    if (i % 2 === 0) b.quad(q(-2, 0.014), q(-1.87, 0.014), p(-0.74, 0.014), p(-0.87, 0.014), 0xeeb454)
    p = q
  }
  for (const [i, [x, z]] of w.lifts.entries()) {
    const t = trees[i ? 1 : 2]
    b.drum(x, -0.03, z, platform, 0.06, plum, 24)
    b.drum(x, 0.031, z, 1.08, 0.011, gold, 24)
    for (const side of sides) {
      const a = bearing([x, z], [t.x, t.z]) + side * 0.5
      b.drum(x + 2.42 * Math.sin(a), 0, z - 2.42 * Math.cos(a), 0.13, height + 1, steel, 7)
    }
    b.box(x + 2, 2.65, z, 0.18, 0.86, 2.4, plum)
    stencil(b, 'LIFT', (u, v) => [x + 1.9, 3.08 + v, z + u], 1.8, 0.52, white)
  }
  return b.build('OCBC Skyway')
}

export function landscape(r: Grove) {
  const root = new T.Group(),
    deck = crossing(r),
    { ground, planting } = gardens(r)
  const lift = new Batch()
  lift.drum(0, -0.25, 0, platform, 0.28, plum, 24)
  lift.drum(0, 0.03, 0, platform - 0.22, 0.012, gold, 24)
  const cars = r.walk.lifts.map(([x, z]) => {
    const car = lift.build('Lift floor')
    car.position.set(x, height, z)
    return car
  })
  const wave = new Batch()
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24
    wave.orb(Math.sin(a), 0, Math.cos(a), 0.045, 0.085, 0.045, i % 2 ? 0xfffb98 : white, 4, 2)
  }
  const lights = wave.build('Orchid wave')
  root.add(deck, ground, planting, lights, ...cars, ...trees.map(crown))
  for (const site of landmarks) {
    if (
      !['Marina Bay Sands', 'Singapore Flyer', 'Flower Dome', 'Cloud Forest', 'ArtScience Museum'].includes(
        site.name,
      )
    )
      continue
    const mesh = pocketLandmark(site.name) ?? site.make()
    mesh.position.set(site.x, 0, site.z)
    root.add(mesh)
  }
  return { root, ground, deck, cars, lights }
}
