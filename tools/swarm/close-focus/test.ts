// node --import tsx tools/swarm/close-focus/test.ts
// No browser or server. Runs on the base checkout and after integrate.patch.
// On the base it makes the patch's call from wire.ts; once patched it undoes
// View's call to show the base again.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { mat } from '../../../src/art'
import { Sightline } from '../../../src/sightline'
import { closeFocus } from '../../../src/swarm/close-focus'
import { Meter } from './meter'
import { measure, row, header } from './measure'
import { ground, self, type Sample, type World } from './stage'
import { build, integrated, sightlineOf } from './wire'

const squash = (s: string) => s.replace(/\s+/g, '')

// 1. The meter ports two shader rules by hand. Fail if either source moves.
{
  const glsl = squash(readFileSync('src/sightline.ts', 'utf8'))
  for (const line of [
    'if(rollCentre.w>0.&&posInView.z>rollCentre.z+.025*rollCentre.w){',
    'floatdepth=posInView.z/rollCentre.z;',
    'vec2off=(posInView.xy-rollCentre.xy*depth)/(rollCentre.w*max(.001,depth));',
    'floatradius=length(off*vec2(1.,.94));',
    'floatedge=.63+.12*(1.-depth)+.33*(1.-smoothstep(.04,.3,depth));',
    'if(radius<edge+.135){',
    'floatcell=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00583))));',
    'if(cell>smoothstep(edge,edge+.135,radius)||radius<edge)discard;',
  ])
    assert(glsl.includes(line), 'src/sightline.ts changed; update sightlineDiscards in meter.ts: ' + line)
  const lite = squash(readFileSync('src/lite.ts', 'utf8'))
  for (const line of [
    'if(centre&&centre.w>0&&centre.z<-centre.w*0.21){',
    'this.focusReach=-1/(centre.z+0.195*centre.w)',
    'this.focusRadius=(0.659*centre.w*pixel)**2',
    'if(iz>this.focusReach&&(col-this.focusX)**2+(row-this.focusY)**2<this.focusRadius)',
  ])
    assert(lite.includes(line), 'src/lite.ts changed; update liteDiscards in meter.ts: ' + line)
}

// 2. The meter itself, on a scene small enough to work out by hand.
{
  const cam = new T.PerspectiveCamera(62, 16 / 9, 0.04, 100)
  cam.updateMatrixWorld()
  const scene = new T.Scene()
  const centre = new T.Vector3(0.4, -0.2, -6),
    d = 2
  const fruit = new T.Mesh(new T.SphereGeometry(d / 2, 24, 16), new T.MeshBasicMaterial())
  fruit.position.copy(centre)
  // A board that covers the left half of the fruit, halfway to the lens.
  const paint = new T.MeshBasicMaterial({ side: T.DoubleSide })
  const board = new T.Mesh(new T.PlaneGeometry(6, 6), paint)
  board.position.set(0.2 - 3, 0, -3)
  scene.add(fruit, board)
  const tag = (m: T.Mesh) => (m === fruit ? 'fruit' : 'board')
  const meter = new Meter(320, 180)
  const shot = () => {
    meter.render(scene, cam, tag)
    return meter.read(cam, centre, d, ground, self)
  }
  const pixels = () => meter.id.reduce((n, id) => n + (id >= 0 && meter.owners[id].tag === 'board' ? 1 : 0), 0)
  const plain = shot()
  assert(Math.abs(plain.hiddenTotal - 0.5) < 0.04, 'half-covered fruit reads ' + plain.hiddenTotal)
  assert(Math.abs(plain.hidden.board - plain.hiddenTotal) < 1e-9)
  // A 1 m sphere 6 m away, through a 62 degree lens 180 px tall.
  const focal = 90 / Math.tan((31 * Math.PI) / 180)
  const expected = Math.PI * ((focal * 1) / Math.sqrt(centre.length() ** 2 - 1)) ** 2
  assert(Math.abs(plain.disc - expected) / expected < 0.04, `disc ${plain.disc} px, expected ${expected}`)
  const whole = pixels()
  const sightline = new Sightline()
  sightline.update(cam, centre, d)
  sightline.use(board)
  assert.notEqual(board.material, paint)
  assert.equal(paint.userData.durianEye, undefined, 'the original material must stay whole')
  for (const lite of [false, true]) {
    meter.lite = lite
    const cut = shot()
    assert(cut.hiddenTotal < 0.01, (lite ? 'Lite' : 'WebGL') + ' rule leaves ' + cut.hiddenTotal)
    assert(pixels() > whole * 0.85, 'the cut is a window, not a missing board')
  }
  meter.lite = false
  // Behind the fruit nothing is cut, on either rule.
  board.position.z = -9
  board.scale.setScalar(3)
  const behind = () => (meter.render(scene, cam, tag), pixels())
  const cutBehind = behind()
  meter.lite = true
  assert.equal(behind(), cutBehind)
  meter.lite = false
  sightline.restore(board)
  assert.equal(board.material, paint)
  assert.equal(behind(), cutBehind, 'a wall behind the fruit keeps every pixel')
}

