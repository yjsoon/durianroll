// Staged race fixtures, independent of the daytime world and its collision map.
import * as T from 'three'
import { Art, mat } from '../art'
import { grandstand, cheer } from '../swarm/floating-fans'
import { gantry, lights } from '../swarm/grid-lights'
import { lamps } from '../swarm/lamp-posts'
import { paddock as pavilion } from '../swarm/pit-pavilion'
import { crew, work } from '../swarm/rolling-pit'
import { finish, length } from './course'
import { frame, pitBuilding, floodlights, distantCrew, finishMarker, riverBridge, soffit } from './paddock-side'

// The 60 m banks face in from the pit straight, the Padang and the former
// floating platform. Leave 1 m service gaps between them.
const stands = [
  ...[-183, -122, -61, 0, 61, 122, 183].map(s => frame(s, 11.75, -0.185)),
  ...[2214, 2275, 2336, 2397].map(s => frame(s, -11.75, -0.185, true)),
  ...[3840, 3901, 3962, 4023].map(s => frame(s, 11.75, -0.185)),
]
// Hold crew practice in three unobstructed bays between the garage
// tools and the yellow lane line. Their 4m rigs leave the fast lane clear.
const crews = [1, 15, 30].map(garage => pitBuilding.clone().multiply(
  new T.Matrix4().makeTranslation(14.04, -0.003, 60 - (garage - 0.5) * (55 / 9)),
))

// Make one reusable, static spectator bank for the middle distance. This
// folds the artist's far figures, flags and stand into one instanced draw.
// The near stand stays fully articulated and is never baked into this mesh.
function audience(model: T.Group, painted: T.MeshBasicMaterial) {
  const geometry = new Art()
  const v = new T.Vector3(), m = new T.Matrix4(), c = new T.Color()
  for (const part of model.children as T.Mesh[]) {
    const g = part.geometry
    const { position, color } = g.attributes
    const many = part instanceof T.InstancedMesh ? part : undefined
    for (let i = 0; i < (many?.count ?? 1); i++) {
      const base = geometry.p.length / 3
      if (many) many.getMatrixAt(i, m)
      else m.identity()
      if (many?.instanceColor) many.getColorAt(i, c)
      else c.set(0xffffff)
      if (part.material === painted) c.multiply(painted.color)
      for (let k = 0; k < position.count; k++) {
        v.fromBufferAttribute(position, k).applyMatrix4(m)
        geometry.p.push(v.x, v.y, v.z)
        geometry.c.push(color.getX(k) * c.r, color.getY(k) * c.g, color.getZ(k) * c.b)
      }
      const size = g.index?.count ?? position.count
      for (let k = 0; k < size; k++) geometry.i.push(base + (g.index?.getX(k) ?? k))
    }
  }
  const g = geometry.geo()
  g.deleteAttribute('normal')
  return g
}

// The transforms never change. Compact the visible subset, avoiding
// attribute uploads on frames where the same sites remain visible.
class Copies {
  private readonly parts: T.InstancedMesh[]
  private readonly last: T.Matrix4[] = []
  private used = 0
  private dirty = false

  constructor(root: T.Group, model: T.Mesh[], count: number) {
    this.parts = model.map(part => {
      const mesh = new T.InstancedMesh(part.geometry, part.material, count)
      mesh.name = part.name
      mesh.renderOrder = part.renderOrder
      mesh.frustumCulled = false // individual bounds tested before insertion
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.matrixAutoUpdate = false
      mesh.visible = false
      root.add(mesh)
      return mesh
    })
  }

  show(m: T.Matrix4) {
    const i = this.used++
    if (this.last[i] === m) return
    this.last[i] = m
    this.dirty = true
    for (const part of this.parts) part.setMatrixAt(i, m)
  }

  flush() {
    for (const part of this.parts) {
      part.visible = this.used > 0
      part.count = this.used
      if (this.dirty) {
        const attr = part.instanceMatrix
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, this.used * 16)
        attr.needsUpdate = true
      }
    }
    this.used = 0
    this.dirty = false
  }
}

function place(o: T.Object3D, transform: T.Matrix4) {
  o.matrix.copy(transform)
  o.matrixAutoUpdate = false
  o.matrixWorldNeedsUpdate = true
}

