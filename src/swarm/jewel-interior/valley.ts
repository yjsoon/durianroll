import * as T from 'three'
import { Art, cream, gold, ink, mat, white } from '../../art'
import { mulberry, segDist } from '../../geo'
import { airGeo } from '../../jets'
import { Batch } from '../../landmarks'
import { sides, sign, tau, type XYZ } from './airport'
import { bearing, centre, height, hole, planters, pool, trainX } from './trip'

function circle(r: number, y: number, a: number): XYZ {
  return [r * Math.sin(a), y, r * Math.cos(a)]
}

// A triangulated steel diagrid climbs from the galleries then turns back
// down towards an open oculus, rather than capping the fall with a disk.
export function canopy() {
  const b = new Batch()
  const profile = [[3.6, 24.5], [5, 27], [8, 29.5], [12, 31], [17, 32], [22, 32], [27, 31.3], [32, 29], [36, 26], [39, 22], [41, 17]]
  const point = (i: number, j: number) => circle(profile[j][0], profile[j][1], tau * (i + (j % 2) / 2) / 36)
  const glass = [0x98e7f6, 0x75d1ee, 0xc2f3fa, 0x8fdff7, 0xafeffd]
  for (let j = 0; j + 1 < profile.length; j++) for (let i = 0; i < 36; i++) {
    const a = point(i, j), d = point(i + 1, j), p = point(i, j + 1), q = point(i + 1, j + 1)
    b.tri(a, d, j % 2 ? q : p, glass[(j + 2 * i) % 5])
    b.tri(p, q, j % 2 ? a : d, glass[(2 * j + 3 * i) % 5])
    b.rod(a, d, j ? 0.085 : 0.23, white, 3)
    b.rod(a, p, 0.1, white, 3)
    b.rod(j % 2 ? a : d, j % 2 ? q : p, 0.07, cream, 3)
  }
  return b.build('Glass canopy')
}