// 3. Materials. Tables take the cut copy other models already have; nothing
// that a pickup or the player uses is altered; leaving hands batches back.
{
  const tex = new T.Texture()
  const poster = new T.MeshBasicMaterial({ map: tex })
  const roof = new T.Group(),
    board = new T.Group(),
    face = new T.Mesh(new T.PlaneGeometry(), poster),
    frame = new T.Mesh(new T.BoxGeometry(), mat)
  board.name = 'hawker-sign'
  board.add(face, frame)
  roof.add(board)
  const box = new T.BoxGeometry()
  const near = new T.InstancedMesh(box, mat, 4),
    props = new Map<number, T.InstancedMesh>([[12, near]])
  const stools = new T.InstancedMesh(box, mat, 4)
  props.set(36, stools)
  const sightline = new Sightline()
  const building = new T.Mesh(box, mat)
  sightline.use(building)
  const shared = building.material
  assert.notEqual(shared, mat)
  const key = mat.customProgramCacheKey(),
    compile = mat.onBeforeCompile
  for (let i = 0; i < 1000; i++) closeFocus(sightline, { props, hall: { roof } }, true)
  assert.equal(near.material, shared, 'tables reuse the cut material buildings have')
  assert.equal(frame.material, shared)
  assert.equal(shared.customProgramCacheKey(), key + '-sightline')
  assert.notEqual(face.material, poster)
  assert.equal((face.material as T.MeshBasicMaterial).map, tex, 'the poster keeps its one texture')
  assert.equal(poster.userData.durianEye, undefined)
  assert.equal(stools.material, mat, 'stools and other pickups keep the plain material')
  assert.equal(mat.userData.durianEye, undefined)
  assert.equal(mat.customProgramCacheKey(), key)
  assert.equal(mat.onBeforeCompile, compile)
  // A coarse batch that appears later joins on the next frame.
  const far = new T.InstancedMesh(box, mat, 4)
  props.set(3012, far)
  closeFocus(sightline, { props, hall: { roof } }, true)
  assert.equal(far.material, shared)
  // Out on the street the same batches draw street tables.
  for (let i = 0; i < 3; i++) closeFocus(sightline, { props, hall: { roof } }, false)
  assert.equal(near.material, mat)
  assert.equal(far.material, mat)
  // Sightline.use() alone would now skip both batches for good.
  sightline.use(near)
  assert.equal(near.material, mat)
  closeFocus(sightline, { props, hall: { roof } }, true)
  assert.equal(near.material, shared, 'a return visit gets the cut back')
  assert.equal(far.material, shared)
  // Another scene's sightline keeps its own books and its own focus.
  const other = new Sightline(),
    theirs = new Map<number, T.InstancedMesh>([[12, new T.InstancedMesh(box, mat, 1)]])
  closeFocus(other, { props: theirs, hall: { roof: new T.Group() } }, true)
  assert.notEqual(theirs.get(12)!.material, shared)
  assert.equal(near.material, shared)
  // Before the first visit an outdoor call does nothing at all.
  const fresh = new Sightline(),
    street = new Map<number, T.InstancedMesh>([[12, new T.InstancedMesh(box, mat, 1)]])
  closeFocus(fresh, { props: street, hall: { roof } }, false)
  assert.equal(street.get(12)!.material, mat)
}
console.log('Shader ports, meter and material sharing pass')

// 4. The real opening, with real controls, before and after.
const before = build(false),
  after = build(true)
/** The food centre and every pickup batch: draw calls and triangles this
 * frame, and the cut materials they hold. Town models that stream in on a
 * wall-clock budget are left out; they differ between any two runs. */
