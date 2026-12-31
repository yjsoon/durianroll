import * as T from 'three'
import type { Game } from '../game'
import type { IslandMap } from '../map'
import { clamp, crossesBox, smooth } from '../geo'
import { miniature } from './weekend-cars'
import { Parade, station, inside, outside, median, type Pose } from './weekend-line'
import { asphalt, gantry, garages, mast, signal, tarmac, marshal } from './weekend-art'

const pit = 81958
// Vary the gaps so two close cars can be followed by a quieter stretch.
// The opposing lane reaches the same grid a little before half a cycle.
const phases = [0, 0.076, 0.282, 0.418, 0.614, 0.833]
const { sin, cos, hypot } = Math

// Distance to a rectangle in an object's local frame. The low end of an upright
// is easy to miss when the chase camera slips behind it on the ground.
function distance(x: number, z: number, p: Pose, width: number, length: number) {
  const dx = x - p.x,
    dz = z - p.z
  return hypot(
    Math.max(0, Math.abs(dx * cos(p.yaw) + dz * sin(p.yaw)) - width),
    Math.max(0, Math.abs(dx * sin(p.yaw) - dz * cos(p.yaw)) - length),
  )
}

function driver(id: number, geometry: T.BufferGeometry) {
  const body = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, forceSinglePass: true }),
  )
  body.name = 'Pit parade ' + id
  return { body, pose: { x: 0, z: 0, yaw: 0 }, clock: 0, advance: 0 }
}

/**
 * A short, non-contact parade on the clear side of the mapped straight.
 * Lazily imported by the ordinary evening view. No new workers, terrain,
 * colliders, pickups, changes to traffic, or calls into the race simulation.
 */
export class RaceWeekend {
  readonly root = new T.Group()
  private readonly paint = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  private readonly grid = station(0, median)
  private line?: Parade
  private readonly lamps: ReturnType<typeof mast>[] = []
  private readonly cars: ReturnType<typeof driver>[] = []
  private readonly officials: ReturnType<typeof marshal>[] = []
  private facade?: T.Mesh
  private board?: T.Mesh
  private amber?: T.Mesh
  private last = -1
  private disposed = false
  private setup?: Generator<void>
  private ready = false
  private readonly sample = { x: 0, z: 0, yaw: 0 }
  private readonly posts = [station(0, inside - 2.89), station(0, outside + 2.89)]

  constructor(private scene: T.Scene) {
    this.root.name = 'Pit weekend'
    this.root.visible = false
  }
  hide() {
    if (!this.root.visible) return
    this.root.visible = false
    this.root.removeFromParent()
    this.last = -1
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.setup = undefined
    this.hide()
    const seen = new Set<T.BufferGeometry>()
    this.root.traverse((o) => {
      if (o instanceof T.Mesh && !seen.has(o.geometry)) {
        o.geometry.dispose()
        seen.add(o.geometry)
      }
    })
    this.paint.dispose()
    for (const { body } of this.cars) body.material.dispose()
    this.root.clear()
    this.cars.length = 0
    this.lamps.length = 0
    this.officials.length = 0
  }
  // Incremental on the first visit. Only advance when this view is active.
  // Never reveal a partial lane or a car without a surface under it.
  private *build() {
    const line = (this.line = new Parade())
    this.root.add(tarmac(line, this.paint))
    yield
    this.board = gantry(this.paint)
    this.amber = signal(this.paint)
    this.root.add(this.board, this.amber)
    for (let s = -140; s < 112; s += 35) {
      if (!s) continue
      const lamp = mast(s, this.paint)
      this.lamps.push(lamp)
      this.root.add(lamp.m)
    }
    yield
    for (const man of [marshal(13, 0, this.paint), marshal(-13, 0x62f881, this.paint)]) {
      this.officials.push(man)
      this.root.add(man.home)
    }
    const shells: T.BufferGeometry[] = []
    for (const id of [0, 2, 3, 1, 2, 3]) {
      const car = driver(id, (shells[id] ??= miniature(id)))
      this.cars.push(car)
      this.root.add(car.body)
      if (id === 0 || this.cars.length === 3) yield
    }
  }