type Place = { matrix: T.Matrix4; box: T.Box3; visible: boolean }
type Act = {
  places: Place[]
  still: Copies
  live: T.Group
  simple?: T.Group
  adjacent?: T.Group
  animate: (group: T.Group, time: number, steady: boolean) => void
}

function places(frames: T.Matrix4[], offset: number, width: number, height: number, depth: number) {
  const local = new T.Box3(new T.Vector3(offset, 0, -depth / 2), new T.Vector3(offset + width, height, depth / 2))
  return frames.map(matrix => ({ matrix, box: local.clone().applyMatrix4(matrix), visible: false }))
}

// The pit block is 320 m long. Sort its opaque triangles once by the
// lowest-Z vertex, from the far end back towards the grid. As the race
// advances the terraces behind the eye drop off the end of a *single*
// indexed draw. Stop culling when the camera looks back towards the grid.
function terraces(hall: T.Group) {
  const cuts: { g: T.BufferGeometry; ends: Uint32Array }[] = []
  for (const shell of hall.children as T.Mesh[]) {
    const g = shell.geometry as T.BufferGeometry
    const vertices = g.attributes.position
    const idx = g.index
    if (!idx || (shell.material as T.Material).transparent) continue
    const ends = new Uint32Array(41)
    const band = (i: number) => {
      const z = Math.min(vertices.getZ(idx.getX(i)), vertices.getZ(idx.getX(i + 1)), vertices.getZ(idx.getX(i + 2)))
      return Math.min(40, Math.max(0, Math.floor((160 + z) / 8)))
    }
    for (let i = 0; i < idx.count; i += 3) ends[band(i)] += 3
    for (let k = 1; k < ends.length; k++) ends[k] += ends[k - 1]
    const positions = ends.slice(), order = new Uint16Array(idx.count)
    for (let i = idx.count - 3; i >= 0; i -= 3) {
      const j = (positions[band(i)] -= 3)
      order[j] = idx.getX(i)
      order[j + 1] = idx.getX(i + 1)
      order[j + 2] = idx.getX(i + 2)
    }
    idx.array.set(order)
    cuts.push({ g, ends })
  }
  const eye = new T.Matrix4(), toLocal = pitBuilding.clone().invert()
  return (camera: T.PerspectiveCamera) => {
    const m = eye.multiplyMatrices(toLocal, camera.matrixWorld).elements
    // Camera frustum slopes, in the local coordinates of the straight.
    const fy = Math.tan(camera.getEffectiveFOV() * Math.PI / 360)
    const dz = -m[10] + fy * (Math.abs(m[2]) * camera.aspect + Math.abs(m[6]))
    const end = dz <= 0 ? Math.max(0, Math.min(40, Math.floor((m[14] + 160) / 8))) : 40
    for (const { g, ends } of cuts) g.setDrawRange(0, ends[end])
  }
}

