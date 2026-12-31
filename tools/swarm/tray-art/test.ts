// node --import tsx tools/swarm/tray-art/test.ts
// Runs on the bare branch. With integrate.patch applied it also checks that
// the game serves this art for prop 31 and the hall's back wall.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { cream, ink, mat, teal } from '../../../src/art'
import { Pile } from '../../../src/cargo-draw'
import { surfaces } from '../../../src/contact'
import { makeProp } from '../../../src/items'
import { hallLocal, hallYaw } from '../../../src/market'
import { model, smallModel, specs } from '../../../src/props'
import { opening } from '../../../src/stock'
import { lettering } from '../../../src/swarm/tray-art/lettering'
import { returnCounter, signTurn, trolley } from '../../../src/swarm/tray-art/trolley'

const box = (g: T.BufferGeometry) =>
  new T.Box3().setFromBufferAttribute(g.attributes.position as T.BufferAttribute)
const triangles = (g: T.BufferGeometry) => g.index!.count / 3
const near = trolley(),
  far = trolley(true),
  fixed = returnCounter()

// The old rack's outline, measured from the model at c4db093 (732 triangles).
const outline = new T.Box3(new T.Vector3(-0.345, 0.003, -0.218), new T.Vector3(0.345, 0.9265, 0.218))
const span = specs[31][1]
for (const g of [near, far]) {
  const b = box(g)
  assert(outline.containsBox(b), 'outgrew the old rack')
  const size = b.getSize(new T.Vector3())
  assert(size.x > 0.64 && size.y > 0.91 && size.z > 0.4, 'shrank inside the old rack')
  // The untouched contact box still wraps the visible body.
  const hit = surfaces(makeProp('cart', 31, 0, 0, 0), 1, 0, 0.6)[0]
  assert(Math.abs(1 - hit.distance - (size.x * span) / 2) < 0.05, 'contact edge drifted from the art')
  assert(Math.abs(hit.top - b.max.y * span) < 0.05, 'contact height drifted from the art')
}

// Phone budget. The far cart must undercut the rack it replaces.
assert(triangles(near) <= 1450 && near.attributes.position.count <= 2800)
assert(triangles(far) <= 240)
assert(triangles(fixed) <= 1000)

// Both renderers cull backs of closed models, so every face must be wound
// the way its normal points. Enamel paint is lit from above instead; it must
// face straight out of one side of the sign.
const board = new T.Vector3(Math.sin(signTurn), 0, Math.cos(signTurn))
for (const [name, g] of Object.entries({ near, far, fixed })) {
  assert(g.userData.closed, name + ' is drawn twice as often as it needs')
  const { position: p, normal: n } = g.attributes
  const v = [0, 1, 2].map(() => new T.Vector3()),
    normal = new T.Vector3()
  let front = 0,
    back = 0
  for (let i = 0; i < g.index!.count; i += 3) {
    const at = [0, 1, 2].map((j) => g.index!.getX(i + j))
    at.forEach((k, j) => v[j].fromBufferAttribute(p, k))
    const face = v[1].sub(v[0]).cross(v[2].sub(v[0])).normalize()
    assert(Math.abs(face.length() - 1) < 1e-4, name + ' has an empty face')
    normal.fromBufferAttribute(n, at[0])
    if (face.dot(normal) > 0.9) continue
    assert(name === 'near' && normal.y > 0.999, name + ' has an inside-out face')
    const side = face.dot(board)
    assert(Math.abs(side) > 0.999, 'sign paint is not on the board')
    side > 0 ? front++ : back++
  }
  if (name === 'near') assert(front > 100 && front === back, 'both sides need the full bilingual sign')
}

// The old rack's five colours, plus the shade inside a hollow tray or bowl.
const palette = [0xacc6cd, teal, cream, 0xff7356, ink].map((c) => new T.Color(c))
for (const g of [near, far, fixed]) {
  const c = g.attributes.color
  for (let i = 0; i < c.count; i++)
    assert(
      palette.some((q) => {
        const shade = c.getX(i) / q.r
        return (
          shade > 0.5 &&
          shade < 1.001 &&
          Math.abs(c.getY(i) - q.g * shade) < 1e-3 &&
          Math.abs(c.getZ(i) - q.b * shade) < 1e-3
        )
      }),
      'new colour',
    )
}

// Walk up the aisle to every parked cart. The board must face the arriving
// player within about 50 degrees, and stay readable alongside. An unswivelled
// board on cart h193 scores 0.3 here.
let carts = 0
for (const t of opening()) {
  if (t.k !== 31 || !t.indoor) continue
  carts++
  const { u, v } = hallLocal(t.x, t.z)
  const turn = t.yaw - hallYaw + signTurn
  const facing = (du: number, dv: number) => (Math.sin(turn) * du + Math.cos(turn) * dv) / Math.hypot(du, dv)
  assert(facing(-3.5, -1 - v) > 0.6, `${t.id} at ${u.toFixed(1)} turns away from the approach`)
  assert(facing(0, 2) > 0.7, `${t.id} turns away from the aisle`)
}
assert(carts >= 4)

// The fixed counter fits between the back wall and the running area, which
// Game.constrainHall ends at u = -6.84.
const depth = box(fixed)
assert(-7.056 + depth.max.z <= -6.84 && -7.056 + depth.min.z >= -7.245, 'counter blocks the hall')

// Lettering stays in its cell, and a missing glyph is an error, not a gap.
for (const text of ['TRAY RETURN', '归还托盘'])
  for (const q of lettering(text, 1, 0.2, 0.02))
    for (let i = 0; i < 8; i += 2) assert(Math.abs(q[i]) < 0.505 && Math.abs(q[i + 1]) < 0.105)
assert.throws(() => lettering('碗', 1, 0.2, 0.02), RangeError)

// As cargo it joins the shared pile: no draw or material of its own.
let sheets = 0
const pile = new Pile(() => sheets++)
for (let i = 0; i < 3; i++) {
  const pivot = new T.Group()
  pivot.add(new T.Mesh(near, mat))
  pile.add(pivot)
}
assert.equal(sheets, 1)
assert.equal((pile.root.children[0] as T.Mesh).geometry.drawRange.count, 3 * near.index!.count)

const patched = readFileSync('src/props.ts', 'utf8').includes('tray-art')
if (patched) {
  const same = (a: T.BufferGeometry, b: T.BufferGeometry) =>
    assert.deepEqual(a.attributes.position.array, b.attributes.position.array)
  same(model(31), near)
  same(smallModel(31), far)
  assert.equal(model(31), model(31))
  assert.equal(smallModel(31), smallModel(31))
  assert(readFileSync('src/hall.ts', 'utf8').includes('rear.add(returnCounter(), 0xffffff, -7.056, 0, 0.41'))
}
console.log(
  `Tray art passed ${patched ? 'in the game' : 'standalone (integrate.patch not applied)'}.`,
  `Trolley ${triangles(near)}, far ${triangles(far)}, counter ${triangles(fixed)} triangles. ${carts} aisle carts face the player.`,
)