export function valley() {
  const b = new Batch(), plants = new Batch(), root = new T.Group(), rand = mulberry(41)
  const rings = [hole, pool, 7.82, 8.04, 11.8, 12, 15, 18, 21, 24, 24.2, 27.9, 28.08, 30]
  const paving = [0x168fa8, 0xfff6c7, 0x058b88, 0xffe7b4, 0xdd935c, 0xe7ab75, 0xf4c38b, 0xf0bb80, 0xf5c792, 0xffedc2, 0xffdba9, 0xf28959, 0xf7c695]
  for (let i = 0; i < 96; i++) {
    const a = i * tau / 96, d = a + tau / 96
    for (let j = 0; j < rings.length - 1; j++) {
      const inner = rings[j], outer = rings[j + 1]
      const y = height(inner, 0), h = height(outer, 0)
      b.quad(circle(inner, y, a), circle(inner, y, d), circle(outer, h, d), circle(outer, h, a),
        j >= 5 && j <= 8 && (i % 8 === 7 || i % 8 === 0) ? 0xffe1ab : paving[j])
    }
    b.rod(circle(12, 0.01, a), circle(24, 6.01, a), 0.019, 0xc78c61, 3)
    if (Math.cos(a + tau / 192) > 0.981) continue
    const az = a + tau / 192, x = Math.sin(az), z = Math.cos(az)
    b.quad(circle(30, 6, a), circle(30, 6, d), circle(36, 6, d), circle(36, 6, a), 0x167949)
    b.rod(circle(30, 7.08, a), circle(30, 7.08, d), 0.085, cream)
    b.rod(circle(30, 6, a), circle(30, 7.08, a), 0.054, ink)
    plants.orb(x * 32.7, 6.1, z * 32.7, 2.1, 0.8 + rand(), 2.1, i % 3 ? 0x167949 : 0x5cb637, 6, 3)
    // Stacked galleries, warm shop light, planting over the balustrades.
    for (let k = 0; k < 3; k++) {
      const r = 36 + k * 1.9, y = 6 + k * 4.8
      b.box(x * r, y, z * r, r * 0.067, 4.8, 0.88, i % 2 ? 0x216576 : 0x338495, -az)
      b.box(x * (r - 0.44), y, z * (r - 0.44), 0.12, 4.8, 0.15, cream, -az)
      b.box(x * r, y + 4.1, z * r, r * 0.069, 0.7, 3.6, white, -az)
      b.box(x * (r - 0.63), y + 3.7, z * (r - 0.63), r * 0.055, 0.13, 0.2, gold, -az)
      plants.orb(x * (r - 1.15), y + 5.2, z * (r - 1.15), 1.9, 0.82 + rand(), 1.9, [0x167759, 0x459e42, 0x73b941][i % 3], 5, 3)
    }
    if (i % 3 === 1) {
      const y = 20 + rand() * 2.7
      plants.rod([x * 38, 15, z * 38], [x * 37, y, z * 37], 0.28, 0x845d3f)
      plants.orb(x * 37, y, z * 37, 4, 2.8, 4, i % 2 ? 0x209355 : 0x7fbf41, 7, 4)
    }
  }
  const trees = planters.map(([x, z], i) => {
    const plants = new Batch()
    const y = height(x, z), top = y + 6 + rand() * 5, palm = i % 3 === 0
    plants.drum(x, y - 0.78, z, 1.49, 1.66, 0xbd8058, 14)
    plants.drum(x, y + 0.8, z, 1.55, 0.18, cream, 14)
    plants.orb(x, y + 1.15, z, 1.48, 0.75, 1.48, 0x167949, 9, 4)
    plants.rod([x, y + 0.9, z], [x, top, z], palm ? 0.17 : 0.26, 0x86512d, 7)
    for (let j = 0; j < 9; j++) {
      const angle = j * 2.4, u = Math.sin(angle), v = Math.cos(angle)
      plants.orb(x + u * 0.91, y + 1.13, z + v * 0.91, 0.8, 0.41 + rand() * 0.8, 0.77, [0x008463, 0x64b82e, 0xa0d537][j % 3], 5, 3)
      if (j % 2) plants.orb(x + u * 1.12, y + 1.83, z + v * 1.12, 0.32, 0.42, 0.32, i % 2 ? 0xfa5b81 : gold, 5, 2)
      if (palm) {
        const tip: XYZ = [x + u * 3.6, top - rand() * 1.8, z + v * 3.6]
        const mid: XYZ = [x + u * 1.7, top + 0.86, z + v * 1.7]
        for (const side of sides) {
          const q: XYZ = [mid[0] + v * side * 0.67, mid[1] - 0.32, mid[2] - u * side * 0.67]
          plants.tri([x, top, z], mid, q, side > 0 ? 0x4da626 : 0x8fcf32)
          plants.tri(q, mid, tip, side > 0 ? 0x108455 : 0x67bb34)
        }
      } else if (j < 5) {
        const h = top + rand() * 1.7
        plants.rod([x, top - 2, z], [x + u * 1.75, h, z + v * 1.75], 0.11, 0x935d38)
        plants.orb(x + u * 1.75, h, z + v * 1.75, 2.34, 2.06, 2.34, [0x13835b, 0x319e46, 0x88be36, 0x5dbf32, 0x9dd938][j], 7, 4)
      }
    }
    const tree = plants.build('Tree')
    root.add(tree)
    return { x, z, tree }
  })
  const rail = new Art(), guide = new T.Group(), trains = new T.Group()
  rail.box(0x8399ac, 0, 9.615, 0, 86, 1.37, 3.26)
  for (const d of sides) {
    rail.box(ink, 0, 10.46, d * 1.08, 86, 0.32, 0.31)
    rail.box(cream, 0, 9.85, d * 1.65, 86, 0.66, 0.12)
    const car = new T.Mesh(airGeo(3), mat)
    car.position.x = d * 6.1
    trains.add(car)
  }
  guide.rotation.y = bearing
  guide.position.set(centre[0], 0, centre[1])
  guide.add(rail.mesh(false), trains)
  const pad = new Art()
  pad.cyl(0xffb525, 9, 0.023, 3, 4.6, 0.04)
  pad.cyl(0x154b60, 9, 0.05, 3, 4.24, 0.03)
  for (const side of sides) pad.ground(white, 9 + 0.45 * side, 0.078, 3, 1.38, 0.26, -side * 0.78)
  pad.ground(gold, 28.5, 6.02, 0, 2.9, 5.4)
  sign(root, 'Exit    /    Changi', 29.8, 8.7, 0, 7.2, 1.3, -Math.PI / 2)
  sign(root, '↑   T3   ·   Link bridge', 0, 12.2, 30, 8.7, 1.13, Math.PI)
  sign(root, 'Forest Valley', 0, 12.2, 30.06, 8.7, 1.13, 0, '#075f51', '#fff4d5')
  sign(root, 'Skytrain  ↑', 9, 2.6, -2, 3.5, 0.7)
  for (const side of sides) b.rod([9 + side * 1.62, 0, -2], [9 + side * 1.62, 2.5, -2], 0.042, ink)
  root.add(guide, b.build('Forest Valley'), plants.build('Terraces'), pad.mesh(false))
  return {
    root,
    move(time: number) { trains.position.set(trainX(time), 10.6, 0) },
    clearView(x: number, z: number, u: number, v: number) {
      for (const t of trees) t.tree.visible = segDist(t.x, t.z, [x, z], [u, v]) > 1.7 && Math.hypot(u - t.x, v - t.z) > 3.5
    },
  }
}
