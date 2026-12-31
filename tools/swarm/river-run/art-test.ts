// Run with node --import tsx tools/swarm/river-run/art-test.ts
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { LiteRenderer } from '../../../src/lite'
import { Run } from '../../../src/swarm/river-run/run'
import { RiverView } from '../../../src/swarm/river-run/view'
import { river, input } from './play'

Object.assign(globalThis, {
  innerWidth: 384,
  innerHeight: 216,
  devicePixelRatio: 1,
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {}, remove() {} }) },
})

for (const route of ['surf', 'giant']) {
  const game = new Run(river, route === 'giant')
  const renderer = new LiteRenderer()
  const view = new RiverView(game, renderer)
  const mesh = (name: string) => {
    const nodes = view.scene.getObjectsByProperty('name', name)
    assert.equal(nodes.length, 1, name)
    assert(nodes[0] instanceof T.Mesh)
    return nodes[0]
  }
  const signs = mesh('Quay lettering and shutters')
  const skyline = mesh('Riverside skyline')
  const foam = mesh('Bumboat wakes')
  const shade = mesh('Hull shade')
  assert(shade instanceof T.InstancedMesh)
  assert.equal(signs.material.map.image.width, 1024)
  assert.notEqual(signs.material.map.image, skyline.material.map.image)
  for (const m of [signs, skyline]) {
    assert.notEqual(m.material.map.image, renderer.domElement)
    assert.equal(m.geometry.attributes.uv.count, m.geometry.attributes.position.count)
    assert(m.geometry.attributes.uv.array.every((v: number) => v >= 0 && v <= 1))
  }
  const riverMesh = view.scene.getObjectByName('River')!.children[0] as T.Mesh
  assert.equal(riverMesh.material.userData.durianEye, undefined)
  assert(view.scene.getObjectByName('Anderson Bridge'))
  assert(view.scene.getObjectByName('Asian Civilisations Museum'))
  let disposed = 0,
    wakeFrames = 0,
    maxTriangles = 0
  for (const o of [signs.material.map, skyline.material.map, shade])
    o.addEventListener('dispose', () => disposed++)
  for (let tick = 0; tick < 31 * 90; tick++) {
    view.step(1 / 90, ...input(game, route))
    if (tick % 90) continue
    view.draw(1 / 30)
    assert(Number.isFinite(view.shell.position.y))
    if (foam.visible) {
      assert(shade.count > 0 && shade.count <= game.fleet.length)
      assert(foam.geometry.drawRange.count > 0)
      wakeFrames++
    }
    // Count the geometry submitted at this camera, before clipping.
    let triangles = 0
    view.scene.traverseVisible((o) => {
      if (!(o instanceof T.Mesh) || (o.frustumCulled && !renderer.frustum.intersectsObject(o))) return
      const g = o.geometry
      const vertices = Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position.count)
      triangles += (vertices / 3) * (o instanceof T.InstancedMesh ? o.count : 1)
    })
    maxTriangles = Math.max(maxTriangles, triangles)
  }
  assert(maxTriangles > 0 && maxTriangles < 115000, route + ' peak ' + maxTriangles)
  assert(wakeFrames > 0)
  if (game.giant) {
    assert(view.camera.near >= 1)
    assert(game.returned)
    assert(game.fleet.every((b) => game.taken.has(b.item.id)))
    assert.equal(shade.count, 0)
    assert(!foam.visible)
  } else assert(game.surfed)
  view.dispose()
  assert.equal(disposed, 3)
  assert.equal(view.scene.children.length, 0)
  console.log({ route, wakeFrames, maxTriangles })
}
