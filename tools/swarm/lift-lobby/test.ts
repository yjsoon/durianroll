import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { Group, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { Art } from '../../../src/art'
import { deckArt } from '../../../src/deck-art'
import type { Pt } from '../../../src/geo'
import type { Flat } from '../../../src/housing'
import { planDeck } from '../../../src/void-deck'

let canvases = 0
Object.assign(globalThis, {
  document: { createElement: () => { canvases++; return createCanvas(8, 8) } },
})

let shared: MeshBasicMaterial | undefined
for (const [id, yaw] of [[42, 0.39], [43, -2.17]]) {
  const x = 113, z = -417, side = id % 2 ? 1 : -1
  const home: Flat = [id, '10A', 'Test Street', '000000', 12, 1998, x, z, x, z - 8, yaw, 19]
  const ring: Pt[] = [[106, -433], [121, -433], [121, -413], [106, -413]]
  const deck = planDeck(home, ring)!
  const group = new Group(), art = new Art()
  const cover = deckArt(group, art, deck, x, z, 0x31716d, 0)
  const geo = art.geo()
  const original = geo.index!.array.slice()
  const lift = deck.piers[0]
  const front = deck.point(side * 2.7, 1.5)
  const behind = deck.point(side * 2.7, 8)
  const reveal = (target: Pt, eye: Pt = target, d = 0.85) => cover.reveal(geo, ...target, ...eye, d)
  const distant: Pt = [lift.x + 11.1, lift.z]
  const between: Pt = [lift.x + 10, lift.z]
  reveal(distant)
  reveal(between)
  assert.equal(group.children.length, 0, 'Distant or hysteresis-only points never allocate a detail mesh')
  reveal(front, behind)
  assert.equal(group.children.length, 0, 'A cut lift does not allocate hidden detail')
  assert.notDeepEqual(geo.index!.array, original)
  reveal(front)
  assert.deepEqual(geo.index!.array, original, 'Existing lift triangles restore unchanged')
  const mesh = group.children[0] as Mesh
  assert(mesh instanceof Mesh && mesh.visible)
  assert.equal(mesh.geometry.index!.count / 3, 8, 'One quad per indicator, call panel, level plaque and board')
  assert(!mesh.castShadow)
  const material = mesh.material as MeshBasicMaterial
  assert(material instanceof MeshBasicMaterial)
  assert.equal(material.map!.image.width * material.map!.image.height * 4, 512 * 1024)
  assert.equal(material, shared ?? material, 'Hands and rotations share one atlas')
  shared = material
  const normal = mesh.geometry.attributes.normal
  assert(new Vector3().fromBufferAttribute(normal, 0).dot(new Vector3(Math.sin(yaw), 0, Math.cos(yaw))) > 0.999)
  assert(new Vector3().fromBufferAttribute(normal, 12).dot(new Vector3(-side * Math.cos(yaw), 0, side * Math.sin(yaw))) > 0.999)
  reveal(between)
  assert(mesh.visible, 'Visible artwork stays in the hysteresis band')
  reveal(distant)
  assert(!mesh.visible)
  reveal(front)
  reveal(front, behind)
  assert(!mesh.visible, 'Art follows the existing lift cutaway')
  reveal(front)
  assert(mesh.visible)
  reveal(front, front, 0)
  assert(!mesh.visible, 'A high camera or large roll hides the art')
  reveal(front)
  assert.equal(group.children.length, 1)
  assert.equal(group.children[0], mesh, 'Re-entry reuses the existing deck mesh')
  geo.dispose()
  mesh.geometry.dispose()
}
assert.equal(canvases, 1, 'Paint one atlas for both decks')
console.log('Lift lobby: mirrored placement, camera cutaway, near LOD, reuse and eight-triangle budget passed')