  update(g: Game, map: IslandMap, cam: T.PerspectiveCamera) {
    if (this.disposed) return
    const d = g.visual
    if (
      !g.night ||
      d > 36 ||
      g.won ||
      g.sea ||
      g.indoors ||
      g.cableRide ||
      g.taken.buildings[pit] ||
      Math.abs(g.x - 930) > 240 ||
      Math.abs(g.z + 730) > 334 ||
      !map.terrain.visible
    ) {
      this.hide()
      return
    }
    const gap = distance(g.x, g.z, this.grid, 11, 146)
    if (gap > (this.root.visible ? 185 : 170)) {
      this.hide()
      return
    }
    if (!this.ready) {
      this.setup ??= this.build()
      if (!this.setup.next().done) return
      this.ready = true
      this.setup = undefined
    }
    const line = this.line!
    const justOpened = !this.root.visible
    if (justOpened) {
      this.scene.add(this.root)
      this.root.visible = true
    }
    const camera = cam.position
    const facade = map.details.get(pit)
    const wall = g.footprints.get(pit)
    const lit = facade?.visible && wall && wall.length === 9
    if (lit && !this.facade && !justOpened) {
      this.facade = garages(wall, this.paint)
      this.root.add(this.facade)
    }
    if (this.facade) {
      // Facade and trim must disappear together through a camera cut.
      let visible = false
      if (lit) {
        const [x, z] = wall[7],
          [x1, z1] = wall[8]
        const side = (u: number, v: number) => u - x - ((v - z) * (x1 - x)) / (z1 - z)
        visible = side(camera.x, camera.z) > 0.82 && side(g.x, g.z) > 0.65
      }
      this.facade.visible = visible
    }
    const width = d * 0.5
    const targetY = (g.roof ?? 0) + d * 0.57
    const obstruction = (x: number, z: number, w: number, l: number, h: number, yaw = 0) => {
      const high = camera.y > targetY ? Math.min(1, (h - targetY) / (camera.y - targetY)) : 1
      return (
        high >= 0 &&
        crossesBox(g.x, g.z, camera.x, camera.z, x, z, -yaw, w, l, Math.min(0.81, 0.27 * d) + 0.16, high)
      )
    }
    for (const p of this.lamps) {
      const clear = hypot(p.x - g.x, p.z - g.z) > width + 0.57 && hypot(p.x - camera.x, p.z - camera.z) > 1.65
      const overhead = d > 6.2 || camera.y > 6.5
      p.m.visible =
        clear &&
        !(d > 6.2 && hypot(p.x - g.x, p.z - g.z) < width + 4) &&
        !obstruction(p.x, p.z, overhead ? 8 : 1, 1, 9.5, this.grid.yaw)
    }
    this.board!.visible = this.posts.every(
      (p) =>
        hypot(g.x - p.x, g.z - p.z) > width + 0.57 &&
        hypot(camera.x - p.x, camera.z - p.z) > 1.36 &&
        !obstruction(p.x, p.z, 0.76, 0.82, 8.55, p.yaw),
    )
    if (d > 5.2 || camera.y > 5) {
      if (
        distance(g.x, g.z, this.grid, 10, 0.74) < width + 1 ||
        obstruction(this.grid.x, this.grid.z, 20, 1.42, 8.55, this.grid.yaw)
      )
        this.board!.visible = false
    }

    // Parades advance in game time only. Brake smoothly on an approach
    // to the fruit, then hold the following car a safe distance back.
    // The walkers on the parallel public path never stop the whole show.
    const reset = this.last < 0 || g.streetTime < this.last || g.streetTime - this.last > 1
    if (reset) {
      for (let i = 0; i < this.cars.length; i++) {
        this.cars[i].clock = g.streetTime + line.grid + phases[i] * line.cycle
      }
    }
    const dt = reset ? 0 : clamp(g.streetTime - this.last, 0, 0.25)
    this.last = g.streetTime
    let yielding = false
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i],
        leader = this.cars[(i + 1) % this.cars.length]
      const ahead = (leader.clock - car.clock + line.cycle) % line.cycle
      let speed = smooth(1.2, 2.2, ahead)
      // Four metre maximum gap between swept samples, well inside the
      // length of a car. Only do the extra checks in the player's lane.
      const radius = width + 3.56
      line.sample(car.clock, car.pose)
      if (hypot(car.pose.x - g.x, car.pose.z - g.z) < radius + 36) {
        for (let step = 0; step <= 12; step++) {
          line.sample(car.clock + step * 0.1, this.sample)
          if (hypot(this.sample.x - g.x, this.sample.z - g.z) < radius) {
            speed = Math.min(speed, smooth(1, 12, step))
            break
          }
        }
      }
      car.advance = dt * speed
      if (speed < 0.78) yielding = true
    }
    this.amber!.visible = this.board!.visible && yielding
    for (const p of this.officials) {
      const dist = hypot(p.x - g.x, p.z - g.z)
      p.home.visible = dist < 89 && dist > width + 2.26 && !obstruction(p.x, p.z, 3.8, 2.8, 2.7)
      if (p.home.visible) {
        p.flag.rotation.z = yielding
          ? -0.87
          : g.steady
            ? 0.65
            : 0.52 + 0.39 * Math.sin(g.streetTime * 4 + p.x)
      }
    }
    for (const car of this.cars) {
      const { body, pose } = car
      car.clock = (car.clock + car.advance) % line.cycle
      line.sample(car.clock, pose)
      body.position.set(pose.x, asphalt, pose.z)
      body.rotation.y = -pose.yaw
      const clearance = distance(g.x, g.z, pose, 0.95, 2.675) - width
      const lens = camera.y < 1.6 ? distance(camera.x, camera.z, pose, 1, 2.8) : 10
      const alpha = smooth(0.16, 1.23, Math.min(clearance, lens))
      body.visible =
        alpha > 0.02 &&
        hypot(camera.x - pose.x, camera.z - pose.z) < 255 &&
        !obstruction(pose.x, pose.z, 1.9, 5.35, 1.08, pose.yaw)
      body.material.opacity = alpha
      body.material.transparent = alpha < 1
    }
  }
}