function census({ map }: World) {
  const cut = new Set<T.Material>()
  let meshes = 0,
    triangles = 0
  const count = (o: T.Object3D) => {
    if (!(o instanceof T.Mesh) || o.userData.openFrame) return
    if ((o.material as T.Material).userData?.durianEye) cut.add(o.material)
    const n = (o.geometry.index?.count ?? o.geometry.attributes.position?.count ?? 0) / 3
    const copies = o instanceof T.InstancedMesh ? o.count : 1
    if (!n || !copies) return
    meshes++
    triangles += n * copies
  }
  map.hall.root.traverseVisible(count)
  for (const batch of map.props.values()) if (batch.visible) count(batch)
  return { meshes, triangles, cut }
}
const path = (samples: Sample[]) => samples.map((s) => [s.x, s.z, s.d, s.count])
console.log(integrated ? 'integrate.patch is applied' : 'Base checkout: wiring the call from the test')
console.log(header)
const size: [number, number] = [160, 90]
{
  // Stop, then swing the lens round while rolling: tables pass between lens and fruit.
  const base = await measure('orbit', size, 8, { wire: before })
  const fix = await measure('orbit', size, 8, { wire: after })
  console.log(row(base.summary) + '\n' + row(fix.summary))
  assert((base.summary.worst.table ?? 0) >= 0.4, 'a table should cover the fruit on the base')
  assert(base.summary.hidden25 >= 15, 'base: frames with a quarter of the fruit hidden')
  assert((fix.summary.worst.table ?? 0) <= 0.03, 'tables must not cover the fruit: ' + fix.summary.worst.table)
  assert(fix.summary.hidden25 <= 3 && fix.summary.hidden50 === 0)
  assert(fix.summary.hiddenMean < base.summary.hiddenMean / 3)
  assert.deepEqual(path(fix.samples), path(base.samples), 'the roll, growth and pickups must not change')
  // Same draw calls and triangles. Indoors the cut is two materials: the
  // copy the town already had, on the tables and the board's frame, and one
  // new copy of the board's poster.
  const was = census(base.world),
    now = census(fix.world)
  assert.deepEqual([now.meshes, now.triangles], [was.meshes, was.triangles])
  assert(now.meshes > 40 && now.triangles > 50000)
  assert.equal(was.cut.size, 0)
  assert.equal(now.cut.size, 2)
  // That first copy is the one the town's landmark models were given at load.
  const town = new Set<T.Material>()
  fix.world.view.scene.traverse((o) => {
    let p: T.Object3D | null = o
    while (p && p !== fix.world.map.hall.root) p = p.parent
    if (p || !(o instanceof T.Mesh) || !o.material.userData?.durianEye) return
    if (![...fix.world.map.props.values()].includes(o as T.InstancedMesh)) town.add(o.material)
  })
  const shared = fix.world.map.props.get(12)!.material as T.Material
  assert(town.has(shared), 'tables reuse the cut material the town already had')
  const board = fix.world.map.hall.roof.getObjectByName('hawker-sign')!
  const original = board.clone()
  sightlineOf(fix.world).restore(original)
  let posters = 0
  board.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const twin = original.children[board.children.indexOf(o)]
    const then = (twin as T.Mesh).material as T.MeshBasicMaterial,
      cutNow = o.material as T.MeshBasicMaterial
    assert(cutNow.userData.durianEye && !then.userData.durianEye)
    if (!then.map) return
    posters++
    assert.equal(cutNow.map, then.map, 'the poster keeps its one texture')
  })
  assert.equal(posters, 1)
  // What the frame leaves behind in the real scene.
  const { view, map } = fix.world
  assert(shared.userData.durianEye)
  assert.equal(mat.userData.durianEye, undefined)
  let carried = 0
  view.shell.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    carried++
    assert(!(o.material as T.Material).userData.durianEye, 'the fruit and its cargo stay whole')
  })
  assert(carried > 3 && fix.world.game.count > 0)
  for (const [key, batch] of map.props)
    if (key % 3000 !== 12 && !batch.userData.openFrame)
      assert(!(batch.material as T.Material).userData.durianEye, 'pickup batch ' + key + ' stays whole')
}
{
  // A seeded random stick that ends up looking back down the aisle through the name board.
  const base = await measure('wander139', size, 9, { wire: before })
  const fix = await measure('wander139', size, 9, { wire: after })
  console.log(row(base.summary) + '\n' + row(fix.summary))
  assert((base.summary.worst.sign ?? 0) >= 0.9 && base.summary.hidden50 >= 5, 'base: the board hides the fruit')
  assert((fix.summary.worst.sign ?? 0) <= 0.03, 'the board must not cover the fruit: ' + fix.summary.worst.sign)
  assert.equal(fix.summary.hidden25, 0)
  assert.deepEqual(path(fix.samples), path(base.samples))
}
{
  // The CPU renderer's simpler screen-circle rule, on the first table pass.
  const base = await measure('orbit', size, 5, { wire: before, lite: true })
  const fix = await measure('orbit', size, 5, { wire: after, lite: true })
  console.log(row(base.summary) + '  Lite\n' + row(fix.summary) + '  Lite')
  assert((base.summary.worst.table ?? 0) >= 0.4)
  assert((fix.summary.worst.table ?? 0) <= 0.03, 'Lite: ' + fix.summary.worst.table)
  assert(fix.summary.hidden25 <= 3)
  assert.deepEqual(path(fix.samples), path(base.samples))
}
{
  // Down the ramp and out: street tables share the batch and must get it back whole.
  const fix = await measure('straight', size, 15, { wire: after })
  console.log(row(fix.summary))
  const { game, map } = fix.world
  assert(!game.indoors, 'the straight run should reach the street')
  for (const key of [12, 3012]) {
    const batch = map.props.get(key)
    if (batch) assert.equal(batch.material, mat, 'outside, table batch ' + key + ' is plain again')
  }
  assert(fix.summary.hidden25 === 0)
}
console.log('Tables and the name board no longer hide the fruit; nothing else changed')
