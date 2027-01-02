import { sandCrab, scuttleFrames } from './sand-crab'
import { WildlifeArt } from './swarm/wild-encounters/art'
import { counterOrder, counterYaw, orderFrame, orderPose } from './swarm/shop-chope'
import * as T from 'three'
import { growInstances, uploadInstances } from './instance-storage'
import { stacked } from './road-level'
import { batteryBus, bodyVariant, singleDeck, roadVehicle, vehicleDimensions } from './fleet'
import { roadModel } from './vehicles'
import { BusDoors, doorFraction } from './bus-body'
import { Passengers } from './passengers'
import { dress, wardrobe, walkerPose } from './crowd'
import { CrowdDraw, crowdLimit } from './crowd-draw'
import { bird } from './wildlife'
import { isAnimal } from './neighbours'
import { animal } from './animals'
import { mat } from './art'
import { tau } from './motion'
import { model, smallModel, bus } from './props'
import { hallFloor, hallLocal, local } from './market'
import type { Game } from './game'
import { tileLevel } from './rows'
import type { Item } from './items'
import { clamp, crossesBox } from './geo'
import { quality } from './quality'
import type { Sightline } from './sightline'
import { Headlamps, isNight, reach } from './swarm/headlamps'
import { carriageway, onCarriageway } from './swarm/pavement'
import { pawFrames } from './swarm/paw-steps/gait'
import { rangeAnimal, rangePose } from './swarm/range-pets'
export function floorAt(it: Item) {
  if (it.pavingY !== undefined) return it.pavingY
  if (it.motion?.highway) return it.motion.highway.y + 0.022
  // Street traffic stays on asphalt, even inside the market's local floor bands.
  if (onCarriageway(it)) return carriageway
  if (it.id.startsWith('kueh/')) return tileLevel + 0.001
  if (it.id.startsWith('vd')) return 0.082
  if (it.indoor) return hallFloor(hallLocal(it.x, it.z).u) + 0.072
  const { f, r } = local(it.x, it.z)
  if (f > -16 && f < 100) {
    if (r > 1.18 && r < 3.1 && (f < 43 || f > 51)) return 0.221
    // The market-side paving boxes in market.road end at r = -7.65.
    if ((r > 8.2 && r < 13) || (r >= -7.65 && r < -3.58 && (f < 35 || f > 65 || r < -6.04))) return 0.094
  }
  return it.k === -4 ? 0.086 : 0.039
}
// Only the part of a sightline below the roof can intersect the car.
// A ground-level origin makes a vehicle disappear just as the player
// climbs onto it. Use the lower part of the *visible* durian instead.
export function vehicleBlocksView(it: Item, x: number, z: number, d: number, floor: number, cam: T.Vector3) {
  const [width, height] = vehicleDimensions(it.k, it.route)
  const top = (it.height ?? height) + floorAt(it) + 0.045
  const start = floor + 0.065 + d * 0.225
  if (start > top && cam.y > top) return false
  const limit = cam.y > top ? (top - start) / (cam.y - start) : 1
  return crossesBox(
    x,
    z,
    cam.x,
    cam.z,
    it.x,
    it.z,
    it.yaw,
    it.s * 1.02,
    width,
    Math.min(0.72, d * 0.235) + 0.038,
    limit,
  )
}
// Geometry is baked once per pose. The simulation retains the same item
// across map refreshes and picking, including the yaw on a bend.
// Retain the full vehicle shape at a route boundary or as a wing mirror
// brushes the lens. Only the fragments very close to the eye dissolve.
// Instances retain their contact dimensions, opaque depth and shared draw.
function vehicleInk() {
  const material = mat.clone()
  material.userData.coverage = true
  material.customProgramCacheKey = () => 'vehicleCoverage-v2'
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying float coverage;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `
      #include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        coverage=instanceColor.r;
        vColor.xyz=color.xyz;
      #else
        coverage=1.0;
      #endif
    `,
      )
    shader.fragmentShader =
      'varying float coverage;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `
      #include <clipping_planes_fragment>
      float ink = coverage * smoothstep(.11,.4,vViewPosition.z);
      if(ink<0.999 && (ink==0.0 || ink<fract(52.982 * fract(dot(floor(gl_FragCoord.xy),vec2(0.06711056,0.00583715)))))) discard;
    `,
      )
  }
  return material
}
export const vehicles = vehicleInk()
const tint = new T.Color()
export class Actors {
  root = new T.Group()
  private wildlife = new WildlifeArt(this.root)
  sightline?: Sightline
  passengers = new Passengers()
  doors = new BusDoors()
  headlamps?: Headlamps
  groups = new Map<string, T.InstancedMesh>()
  private routes = new Map<string, T.InstancedMesh>()
  private frustum = new T.Frustum()
  private clip = new T.Matrix4()
  private bounds = new T.Sphere()
  active = new Set<T.InstancedMesh>()
  dummy = new T.Object3D()
  // Full walkers reach out to 21 m. In a crowd keep them for the nearest few
  // and let the simple model start closer, so a busy street draws no slower.
  private crowd = new Uint16Array(21)
  private closeUp = 21
  // Only WebGL can draw the distant walkers together.
  private far?: CrowdDraw
  shades = new T.InstancedMesh(
    new T.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x302a38, transparent: true, opacity: 0.24, depthWrite: false }),
    1024,
  )
  constructor() {
    this.shades.frustumCulled = false
    this.shades.count = 0
    this.root.add(this.shades, this.passengers.root, this.doors.mesh)
  }
  update(g: Game, cam: T.Vector3, floor = g.roof, lens?: T.PerspectiveCamera) {
    this.doors.begin()
    this.sightline?.use(this.doors.mesh)
    for (const o of this.active) {
      o.visible = false
      o.count = 0
    }
    this.active.clear()
    this.shades.count = 0
    this.crowd.fill(0)
    if (this.sightline && !this.far) this.root.add((this.far = new CrowdDraw()).mesh)
    if (isNight(g)) this.headlamps ??= new Headlamps(this.root)
    const lamps = this.headlamps?.begin(g, this.sightline)
    const indoors = g.indoors,
      ob = this.dummy,
      exiting = indoors && hallLocal(g.x, g.z).u >= 23
    const dx = cam.x - g.x,
      dz = cam.z - g.z,
      len = Math.hypot(dx, dz) || 0.01
    const cx = dx / len,
      cz = dz / len
    let dog = false, walker = false
    // Instance batches have no single useful bound. Cull each distant
    // road vehicle and walker before baking or uploading its current pose.
    // Keep the whole near field, plus room for mirrors, parasols and shadows.
    const cull = lens && !indoors
    if (cull)
      this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse))
    for (const it of g.actors) {
      const m = it.motion!,
        person = it.k === -4,
        pet = isAnimal(it.k),
        car = !person && !pet
      if (g.taken.has(it.id) || m.fade <= 0.01 || (!!it.indoor !== indoors && !exiting)) continue
      const rx = it.x - g.x,
        rz = it.z - g.z,
        r = Math.hypot(rx, rz)
      if (m.highway) {
        const { route, at } = m.highway
        const active = g.carriage
        const bore = route.span(at).grade < 0
        if (bore && active && active.road !== route && stacked(active.road)) continue
        if (
          (bore || g.tunnel) &&
          active?.road !== route &&
          active?.road.next !== route &&
          active?.road.prev !== route &&
          active?.road.merge?.road !== route &&
          active?.road.link?.from?.road !== route
        )
          continue
      } else if (g.tunnel) continue
      if (r > (car ? Math.max(155, g.d * 5) : indoors ? 23 : 43)) continue
      const behind = rx * cx + rz * cz,
        offset = Math.abs(rx * cz - rz * cx)
      // A steep pitch can still show a vehicle past the lens in plan.
      // Use the real projection for all four edges of the frame.
      if (!car && behind > len + 2) continue
      if (cull && !pet && r > (car ? 2 * it.s : 5)) {
        const y = m.highway?.y ?? 0
        this.bounds.center.set(it.x, y + (it.k === 19 ? 2 : 1), it.z)
        this.bounds.radius = car ? 0.83 * it.s + 0.8 + (lamps && !m.highway ? reach : 0) : 3
        if (!this.frustum.intersectsSphere(this.bounds)) continue
      }
      if (person && Math.hypot(rx - dx, rz - dz) < 1.58) continue
      if (car) {
        // A passing bus may fill half a frame before a single corner
        // brushes this line. Clip the obstructing fragments instead.
        if (!this.sightline && vehicleBlocksView(it, g.x, g.z, g.d, floor, cam)) continue
      } else if (
        behind > 0 &&
        behind < len + 0.46 &&
        offset < (person ? 0.46 : 0.14) + g.d * 0.26 &&
        it.s + 0.1 + floorAt(it) > g.d * 0.16 + (behind * cam.y) / len
      )
        continue
      if (person && r < 21) this.crowd[Math.floor(r)]++
      const simple = r > (it.k === 19 ? 69 : car ? it.s * 10 : pet ? 12 : this.closeUp)
      const choice = person ? (m.outfit ??= wardrobe(it.id)) : 0
      const frames = person ? (simple ? 4 : 16) : it.k === sandCrab ? scuttleFrames : pawFrames(it.k)
      const flap = pet && !!it.lift && m.flight !== undefined
      const peck = !flap && m.peck ? Math.round(m.peck * 4) : 0
      const lunch = !!m.lunch && !simple
      const order = person && it.indoor && !simple && r < 14 ? counterOrder(m) : undefined
      const gesture = order && orderFrame(order, g.steady)
      const frame = lunch ? (m.velocity ? Math.round(m.phase / tau * 8) % 8 * 2 : 16)
        : peck ? 0 : ((Math.round((m.phase / tau) * frames) % frames) + frames) % frames
      const trim = car ? it.cabTrim ?? bodyVariant(it.k, it.id) : pet && simple ? rangePose(it) : 0
      const single = it.k === 19 && it.route && singleDeck(it.route)
      const electric = single && batteryBus(it.route!)
      const atStop = !simple && it.k === 19 && !!it.route && m.boarding !== undefined && r < 64
      const packed = person && simple && this.far && this.far.mesh.count < crowdLimit ? this.far : undefined
      const key = packed ? '' : person
        ? (order ? 'order' : simple ? 'farP' : lunch ? 'lunch' : 'p') + m.walk + '/' + choice + '/' + (gesture ?? frame)
        : simple
          ? 'far' + it.k + '/' + (electric ? 'electric' : single ? 'single' : trim)
          : pet
            ? 'a' + it.k + '/' + (flap ? 'w' + frame : peck ? 'f' + peck : frame)
            : it.route
              ? it.route + '/' + it.dest + (atStop ? '*' : '')
              : 'v' + it.k + '/' + trim
      let mesh = packed?.mesh ?? this.groups.get(key)
      if (!mesh) {
        const geo =
          roadVehicle(it.k) && (!it.route || simple)
            ? roadModel(it.k, trim, simple, !!single, !!electric)
            : person
              ? gesture === undefined
                ? walkerPose(m.walk!, frame, simple, choice, lunch)
                : dress(orderPose(m.walk!, gesture), m.walk!, choice)
              : simple
                ? pet
                  ? rangeAnimal(it.k, trim)
                  : smallModel(it.k)
                : pet
                  ? peck
                    ? bird(it.k, 0, false, peck * 0.25)
                    : animal(it.k, (frame * tau) / frames, flap)
                  : it.route
                    ? bus(it.route, it.dest!, atStop)
                    : model(it.k)
        mesh = new T.InstancedMesh(geo, car ? vehicles : mat, car && !it.route ? 16 : 4)
        if (car) this.sightline?.use(mesh)
        mesh.castShadow = !simple
        mesh.receiveShadow = true
        mesh.frustumCulled = false
        mesh.count = 0
        this.root.add(mesh)
        this.groups.set(key, mesh)
        if (!simple && it.route) this.routes.set(key, mesh)
      }
      if (mesh.count >= mesh.instanceMatrix.count) growInstances(mesh)
      if (!this.active.has(mesh)) {
        mesh.visible = true
        this.active.add(mesh)
      }
      const y = floorAt(it),
        s = it.s
      ob.position.set(it.x, y + (pet ? (it.lift ?? 0) : 0), it.z)
      ob.rotation.set(0, order ? counterYaw(it.yaw, order) : it.yaw, m.highway?.angle ?? 0, 'YXZ')
      if (atStop) {
        // Let the air suspension dip slightly towards the kerb.
        ob.rotation.x = -0.019 * doorFraction(m.boarding!)
      }
      ob.scale.setScalar(s)
      ob.updateMatrix()
      if (car) {
        mesh.setColorAt(mesh.count, tint.setRGB(m.fade, 1, 1))
        lamps?.place(it, ob.matrix)
      }
      packed?.pose(mesh.count, m.walk!, choice, frame)
      mesh.setMatrixAt(mesh.count++, ob.matrix)
      if (it === g.wild.dog) dog = true
      if (it === g.wild.walker) walker = true
      if (atStop) this.doors.place(ob.matrix, it.route!, m.boarding!)
      if (this.shades.count >= 1024 || m.fade < 0.56) continue
      ob.rotation.x = 0
      ob.position.y = y + 0.012
      ob.position.x += 0.031 * s
      ob.scale.set(
        s * (car ? 1.035 : pet ? 0.83 : 0.372),
        1,
        s * (car ? (it.k === 19 ? 0.25 : 0.494) : pet ? (it.k === sandCrab ? 0.4 : 0.35) : 0.245),
      )
      ob.updateMatrix()
      this.shades.setMatrixAt(this.shades.count++, ob.matrix)
    }
    let edge = 0
    for (let n = 0; edge < 21 && (n += this.crowd[edge]) <= quality.walkers; ) edge++
    // Ease the edge so nobody flickers between models at the boundary.
    this.closeUp += clamp(Math.max(quality.near, edge) - this.closeUp, -0.06, 0.06)
    // A trip can visit hundreds of different services. A bus that
    // left the district should not hold a GPU instance buffer forever.
    if (this.routes.size > 20)
      for (const [key, mesh] of this.routes) {
        if (this.active.has(mesh)) continue
        mesh.removeFromParent()
        mesh.dispose()
        this.groups.delete(key)
        this.routes.delete(key)
        if (this.routes.size <= 14) break
      }
    this.wildlife.draw(g, dog, walker)
    this.doors.end()
    lamps?.end()
    this.passengers.update(g, cam)
    this.shades.visible = this.shades.count > 0
    uploadInstances(this.shades)
    for (const mesh of this.active) uploadInstances(mesh)
    this.far?.upload()
  }
}
