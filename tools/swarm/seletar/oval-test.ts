// node --import tsx tools/swarm/seletar/oval-test.ts
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { field } from '../../../src/swarm/seletar/field'
import { flights, benches, trees } from '../../../src/swarm/seletar/trail'

Object.assign(globalThis, { document: { createElement: () => createCanvas(8, 8) } })
for (const giant of [false, true]) {
  const scene = new T.Scene()
  const { world } = field(scene, giant)
  scene.updateMatrixWorld(true)
  const atlas = world.getObjectByName('Oval enamel and shutters')
  assert(atlas instanceof T.Mesh)
  assert.equal(atlas.material.map.image.width, 512)
  assert.equal(atlas.material.map.image.height, 512)
  assert.equal(atlas.geometry.attributes.uv.count, atlas.geometry.attributes.position.count)
  assert(atlas.geometry.attributes.uv.array.every((v: number) => v > 0 && v < 1))
  let triangles = 0,
    meshes = 0,
    maps = 0
  const p = new T.Vector3()
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    meshes++
    if (o.material.map) maps++
    const pos = o.geometry.attributes.position
    triangles += (o.geometry.index?.count ?? pos.count) / 3
    for (let i = 0; i < pos.count; i++) {
      const { x, y, z } = p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
      assert(Number.isFinite(x + y + z))
      if (y < 0.04) continue
      assert(!(x >= -150 && x <= -25 && z >= -48 && z <= -34), 'Taxi curve obstruction')
      if (Math.abs(x) >= 32 || z <= -3 || z >= 21) continue
      // On the public side only existing park obstacles can rise off the
      // ground. The small fruit can pass beneath the tree crowns.
      const tree = trees.some((u) => Math.abs(u - x) <= 0.351 && Math.abs(z - 16) <= 0.351)
      const crown = y >= 3 && trees.some((u) => Math.abs(u - x) <= 5.51 && Math.abs(z - 16) <= 5.51)
      const bench = benches.some((u) => Math.abs(u - x) <= 1.251 && Math.abs(z - 11) <= 0.351)
      assert(tree || crown || bench, 'Untracked obstacle at ' + p.toArray())
    }
  })
  assert.equal(maps, 1)
  assert(meshes <= 15)
  assert(triangles < (giant ? 20000 : 34000))
  for (const { x } of flights) {
    // The fence, boards and flowers must remain beneath the aircraft
    // sightline at each pad, both head-on and on approach.
    for (const dx of [-6, 0, 6]) {
      const eye = new T.Vector3(x, giant ? 34 : 1.14, giant ? 32 : 2.38)
      const to = new T.Vector3(x + dx, 1.25, -34).sub(eye)
      const ray = new T.Raycaster(eye, to.clone().normalize(), 0, to.length())
      assert.equal(ray.intersectObjects(scene.children, true).length, 0)
    }
  }
  console.log({ giant, meshes, maps, triangles })
}
