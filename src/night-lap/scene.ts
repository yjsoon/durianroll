import * as T from 'three'
import { Game, type Overview, type Sky } from '../game'
import { clamp, lerp, smooth } from '../geo'
import { husk } from '../durian'
import { LiteRenderer } from '../lite'
import { View } from '../view'
import { Waterline } from '../waterline'
import { haze, nightSky } from '../night/sky'
import { racer } from '../swarm/grid-racers'
import { marshal, wave } from '../swarm/finish-flag'
import { fireworks, burst } from '../swarm/podium-confetti'
import { treat, glint } from '../swarm/race-snacks'
import { releaseBuffers } from '../swarm/phone-mile'
import { NightCity } from './city'
import { finish } from './course'
import { sample, type Lap } from './ghost'
import { line, snacks, type Snack, curvature } from './line'
import { Paddock } from './paddock'
import { CircuitRoad } from './ribbon'
import type { Race, RaceEvent, Rider } from './race'

const up = new T.Vector3(0, 1, 0)
const gold = 0xffd231
const spot = (s: number, lane: number, height: number, point: T.Vector3) => {
  const pose = line(s, lane)
  return point.set(pose.x, height, pose.z)
}
function pose(obj: T.Object3D, s: number, lane: number, y = 0) {
  const p = line(s, lane)
  obj.position.set(p.x, y, p.z)
  obj.rotation.y = -p.yaw
  return obj
}

// Cylindrical pulse and three low streaks behind the rolling fruit. Fade to
// still painted lanes in reduced motion. These are local to the race.
function slip() {
  const points: number[] = []
  const colors: number[] = []
  for (let i = 0; i < 16; i++) {
    const lane = (i % 2 ? 1 : -1) * (1.17 + 0.19 * (i % 4))
    const y = 0.2 + 0.16 * (i >> 2)
    const w = 0.071 + 0.014 * (i % 3)
    const a = 0.11 + 0.29 * (i % 5)
    const b = a + 0.77 + (1.48 * ((i * 31) % 7)) / 7
    points.push(lane, y - w, a, lane, y + w, a, lane * 1.15, y, b)
    const c = new T.Color(i % 4 === 1 ? 0x86fbf1 : i % 3 === 0 ? 0xfff5b3 : 0xffd517)
    colors.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r * 0.48, c.g * 0.46, c.b * 0.44)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  )
}

class Rival {
  readonly root = new T.Group()
  private near: T.Group
  private far: T.Group
  private yaw = 0
  constructor(id: number, lamps: Waterline, skyline: boolean, shadow: T.Mesh) {
    this.near = skyline ? new T.Group() : racer(id)
    this.far = racer(id, true)
    this.root.add(this.near, this.far, shadow)
    lamps.use(this.near)
    lamps.use(this.far)
    shadow.position.set(0, 0.033, 0.05)
    shadow.scale.set(1.12, 1, 2.55)
  }
  place(car: Rider, s: number, lite: boolean, dt: number) {
    const distance = car.s - s
    this.root.visible = distance > -11 && distance < (lite ? 152 : 290)
    if (!this.root.visible) return
    const p = line(car.s, car.lane)
    const target = clamp(Math.atan2(car.strafe, Math.max(11, car.speed)), -0.175, 0.175)
    this.yaw = lerp(this.yaw, target, 1 - Math.exp(-dt * 18))
    this.root.position.set(p.x, 0.014, p.z)
    this.root.rotation.y = -p.yaw - this.yaw
    this.near.visible = !lite && distance < 48
    this.far.visible = !this.near.visible
  }
}

