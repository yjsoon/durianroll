import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { marketSites } from './src/game'
import { flats, local, theta, world } from './src/market'
import { opening } from './src/stock'
import { model } from './src/props'
import { surfaces } from './src/contact'

Object.assign(globalThis, { document: { createElement: () => createCanvas(8, 8) } })
const ray = new T.Raycaster()
for (const index of [71, 58]) {
  const site = marketSites().find((item) => item.id === String(index))!
  const corners = site.points!.map(([x, z]) => local(x, z))
  const low = Math.min(...corners.map((p) => p.f)),
    high = Math.max(...corners.map((p) => p.f))
  const front = Math.min(...corners.map((p) => p.r))
  for (const far of [false, true]) {
    const group = flats(index, far)
    // Work in Seng Poh street coordinates for both ray and clearance tests.
    group.position.setScalar(0)
    group.rotation.set(0, 0, 0)
    group.updateMatrixWorld()
    const body = group.children.find(
      (o) => o instanceof T.Mesh && o.geometry.type === 'BufferGeometry',
    ) as T.Mesh
    const mesh = body.geometry
    mesh.computeBoundingBox()
    const box = mesh.boundingBox!
    assert(box.min.x >= low - 0.315 && box.max.x <= high + 0.315 && box.min.z >= front - 0.92)
    assert.equal(group.children.length, far ? 1 : 12)
    assert(mesh.userData.closed && mesh.index!.array instanceof Uint16Array)
    const triangles = mesh.index!.count / 3
    assert(triangles <= (far ? 1800 : 25000))
    if (!far) {
      // Keep all eight named shops plus the postal lookup panel over the
      // awnings. Test from the centre of the street facing each sign.
      const signs = group.children.filter((o) => o.rotation.y === Math.PI)
      assert.equal(signs.length, 9)
      for (const sign of signs) {
        const from = new T.Vector3(sign.position.x, 1.7, 0)
        // Aim just off the diagonal seam between the label triangles.
        ray.set(from, sign.position.clone().sub(from).setX(0.12).normalize())
        assert(ray.intersectObject(group)[0]?.object === sign, 'Shop or address sign obscured')
      }
    }
    for (const side of [-1, 1]) {
      const end = side > 0 ? high : low
      const out = new T.Vector3(side, 0, -1).normalize()
      const centre = new T.Vector3(end - side * 1.55, 0, front + 1.71)
      // The ribbon windows turn on the diagonal at both levels of detail.
      for (const offset of [-1.1, 1.1]) {
        const target = centre.clone().add(new T.Vector3(out.z, 0, -out.x).multiplyScalar(offset))
        target.y = 5.65
        ray.set(target.addScaledVector(out, 4), out.clone().negate())
        const [hit] = ray.intersectObject(body)
        assert(hit && Math.abs(hit.distance - 4) < 0.04 && hit.face!.normal.dot(out) > 0.999)
      }
      const pos = world(centre.x + 0.45 * out.x, centre.z + 0.45 * out.z)
      const [touch] = surfaces(site, pos.x, pos.z, 0.6)
      assert(Math.abs(touch.distance - 0.45) < 0.11, 'Collision follows the angled glass')
      if (far) continue
      const plate = group.children.find((o) => o.position.y > 7 && o.rotation.y * side > 0)!
      assert(plate && plate.getWorldDirection(new T.Vector3()).dot(out) > 0.999)
      const laneSide = side === (index === 71 ? 1 : -1)
      const from = new T.Vector3(laneSide ? 50 : end + side * 6, 3.7, 0)
      ray.set(
        from,
        plate.position
          .clone()
          .sub(from)
          .add(new T.Vector3(0, 0.11, 0))
          .normalize(),
      )
      assert(ray.intersectObject(group)[0]?.object === plate, 'Block number obscured')
    }
    console.log(index, far ? 'far' : 'near', triangles, 'triangles, both corner bays and lane clear')
  }
}

// Check the actual model's protruding valance. Each counter faces into
// the lane with room for a loaded, ramp-sized durian between the eaves.
const shops = opening()
  .filter((t) => t.k === 34)
  .sort((a, b) => local(a.x, a.z).f - local(b.x, b.z).f)
assert.equal(shops.length, 2)
const lane: number[] = []
for (const [i, shop] of shops.entries()) {
  const { f, r } = local(shop.x, shop.z)
  const direction = i ? -1 : 1
  assert.equal(Math.sign(Math.sin(shop.yaw - theta)), direction)
  const geo = model(shop.k)
    .clone()
    .scale(shop.s, shop.s, shop.s)
    .rotateY(shop.yaw - theta)
    .translate(f, 0, r)
  geo.computeBoundingBox()
  const { min, max } = geo.boundingBox!
  assert(min.x > 46.54 && max.x < 55.51, 'Canopy must clear the flats')
  lane.push(i ? min.x : max.x)
  const edge = world(lane[i], r)
  const low = surfaces(shop, edge.x, edge.z, 0.6)
  assert(low.length === 1 && low[0].distance > 0.27, 'Overhang is clear at street level')
  const tall = surfaces(shop, edge.x, edge.z, 2.1)
  assert(tall.length === 2 && Math.abs(tall[1].distance) < 0.02, 'Canopy stops taller rollers')
}
assert(lane[1] - lane[0] > 4.38)
console.log('Two market stalls,', (lane[1] - lane[0]).toFixed(2), 'm between the awnings')
