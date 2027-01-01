import * as T from 'three'
import type { Overview, Sky } from '../game'
import { landmarks, pocketLandmark, type Landmark } from '../landmarks'
import { civic } from '../civic'
import { BayLights } from '../night/bay-lights'
import { nightAtlas } from '../night/windows'
import { Districts } from './city-mesh'
import { floodlight } from './city-detail'
import { skyline } from './city-buildings'
import { coast, Ripples } from './city-shore'
import { length } from './course'

type Draw = { object: T.Object3D; area: T.Sphere; range: number; lite: number }
const showAll = () => false

/** A self-contained race view. No changes to the main map, save or pickup state. */
export class NightCity {
  readonly root = new T.Group()
  private readonly districts: Draw[] = []
  private readonly shared = new Set<T.BufferGeometry>()
  private readonly sites = new Map<string, T.Group>()
  private readonly lamps = new BayLights((name) => this.sites.get(name))
  private readonly flat = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    toneMapped: false,
  })
  private readonly glazing = new T.MeshBasicMaterial({
    map: nightAtlas(),
    vertexColors: true,
    side: T.FrontSide,
    toneMapped: false,
  })
  private readonly water = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    toneMapped: false,
    fog: false,
  })
  private readonly ripples = new Ripples(this.water)
  private readonly view = new T.Matrix4()
  private readonly frustum = new T.Frustum()
  private disposed = false

  constructor(overview: Overview, sky: Sky[]) {
    this.root.name = 'Marina Bay at night'
    const blocks = new Districts()
    const streetSigns = skyline(blocks, sky)
    const words = streetSigns.children[0] as T.Mesh
    words.material = this.flat
    words.castShadow = words.receiveShadow = false
    words.geometry.computeBoundingSphere()
    this.add(words, words.geometry.boundingSphere!, 560, 325)
    const { land, water } = coast(blocks, overview)
    for (const [name, cell] of blocks.cells) {
      const street = cell.layer === 'street'
      for (const mesh of [
        cell.flat.mesh(this.flat, name),
        cell.glass.mesh(this.glazing, name + ' windows'),
      ]) {
        if (!mesh) continue
        this.add(mesh, mesh.geometry.boundingSphere!, street ? 380 : 1850, street ? 159 : 1040)
      }
    }
    const terrain = land.mesh(this.flat, 'Marina shoreline')!
    const plane = water.mesh(this.water, 'Reservoir')!
    terrain.geometry.userData.ground = true
    plane.geometry.userData.ground = true
    this.root.add(terrain, plane, this.ripples.mesh, this.lamps.root)
    for (const l of landmarks) {
      if (l.name === 'Merlion') this.landmark(l, 495, 270)
      else if (l.name === 'Supertree Grove') this.landmark(l, 1170, 710)
      else if (l.name === 'St Andrew’s Cathedral') this.landmark(l, 725, 360)
      else if (l.name === 'National Stadium') this.landmark(l, 1800, 1300)
      else if (l.x > -900 && l.x < 1350 && l.z > -1290 && l.z < 390) this.landmark(l, 1810, 1210)
    }
    for (const l of civic) {
      if (l.x < -1040 || l.x > 1200 || l.z < -1600 || l.z > 350) continue
      // The circuit passes within a few metres of the Cricket Club, which the lap omits.
      if (
        ['Central Fire Station', 'Old Hill Street Police Station', 'Singapore Cricket Club'].includes(l.name)
      )
        continue
      this.landmark({ ...l, make: l.makeFar }, 705, 365)
    }
  }

  private add(object: T.Object3D, area: T.Sphere, range: number, lite: number) {
    object.updateMatrix()
    object.matrixAutoUpdate = false
    this.root.add(object)
    this.districts.push({ object, area, range, lite })
  }

  private landmark(l: Landmark, range: number, lite: number) {
    // These landmarks never come within 350 m. Their simplified models
    // have the same surveyed hulls. Never dispose the shared pocket cache.
    const shared = ['Marina Bay Sands', 'ArtScience Museum', 'Supertree Grove'].includes(l.name)
    const root = shared ? pocketLandmark(l.name)! : l.make()
    if (shared)
      root.traverse((o) => {
        if (o instanceof T.Mesh) this.shared.add(o.geometry)
      })
    root.position.set(l.x, 0, l.z)
    floodlight(l.name, root, this.flat)
    root.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = false
    })
    const area = new T.Box3().setFromObject(root).getBoundingSphere(new T.Sphere())
    this.add(root, area, range, lite)
    this.sites.set(l.name, root)
  }

  update(
    camera: T.PerspectiveCamera,
    station: number,
    seconds: number,
    steady: boolean,
    lite: boolean,
  ): void {
    if (this.disposed) return
    camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(
      this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const cell of this.districts) {
      const reach = cell.area.radius + (lite ? cell.lite : cell.range)
      cell.object.visible =
        cell.area.center.distanceToSquared(camera.position) < reach * reach &&
        this.frustum.intersectsSphere(cell.area)
    }
    // The river crossing and east waterfront need no extra render pass.
    const s = ((station % length) + length) % length
    this.ripples.mesh.visible = !lite || s < 416 || s > 2510
    if (this.ripples.mesh.visible) this.ripples.update(camera, steady ? 0 : seconds, lite)
    this.lamps.update(camera, seconds, showAll, steady)
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.lamps.dispose()
    this.root.removeFromParent()
    this.root.traverse((o) => {
      if (o instanceof T.Mesh && !this.shared.has(o.geometry)) o.geometry.dispose()
    })
    this.flat.dispose()
    this.glazing.dispose()
    this.water.dispose()
    this.districts.length = 0
    this.sites.clear()
    this.shared.clear()
    this.root.clear()
  }
}