export class NightScene {
  readonly scene = new T.Scene()
  readonly game = new Game()
  readonly v: View
  readonly city: NightCity
  readonly road = new CircuitRoad()
  readonly pit = new Paddock()
  readonly sky = nightSky()
  readonly official = marshal()
  private readonly lamps = new Waterline()
  private readonly shade = new T.Mesh(
    new T.CircleGeometry(1, 22).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x08091e, transparent: true, opacity: 0.55, depthWrite: false }),
  )
  private readonly rivals: Rival[]
  private readonly dots = snacks.map(({ kind }) => treat(kind))
  private readonly rings: T.InstancedMesh
  private readonly ringMat = new T.Object3D()
  private readonly cargo: T.Mesh[] = []
  private readonly arrivals: { o: T.Mesh; from: T.Vector3; target: T.Vector3; time: number }[] = []
  private readonly trail = slip()
  private readonly phantom = new T.Mesh(
    husk(false, false),
    new T.MeshBasicMaterial({ color: 0x88ebe9, transparent: true, depthWrite: false, opacity: 0.3 }),
  )
  private readonly sun = new T.DirectionalLight(0xa6cfff, 0.86)
  private readonly eye = new T.Vector3()
  private readonly target = new T.Vector3()
  private readonly temp = new T.Vector3()
  private readonly inverse = new T.Matrix4()
  private show = fireworks(34)
  private direction = 0
  private anchor = 0
  private sideways = 0
  private offset = 0
  private signal = 0
  private time = 0
  private ids = new Set<number>()
  private readonly lite: boolean
  private disposed = false

  constructor(race: Race, overview: Overview, skyline: Sky[], renderer?: View['renderer']) {
    const { scene, game: g } = this
    const p = line(race.player.s, race.player.lane)
    Object.assign(g, {
      d: race.diameter,
      x: p.x,
      z: p.z,
      yaw: p.yaw,
      outing: true,
      onDeck: false,
      night: true,
      countdown: false,
    })
    const v = (this.v = new View(g, renderer))
    v.d = g.d
    v.renderer.shadowMap.enabled = false
    this.lite = v.renderer instanceof LiteRenderer
    if (v.renderer instanceof LiteRenderer) v.renderer.backdrop = 0xff211007
    v.setFruitLighting(true)
    this.lamps.lantern.value = 0.62
    this.show.scale.setScalar(0.87)
    this.rivals = [2, 1, 3, 0, 4].map((id) => new Rival(id, this.lamps, this.lite, this.shade.clone()))
    const city = (this.city = new NightCity(overview, skyline))
    this.sun.position.set(-0.8, 1.5, -0.44)
    scene.fog = new T.Fog(haze, 420, 1850)
    scene.userData.night = true
    scene.add(
      new T.HemisphereLight(0xa7bcff, 0x9363af, 0.56),
      this.sun,
      this.sky,
      city.root,
      this.road.root,
      this.pit.root,
    )
    scene.add(v.shell, v.shadow, v.ride.burst, this.trail, this.phantom)
    for (const other of this.rivals) scene.add(other.root)
    scene.add(pose(this.official, finish, 7), pose(this.show, finish + 268, 12))
    this.lamps.use(this.official)
    const ring = new T.RingGeometry(0.5, 0.64, 20).rotateX(-Math.PI / 2)
    this.rings = new T.InstancedMesh(ring, new T.MeshBasicMaterial({ color: gold }), 10)
    this.rings.frustumCulled = false
    scene.add(this.rings)
    for (const item of snacks) {
      const mesh = this.dots[item.id]
      scene.add(mesh)
      mesh.position.set(item.x, 0.91, item.z)
      mesh.rotation.y = -item.yaw
      mesh.scale.setScalar(1.08)
    }
    this.reset(race)
  }
  reset(race: Race) {
    const { v, game: g } = this
    for (const o of this.cargo) v.shell.remove(o)
    this.cargo.length = 0
    this.arrivals.length = 0
    this.ids.clear()
    const p = race.player
    const a = line(p.s, p.lane)
    this.time = this.direction = this.offset = this.signal = 0
    this.anchor = this.sideways = p.lane
    Object.assign(g, {
      x: a.x,
      z: a.z,
      yaw: a.yaw,
      d: race.diameter,
      elapsed: 0,
      count: 0,
      moving: false,
      boosting: false,
      lastPickup: -10,
      lastHit: -10,
      hitPower: 0,
      showcase: 0,
    })
    v.shell.rotation.set(-0.24, -a.yaw, 0.039, 'YXZ')
    v.support.reset()
    v.ride.reset()
    v.d = g.d
    v.pop = 0
    this.update(race, 0)
  }

  // Handle the physical pickups at the same time as the audio and score.
  accept(e: RaceEvent) {
    const { v, game: g } = this
    if (e.event === 'treat') {
      this.pin(e.snack)
      g.lastPickup = g.elapsed
      v.pop = g.steady ? 0 : 0.033
    } else if (e.event === 'bump') {
      const a = g.yaw
      g.lastHit = g.elapsed
      g.hitPower = e.power
      g.hitX = -e.side * Math.cos(a)
      g.hitZ = -e.side * Math.sin(a)
      g.hitSide = e.side
      g.lastImpact = {
        id: 'race',
        k: 0,
        x: g.x,
        z: g.z,
        s: 1,
        r: 1,
        name: e.wall ? 'Barrier' : 'Racing car',
        yaw: a,
      }
    }
  }

  private pin(item: Snack) {
    if (this.ids.has(item.id)) return
    this.ids.add(item.id)
    const { shell } = this.v
    const n = this.ids.size - 1
    const golden = 2.39996322973
    // A fixed Fibonacci arrangement reserves the cheek and forehead. Old
    // pieces remain visible for 20 more finds before their slot is reused.
    const spots = 20
    const j = n % spots
    const z = -0.962 + (1.47 * (((j * 7) % spots) + 0.5)) / spots
    const a = ((j * 7) % spots) * golden
    const q = Math.sqrt(1 - z * z)
    const normal = new T.Vector3(Math.sin(a) * q, Math.cos(a) * q, z)
    const o = treat(item.kind)
    o.scale.setScalar(0.247 + (n % 4) * 0.009)
    o.quaternion.setFromUnitVectors(up, normal)
    o.rotateY(a)
    const target = normal.multiplyScalar(0.508)
    const from = this.dots[item.id].position.clone()
    shell.add(o)
    o.position.copy(target)
    this.cargo.push(o)
    if (this.cargo.length > spots) shell.remove(this.cargo.shift()!)
    if (!this.game.steady) {
      o.userData.flying = true
      this.arrivals.push({ o, from, target, time: this.time })
    }
  }

  private direct(race: Race, dt: number) {
    const p = race.player
    const s = p.s
    const focus = this.v.camera
    const tall = smooth(1.18, 0.55, focus.aspect)
    const wide = smooth(1.86, 2.45, focus.aspect)
    const steady = this.game.steady
    const adjust = dt ? 1 - Math.exp(-dt * 11) : 1
    const pace = steady ? 0 : smooth(20, 72, p.speed)
    this.anchor = lerp(this.anchor, p.lane, adjust)
    this.sideways = lerp(this.sideways, this.anchor, adjust)
    this.offset = lerp(this.offset, pace, 1 - Math.exp(-dt * 3))
    this.signal = lerp(this.signal, steady ? 0 : smooth(0, 0.65, race.surge), 1 - Math.exp(-dt * 6))
    const start = smooth(-10, -45, s)
    const eyeLag = 7.25 + 0.58 * tall + 0.42 * this.offset + 0.43 * this.signal + (this.v.d - 1.9) * 2.04
    const apex = curvature(s + eyeLag * 0.5)
    this.direction = lerp(this.direction, clamp(apex * 24, -1, 1), adjust)
    const height =
      3.84 + 0.18 * wide + 0.48 * tall + (this.v.d - 1.9) * 1.43 + 0.67 * Math.abs(this.direction)
    const lookAhead = 6.15 + pace * 0.85 - 0.24 * this.signal
    const easeOut = race.finishTime ? smooth(0, 2.4, race.parade) : 0
    const bias = lerp(0.65, 0.81, tall)
    const lane = this.sideways * bias
    const eye = spot(s - eyeLag - 1.4 * easeOut, lane, height + 0.35 * easeOut, this.eye)
    const gaze = spot(
      s + lookAhead,
      this.anchor * 0.59 + this.direction * 0.85,
      1.01 +
        0.23 * tall +
        start * 0.13 +
        this.v.d * 0.056 +
        0.59 * smooth(finish - 165, finish - 14, s) +
        0.44 * easeOut,
      this.target,
    )
    // Keep the focal point above the road when tracks curve back under our
    // line of sight. Look through a turn without scraping the outer fence.
    if (!steady) {
      const impact = race.impact * race.side * 0.105
      const yaw = this.game.yaw
      eye.x += Math.cos(yaw) * impact
      eye.z += Math.sin(yaw) * impact
    }
    focus.position.copy(eye)
    focus.lookAt(gaze)
    if (!steady) focus.rotateZ(-this.direction * 0.045 + race.impact * race.side * 0.019)
    focus.near = 0.075
    focus.far = 3150
    focus.fov = 59 + 23 * tall - 4 * wide + this.offset * 2.1 + this.signal * 4
    focus.updateProjectionMatrix()
    focus.updateMatrixWorld()
    this.sky.scale.setScalar(2720)
    this.sky.position.copy(focus.position)
  }

  private fruit(race: Race, dt: number) {
    const { game: g, v } = this
    const p = race.player
    const a = line(p.s, p.lane)
    const dx = a.x - g.x,
      dz = a.z - g.z
    const speed = p.speed
    g.vx = Math.sin(a.yaw) * speed + Math.cos(a.yaw) * p.strafe
    g.vz = -Math.cos(a.yaw) * speed + Math.sin(a.yaw) * p.strafe
    g.boosting = race.surge > 0
    g.traction.momentum = Math.min(0.78, p.speed / 86)
    g.moving = speed > 0.1
    g.elapsed = this.time
    g.count = race.food
    g.streetTime = this.time
    g.showcase = race.finishTime ? 6 : 0
    g.yaw = a.yaw
    g.x = a.x
    g.z = a.z
    g.d = race.diameter
    const d = (v.d = lerp(v.d, g.d, dt ? 1 - Math.exp(-dt * 10) : 1))
    v.roll(dx, dz)
    const shell = v.shell
    // The ground plane here is the actual blacktop rather than tiles.
    v.grounding.update(g, d, -0.039, false)
    shell.position.set(a.x, 0.5 * d, a.z)
    v.pop *= Math.exp(-dt * 10)
    v.ride.shape(g, shell, d, v.pop, v.camera)
    v.expression.update(g, this.time, dt)
    if (this.arrivals.length) {
      if (shell.matrixAutoUpdate) shell.updateMatrix()
      this.inverse.copy(shell.matrix).invert()
      for (let j = this.arrivals.length - 1; j >= 0; j--) {
        const { o, time, from, target } = this.arrivals[j]
        const progress = smooth(0, 0.15, this.time - time)
        if (progress >= 1) {
          o.userData.flying = false
          o.position.copy(target)
          this.arrivals.splice(j, 1)
        } else {
          // Start at the actual snack. Shorten a fast pickup's trail so a
          // car travelling behind us cannot carry it out of the frame.
          this.temp.copy(from).applyMatrix4(this.inverse).clampLength(0, 1.18)
          o.position.copy(this.temp).lerp(target, progress)
        }
      }
    }
    v.support.place(v.grounding, this.cargo, d, dt, false)
    v.shadow.material.color.setHex(0x111128)
    v.shadow.scale.setScalar(d * 1.09)
    v.shadow.material.opacity = Math.min(0.88, v.shadow.material.opacity * 1.75)
    v.shadow.position.y = 0.058
    this.trail.visible = !g.steady && (race.surge > 0 || race.drafting > 0.35)
    if (this.trail.visible) {
      this.trail.position.set(a.x, 0.11, a.z)
      this.trail.rotation.y = -a.yaw
      const boost = race.surge > 0
      this.trail.material.opacity = boost ? 0.68 : 0.43 * race.drafting
      this.trail.scale.set(d * 0.516, 1, (boost ? 1.7 : 0.88) + Math.sin(this.time * 47) * 0.14)
      this.trail.material.color.setHex(boost ? 0xffffff : 0x92fff4)
    }
  }

  private stock(race: Race) {
    const s = race.player.s,
      t = this.game.steady ? 0 : this.time
    let count = 0
    glint(t, this.game.steady)
    for (let i = 0; i < snacks.length; i++) {
      const item = snacks[i],
        o = this.dots[i],
        d = item.s - s
      o.visible = d > -4 && d < (this.lite ? 120 : 202) && !race.picked[i]
      if (!o.visible) continue
      o.position.y = 0.96 + Math.sin(t * 3.5 + i * 1.54) * 0.105
      o.rotation.y = -item.yaw + 0.24 + Math.sin(t * 2 + i * 0.43) * 0.27
      this.ringMat.position.set(item.x, 0.052, item.z)
      this.ringMat.updateMatrix()
      this.rings.setMatrixAt(count++, this.ringMat.matrix)
    }
    this.rings.count = count
    this.rings.instanceMatrix.needsUpdate = count > 0
  }
  private ghost(race: Race, record?: Lap) {
    const o = this.phantom
    o.visible = false
    if (!record || race.phase !== 'race' || race.time >= record.time) return
    const state = sample(record, race.time)
    const lead = state.s - race.player.s
    // When both runs coincide, fading out is important: there's only ever
    // one solid fruit, even on two identical launches.
    if (lead < 1.7 || lead > 147) return
    o.visible = true
    o.material.opacity = 0.4 * smooth(1.7, 5, lead) * smooth(147, 66, lead)
    const a = line(state.s, state.lane)
    o.position.set(a.x, state.radius + 0.07, a.z)
    o.scale.setScalar(2 * state.radius)
    o.rotation.set(-state.s / state.radius, -a.yaw, 0, 'YXZ')
  }
  /** Update from the exact physics state. Safe to draw again with dt zero
   * on resize or after context restoration, even when paused. */
  update(race: Race, dt: number, record?: Lap) {
    if (this.disposed) return
    this.time += dt
    const s = race.player.s
    const { v, game: g, lite } = this
    this.direct(race, dt)
    this.fruit(race, dt)
    this.ghost(race, record)
    this.stock(race)
    for (let i = 0; i < this.rivals.length; i++) this.rivals[i].place(race.racers[i], s, lite, dt)
    const cam = v.camera
    this.road.update(cam, s, lite)
    this.pit.update(
      cam,
      s,
      this.time,
      g.steady,
      lite,
      race.phase === 'grid' ? 5 : race.lights,
      Boolean(race.finishTime),
    )
    this.city.update(cam, s, this.time, g.steady, lite)
    this.official.visible = s > finish - 180
    if (this.official.visible) wave(this.official, this.time, g.steady)
    this.show.visible = s > finish - 218
    if (this.show.visible)
      burst(this.show, race.finishTime ? race.parade + 3.05 : Math.max(0, 3.05 - (finish - s) / 69), g.steady)
  }
  draw() {
    if (!this.disposed) this.v.renderer.render(this.scene, this.v.camera)
  }
  release() {
    if (this.v.renderer instanceof T.WebGLRenderer) releaseBuffers(this.v.renderer, this.scene)
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    const { v } = this
    window.removeEventListener('resize', v.onResize)
    this.road.dispose()
    this.city.dispose()
    this.pit.dispose()
    this.release()
    this.scene.clear()
    if (v.renderer instanceof T.WebGLRenderer) v.renderer.dispose()
    v.renderer.domElement.remove()
  }
}