export class Paddock {
  readonly root = new T.Group()
  private readonly flat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false })
  private readonly paint = new T.MeshBasicMaterial({
    vertexColors: true, side: T.DoubleSide, color: 0xd0d6ee, toneMapped: false,
  })
  private readonly suits = mat.clone() as T.MeshToonMaterial
  private readonly beams = mat.clone() as T.MeshToonMaterial
  private readonly grid = gantry()
  private readonly hall = pavilion()
  private readonly skyline = pavilion(true)
  private readonly trim = terraces(this.hall)
  private readonly lamps = floodlights().map(matrix => ({
    matrix, area: new T.Sphere(new T.Vector3(-3, 6, 0), 13.75).applyMatrix4(matrix),
  }))
  private readonly near: Copies
  private readonly far: Copies
  private readonly company: Act[]
  private readonly fixed: { item: T.Object3D; box: T.Box3; range: number }[] = []
  private readonly owned = new Set<T.BufferGeometry>()
  private readonly clip = new T.Frustum()
  private readonly view = new T.Matrix4()
  private readonly focus = new T.Vector3()
  private readonly local = new T.Matrix4()
  private readonly reach = new T.Frustum()
  private readonly point = new T.Sphere(new T.Vector3(), 3.3)
  private readonly seated = new Map<T.InstancedMesh, T.TypedArray>()
  private disposed = false

  constructor() {
    this.root.name = 'Race fixtures'
    // Models with per-site buffers. Shared artist materials are never changed.
    const install = (item: T.Object3D, range: number, matrix?: T.Matrix4) => {
      if (matrix) place(item, matrix)
      this.root.add(item)
      item.traverse(part => {
        if (part instanceof T.Mesh) {
          this.owned.add(part.geometry)
          part.castShadow = false
          if (part.material === mat) part.material = this.beams
        }
      })
      this.fixed.push({ item, range, box: new T.Box3().setFromObject(item) })
    }
    const unlit = (key: string, g: T.BufferGeometry) => {
      const mesh = new T.Mesh(g, this.flat)
      mesh.name = key
      this.owned.add(g)
      return mesh
    }
    install(this.grid, 415, frame(7))
    install(unlit('Finish marker', finishMarker()), 205, frame(finish))
    install(this.hall, 77, pitBuilding)
    install(this.skyline, 700, pitBuilding)
    // Singapore Pit Building footprint (OSM way 49890775). Hard standing
    // spans the gap between the mapped pit lane, pit wall and garage fronts.
    const base = new Art()
    base.box(0x364159, 9, -0.088, 0, 42, 0.165, 320)
    install(unlit('Pit apron', base.geo()), 410, pitBuilding)
    install(riverBridge(), 260)
    install(unlit('Anderson bridge deck', soffit(2767, 2851, 11.78, 0xf7b54e)), 490)
    install(unlit('Esplanade bridge deck', soffit(2948, 3228, 9.22, 0x74e2f5)), 670)

    const lightsAt = (far: boolean) => {
      const model = lamps(far)
      for (const part of model.children) part.name = model.name + ' ' + part.name
      return new Copies(this.root, model.children as T.Mesh[], this.lamps.length)
    }
    this.near = lightsAt(false)
    this.far = lightsAt(true)

    // Opposite sides of the circuit must receive the same illumination
    // from the track lights regardless of the city's moon direction.
    const cast = (group: T.Group) => {
      this.root.add(group)
      for (const m of group.children) {
        if (m instanceof T.Mesh && m.material === mat) m.material = this.paint
        if (m.name === 'crowd' && m instanceof T.InstancedMesh) this.seated.set(m, m.instanceMatrix.array.slice())
      }
      return group
    }
    const workers = crew()
    this.suits.userData.afterDark = true
    this.beams.userData.afterDark = true
    for (const m of workers.children) if (m instanceof T.Mesh && m.material === mat) m.material = this.suits
    this.root.add(workers)
    const simple = cast(grandstand(true))
    const crowd = unlit('Seated spectators', audience(simple, this.paint))
    // During the handover use the same waving flags and rail lights in
    // both banks, with the artist's smaller spectators on the farther one.
    const next = grandstand()
    const silhouettes = simple.children.filter(m => m.name === 'crowd') as T.InstancedMesh[]
    for (const m of next.children) {
      if (m instanceof T.InstancedMesh && m.name === 'crowd') m.geometry = silhouettes.shift()!.geometry
    }
    const bay = unlit('Distant pit crews', distantCrew())
    this.company = [
      { places: places(stands, 0, 14, 13, 60), still: new Copies(this.root, [crowd], stands.length),
        live: cast(grandstand()), adjacent: cast(next), simple, animate: cheer },
      { places: places(crews, -2, 4, 2.5, 5), still: new Copies(this.root, [bay], crews.length),
        live: workers, animate: work },
    ]
  }

  private seats(group: T.Group, steady: boolean) {
    // The artist animates small blocks in a known order. Compact only
    // their visible poses after cheer(), retaining the original steady
    // transforms for camera changes while reduced motion is enabled.
    this.reach.setFromProjectionMatrix(this.local.multiplyMatrices(this.view, group.matrix))
    for (const part of group.children) {
      if (!(part instanceof T.InstancedMesh)) continue
      const rest = this.seated.get(part)
      if (!rest) continue
      const attr = part.instanceMatrix
      const poses = steady ? rest : attr.array
      let dst = 0
      for (let j = 0; j < poses.length; j += 16) {
        this.point.center.set(poses[j + 12] + 0.4, poses[j + 13] + 1, poses[j + 14])
        if (!this.reach.intersectsSphere(this.point)) continue
        if (steady || dst !== j) for (let k = 0; k < 16; k++) attr.array[dst + k] = poses[j + k]
        dst += 16
      }
      part.count = dst / 16
      part.visible = dst > 0
      attr.needsUpdate = true
    }
  }

  private actors(act: Act, seconds: number, steady: boolean, lite: boolean) {
    // Keep two nearby banks alive across a seam so the passing flags
    // continue to wave at the edge of the screen. More distant banks use
    // one shared still model. A single simple bank stays active on Lite.
    const crowd = !!act.simple
    const range = crowd ? (lite ? 165 : 275) : 140
    const active = lite && act.simple ? act.simple : act.live
    const adjacent = lite ? undefined : act.adjacent
    if (act.simple) act.simple.visible = false
    if (act.adjacent) act.adjacent.visible = false
    act.live.visible = false
    let nearest = crowd ? (lite ? 36 : 30) : 48
    let leader = -1
    for (let i = 0; i < act.places.length; i++) {
      const p = act.places[i]
      p.visible = this.clip.intersectsBox(p.box)
      if (!p.visible) continue
      const d = p.box.distanceToPoint(this.focus)
      p.visible = d < range
      if (d < nearest) {
        nearest = d
        leader = i
      }
    }
    for (let i = 0; i < act.places.length; i++) {
      const p = act.places[i]
      if (!p.visible) continue
      const group = i === leader ? active : adjacent
      if (!group || group.visible || (i !== leader && p.box.distanceToPoint(this.focus) >= 30)) {
        act.still.show(p.matrix)
        continue
      }
      group.visible = true
      place(group, p.matrix)
      act.animate(group, seconds + i * 3.15, steady)
      if (crowd) this.seats(group, steady)
    }
    act.still.flush()
  }

  update(
    camera: T.PerspectiveCamera, station: number, seconds: number,
    steady: boolean, lite: boolean, red: number, finished: boolean,
  ) {
    if (this.disposed) return
    camera.updateMatrixWorld()
    this.clip.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    this.focus.set(0, 0, -17).applyMatrix4(camera.matrixWorld)
    for (const { item, box, range } of this.fixed) {
      item.visible = this.clip.intersectsBox(box) && box.distanceToPoint(camera.position) < range * (lite ? 0.68 : 1)
    }
    // Keep the shell visible throughout the approach, detailed only in
    // the pit straight. A low-cost shell always suffices on the CPU path.
    const s = (station % length + length) % length
    this.hall.visible &&= !lite && (s < 160 || s > length - 340)
    if (this.hall.visible) {
      this.skyline.visible = false
      this.trim(camera)
    }
    if (this.grid.visible) lights(this.grid, finished ? 0 : Math.min(5, Math.max(0, red | 0)), finished)

    const close = lite ? 25 : 49, far = lite ? 201 : 371
    for (const site of this.lamps) {
      const d = camera.position.distanceToSquared(site.area.center)
      if (d < far * far && this.clip.intersectsSphere(site.area)) {
        const row = d < close * close ? this.near : this.far
        row.show(site.matrix)
      }
    }
    // Match direct work lamps in WebGL's cool moonlight and Lite's
    // fixed daytime sun. Avoid a dynamic light per garage or spectator.
    if (lite) {
      this.suits.color.setRGB(1.06, 1.05, 1.12)
      this.beams.color.setRGB(0.72, 0.78, 0.88)
    } else {
      this.suits.color.setRGB(7.8, 5.5, 3.05)
      this.beams.color.setRGB(3.1, 2.95, 2.1)
    }
    this.near.flush()
    this.far.flush()
    for (const act of this.company) this.actors(act, seconds, steady, lite)
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    // Cached geometries in the fans, work crew and lamp modules are
    // shared across races. Only their per-instance attributes belong here.
    this.root.traverse(o => {
      if (o instanceof T.InstancedMesh) o.dispose()
    })
    for (const g of this.owned) g.dispose()
    this.owned.clear()
    this.seated.clear()
    this.paint.dispose()
    this.flat.dispose()
    this.suits.dispose()
    this.beams.dispose()
    this.root.clear()
  }
}
