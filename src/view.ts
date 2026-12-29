import { signGeometry, signMaterial } from './signs'
import { Finale, souvenir } from './finale'
import { Wake } from './wake'
import { stickyTower } from './skyline'
import { Gleam } from './gleam'
import { SandsShot } from './sands'
import { floorAt } from './actors'
import { durian } from './durian'
import { LiteRenderer } from './lite'
import * as T from 'three'
import { Art, gem, gold, mat } from './art'
import { Game, type Item } from './game'
import { IslandMap } from './map'
import { mulberry, clamp, inPoly, polygonCuts } from './geo'
import { model, bus } from './props'
import { heading, hallLocal, hallFloor } from './market'

function clouds() {
  const sky = new T.Group(),
    c = new Art(),
    random = mulberry(84637)
  for (let i = 0; i < 40; i++) {
    const phi = i * 2.4,
      x = Math.cos(phi) * 0.63,
      z = Math.sin(phi) * 0.63,
      y = 0.07 + random() * 0.34
    for (let j = -3; j <= 3; j++) {
      const s = 0.046 + random() * 0.063 - 0.009 * Math.abs(j)
      c.add(
        gem,
        0xffffff,
        x + j * 0.027 * Math.sin(phi),
        y + s * 0.24,
        z - j * 0.027 * Math.cos(phi),
        s * 1.46,
        s * 0.87,
        s,
        j,
      )
    }
  }
  const m = c.mesh(false)
  m.material = new T.MeshLambertMaterial({ color: 0xfffefe, fog: false, emissive: 0x565d67 })
  sky.add(m)
  const gradient = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    vertexShader:
      'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying float h;void main(){gl_FragColor=vec4(mix(vec3(.757,.933,.965),vec3(.19,.73,1.),smoothstep(-.06,.43,h)),1.);}',
  })
  const dome = new T.Mesh(new T.SphereGeometry(0.92, 48, 32), gradient)
  dome.renderOrder = -10
  sky.add(dome)
  return sky
}
const axis = new T.Vector3(),
  temp = new T.Vector3()
export class View {
  renderer: T.WebGLRenderer | LiteRenderer
  camera = new T.PerspectiveCamera(62, 1, 0.04, 1250)
  scene = new T.Scene()
  sky = clouds()
  sunlight = new T.DirectionalLight(0xfff1d2, 2)
  shell = durian()
  gleam = new Gleam()
  shadow = new T.Mesh(
    new T.CircleGeometry(0.5, 40),
    new T.MeshBasicMaterial({ transparent: true, color: 0x302942, opacity: 0.32, depthWrite: false }),
  )
  private strait = new T.Color(0x39bed2)
  fog = new T.Fog(0xc1eef6, 120, 740)
  private sparkle = mulberry(814)
  eyes = this.shell.getObjectByName('blink')!
  smile = this.shell.getObjectByName('chomp')!
  joy = this.shell.getObjectByName('joy')!
  stickers: T.Object3D[] = []
  shot?: SandsShot
  victory?: Finale
  // Only the closest few pickups need an airborne transition.
  flights: { obj: T.Group; from: T.Vector3; to: T.Vector3; time: number }[] = []
  particles: { mesh: T.Mesh; velocity: T.Vector3; life: number }[] = []
  geom = new T.OctahedronGeometry(1)
  sparks = [0xffdb43, 0xffffff, 0xff685d, 0x23ffee].map((color) => new T.MeshBasicMaterial({ color }))
  zoom = 1
  tilt = 0
  d = 0.6
  rise = 0
  pop = 0
  last = 0
  fpsTimer = 0
  fpsFrames = 0
  private simplifyShadows = false
  private slowWindows = 0
  private ratioCap = 1.7
  map!: IslandMap
  crest = 0
  markers = new Map<string, T.Group>()
  markerGroup = new T.Group()
  waves = new T.Group()
  wake?: Wake
  archipelago(t: number) {
    const g = this.game
    if (!this.markers.size) {
      this.scene.add(this.markerGroup, this.waves)
      for (const island of g.islands) {
        const marker = new T.Group(),
          a = new Art()
        a.add(new T.OctahedronGeometry(1), gold, 0, 300, 0, 210, 345, 210)
        const ring = new T.Mesh(
          new T.RingGeometry(310, 367, 32),
          new T.MeshBasicMaterial({ color: 0xfff2ab, side: T.DoubleSide }),
        )
        ring.rotation.x = -Math.PI / 2
        marker.add(a.mesh(false), ring)
        marker.position.set(island.x, 10, island.z)
        this.markers.set(island.id, marker)
        this.markerGroup.add(marker)
      }
      const rand = mulberry(5050),
        foam = new Art()
      for (let i = 0; i < 7900; i++)
        foam.ground(
          i % 2 ? 0x8de6ed : 0x55d8de,
          rand() * 74000 - 37000,
          -5.38,
          rand() * 55000 - 30000,
          rand() * 255 + 32,
          18,
        )
      this.waves.add(foam.mesh(false))
    }
    this.waves.position.x = Math.sin(t * 0.7) * 71
    let next = true
    for (const island of g.islands) {
      const m = this.markers.get(island.id)!
      m.visible = !g.taken.has(island.id)
      if (!m.visible) continue
      m.rotation.y = t * 2
      m.children[0].position.y = 120 + Math.sin(t * 3) * 98
      m.scale.setScalar(next ? 1.42 : 0.65)
      next = false
    }
  }
  // Roll up the outside edge of a roof, then settle back on the street.
  floorHeight() {
    const g = this.game,
      d = g.visual
    if (g.indoors) return hallFloor(hallLocal(g.x, g.z).u)
    if (g.sea || d < 8 || d > 680) return 0
    let top = 0
    g.nearby(g.x, g.z, d * 0.6 + 100, (i) => {
      const [x, z, w, b, h] = g.sky[i]
      if (h > 1.8 * d || g.taken.buildings[i]) return
      const dx = Math.max(0, Math.abs(x - g.x) - w * 0.38),
        dz = Math.max(0, Math.abs(z - g.z) - b * 0.38)
      const dist = Math.sqrt(dx * dx + dz * dz)
      if (dist < d * 0.52) top = Math.max(top, h * clamp(1 - dist / (d * 0.52), 0, 1))
    })
    for (const s of g.special.slice(0, 3)) {
      if (!g.taken.has(s.id) && s.points && inPoly(g.x, g.z, s.points)) top = Math.max(top, 11)
    }
    return top
  }
  constructor(
    public game: Game,
    renderer = makeRenderer(),
  ) {
    this.renderer = renderer
    const r = this.renderer
    document.body.prepend(r.domElement)
    r.domElement.id = 'view'
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    const sun = this.sunlight
    sun.castShadow = true
    sun.shadow.mapSize.set(1536, 1536)
    sun.shadow.normalBias = 0.012
    sun.shadow.bias = -0.00028
    this.scene.fog = this.fog
    this.scene.add(
      sun,
      sun.target,
      new T.HemisphereLight(0xfffaff, 0xc4d8ff, 1.93),
      this.sky,
      this.shell,
      this.shadow,
      this.gleam.mesh,
    )
    this.shadow.rotation.x = -Math.PI / 2
    this.resize()
    window.addEventListener('resize', () => this.resize())
  }
  resize() {
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, this.ratioCap, Math.sqrt(2500000 / (innerWidth * innerHeight))),
    )
    this.renderer.setSize(innerWidth, innerHeight)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.fov = this.camera.aspect < 0.9 ? clamp(52 / this.camera.aspect, 69, 98) : 62
    this.camera.updateProjectionMatrix()
  }
  arrive() {
    this.tilt = 0
    this.zoom = 1
    this.rise = 0
    this.crest = this.floorHeight() + (this.map.relief?.at(this.game.x, this.game.z) || 0)
    this.shell.rotation.set(0, heading - this.game.yaw, 0)
    this.particles.forEach((p) => p.mesh.removeFromParent())
    this.particles = []
    this.flights.forEach((a) => a.obj.position.copy(a.to))
    this.flights = []
    this.pop = 0
  }
  roll(dx: number, dz: number) {
    const l = Math.hypot(dx, dz)
    if (l > 0) this.shell.rotateOnWorldAxis(axis.set(dz, 0, -dx).normalize(), (l * 2) / this.d)
  }
  attach(t: Item, restoring = false) {
    const g = this.game
    if (t.k === -1) this.map.removeBuilding(t.idx!)
    if (t.k >= 0 && !t.motion) this.map.propsDirty = true
    if (
      !restoring &&
      ((this.last > g.elapsed - 0.045 && t.k === -1) || (t.k >= 0 && t.s < g.visual * 0.026))
    )
      return
    this.last = g.elapsed
    this.pop = 0.062
    const s = t.s / g.visual
    let mesh: T.Object3D
    if (t.sign !== undefined) mesh = new T.Mesh(signGeometry(t.sign), signMaterial())
    else if (t.k >= 0) mesh = new T.Mesh(t.route ? bus(t.route, t.dest!) : model(t.k), mat)
    else if (t.k === -3) {
      mesh = souvenir(this, t)
    } else if (t.k === -2 && t.id.startsWith('L')) {
      mesh = this.map.landmark(t.id).clone()
      mesh.visible = true
      mesh.position.set(0, 0, 0)
      mesh.scale.setScalar(1 / t.s)
    } else if (t.k === -2) {
      const town = new T.Group()
      const replica = this.map.landmark(t.id).clone()
      replica.position.y = 0
      replica.visible = true
      const center = g.special.find((s) => s.id === t.id)!
      replica.position.x -= center.x
      replica.position.z -= center.z
      town.add(replica)
      town.scale.setScalar(1 / t.s)
      mesh = town
    } else {
      mesh = stickyTower(g.sky[t.idx!])
    }
    if (t.rail !== undefined) mesh.scale.set(t.rail / t.s, 2.6 / t.s, 2.6 / t.s)
    const obj = new T.Group()
    obj.add(mesh)
    obj.scale.setScalar(t.k === -3 ? 0.34 : Math.min(0.296, s * (t.k >= 0 ? 1.24 : 1.06)))
    obj.userData.d = g.visual
    obj.userData.original = obj.scale.x
    if (t.k === -1) {
      const [, , , , h, w, b] = g.sky[t.idx!]
      mesh.scale.set(w / t.s, h / t.s, b / t.s)
      mesh.position.y = (h / t.s) * 0.482
    }
    axis.set(t.x - g.x, 0.24 * g.visual, t.z - g.z).normalize()
    if (t.k >= 0 && !restoring) {
      const dx = g.x - t.x,
        dz = g.z - t.z
      const c = Math.cos(g.yaw),
        sn = Math.sin(g.yaw)
      const side =
        Math.abs(dx * c + dz * sn) < 0.08 * g.d ? (g.count % 2 ? 1 : -1) : Math.sign(-dx * c - dz * sn)
      const spread = 0.48 + 0.35 * Math.sin(g.count * 2.17)
      axis
        .set(
          c * side * spread - sn * 0.42,
          0.57 + 0.35 * Math.sin(g.count * 1.25),
          sn * side * spread + c * 0.42,
        )
        .normalize()
      // Anticipate the spin during the hop. A cup lands on the visible
      // shoulder rather than immediately rotating under the fruit.
      const speed = Math.hypot(g.vx, g.vz)
      if (speed > 0.01) axis.applyAxisAngle(temp.set(g.vz, 0, -g.vx).normalize(), (-speed * 0.56) / this.d)
    }
    axis.applyQuaternion(this.shell.quaternion.clone().invert())
    if (t.k !== -3 && t.k !== -2) {
      const fruit = this.shell.children[0]
      axis.applyQuaternion(fruit.quaternion.clone().invert())
      if (axis.z > 0.59 && Math.hypot(axis.x, axis.y * 1.32) < 0.788) {
        if (axis.lengthSq() === 0) axis.set(0, 1, 0)
        const a = Math.atan2(axis.y * 1.32, axis.x)
        axis.set(0.793 * Math.cos(a), 0.64 * Math.sin(a), 0.593).normalize()
      }
      axis.applyQuaternion(fruit.quaternion)
    }
    obj.position.copy(axis).multiplyScalar(t.k === -1 ? 0.507 : t.k >= 0 ? 0.519 : 0.526)
    obj.userData.item = {
      k: t.k,
      name: t.name,
      id: t.id,
      s: t.s,
      r: t.r,
      idx: t.idx,
      yaw: t.yaw,
      route: t.route,
      dest: t.dest,
      sign: t.sign,
      rail: t.rail,
    }
    obj.quaternion.setFromUnitVectors(temp.set(0, 1, 0), axis)
    obj.rotateY(t.yaw)
    this.shell.add(obj)
    this.stickers.push(obj)
    if (t.id === 'LMarina Bay Sands' && g.showcase > 0) this.shot = new SandsShot(this, obj)
    else if (!restoring && this.flights.length < 10 && t.k !== -3 && t.s > g.visual * 0.045) {
      const from = new T.Vector3(
        t.x,
        t.k >= 0 ? floorAt(t) + (t.lift || 0) : this.map.relief?.at(t.x, t.z) || 0,
        t.z,
      )
      this.flights.push({ obj, from, to: obj.position.clone(), time: 0 })
      obj.userData.finalPos = obj.position.clone()
    }
    if (this.stickers.length > 50) {
      let next = 0,
        score = Infinity
      for (let i = 0; i < this.stickers.length - 1; i++) {
        const o = this.stickers[i],
          it = o.userData.item
        const weight =
          (it.id === 'LMarina Bay Sands' ? 100 : it.k === -2 ? 6 : it.k === -3 ? 2 : 1) *
          o.userData.d *
          o.userData.original *
          (1 + i * 0.011)
        if (weight < score) {
          next = i
          score = weight
        }
      }
      const [old] = this.stickers.splice(next, 1)
      old.removeFromParent()
    }
    if (this.particles.length < 64)
      for (let i = 0; i < 9; i++) {
        const m = new T.Mesh(this.geom, this.sparks[i % 4])
        m.position.set(g.x, this.crest + g.visual * 0.71, g.z)
        const v = new T.Vector3(Math.sin(i * 2.4), this.sparkle() * 1.55, Math.cos(i * 2.4)).multiplyScalar(
          g.visual * 1.35,
        )
        this.scene.add(m)
        this.particles.push({ mesh: m, velocity: v, life: 0.46 })
      }
  }
  // Only a presented frame has a wall-clock duration. Replay speed, a
  // paused tab and off-screen captures must not change the quality budget.
  draw(dt: number, t: number, frameTime = 0) {
    const g = this.game,
      { x, z, yaw } = g
    this.map.update(t)
    const d = (this.d += (g.visual - this.d) * (1 - Math.exp(-7 * dt)))
    this.pop *= Math.exp(-8 * dt)
    const delighted = (g.showcase > 0 && g.showcase < 2.3) || g.won
    this.eyes.scale.y = delighted ? 1 : clamp(Math.abs(((t + 1.5) % 5.25) - 2.625) * 12, 0.115, 1)
    this.joy.visible = delighted
    this.smile.scale.y = delighted ? 1.29 : 0.32 + Math.min(0.74, this.pop * 14)
    this.smile.scale.x = delighted ? 1.23 : 1 - this.pop * 3
    if (g.won && !this.victory) this.victory = new Finale(this)
    const ground = this.floorHeight() + (this.map.relief?.at(x, z) || 0)
    if (g.indoors || !dt) this.crest = ground
    else this.crest += (ground - this.crest) * (1 - Math.exp(-dt * 9))
    if (g.sea) this.archipelago(t)
    if (!this.wake) {
      this.wake = new Wake(this.map.data)
      this.scene.add(this.wake.root)
    }
    const wet = this.wake.update(g, this.map.relief?.at(x, z) || 0, t)
    this.shadow.material.opacity = wet ? 0.21 : 0.32
    this.shell.position.set(x, this.crest + 0.065 + d * 0.524, z)
    this.shell.scale.setScalar(d * (1 + this.pop))
    this.shadow.position.set(x, this.crest + 0.123, z)
    this.shadow.scale.setScalar(d * 1.26)
    for (const o of this.stickers) {
      const s = (o.userData.d / d) * o.userData.original
      o.visible = s > 0.009 || o.userData.item.id === 'LMarina Bay Sands'
      o.scale.setScalar(Math.min(0.34, s))
    }
    if (this.flights.length) {
      const inv = this.shell.quaternion.clone().invert()
      for (let i = this.flights.length - 1; i >= 0; i--) {
        const flight = this.flights[i],
          { obj, from, to } = flight
        const p = Math.min(1, (flight.time += dt) / 0.32)
        const f = 1 - (1 - p) ** 2
        obj.position.copy(from).sub(this.shell.position).divideScalar(this.shell.scale.x)
        obj.position.applyQuaternion(inv).lerp(to, f)
        obj.position.addScaledVector(temp.set(0, 1, 0).applyQuaternion(inv), Math.sin(p * Math.PI) * 0.396)
        obj.scale.multiplyScalar(1 + 0.24 * Math.sin(Math.PI * p))
        if (p >= 1 || !obj.parent) this.flights.splice(i, 1)
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.life -= dt
      if (p.life <= 0) {
        p.mesh.removeFromParent()
        this.particles.splice(i, 1)
        continue
      }
      p.velocity.y -= dt * d * 4
      p.mesh.position.addScaledVector(p.velocity, dt)
      const size = d * 0.085 * p.life
      p.mesh.scale.set(size, size * 1.8, size)
      p.mesh.rotation.z += dt * 7
    }
    const cam = this.camera,
      s = Math.sin(yaw),
      c = Math.cos(yaw)
    const scale = clamp(Math.log2(d / 0.6) / 8, 0, 1)
    const portrait = clamp((0.8 - cam.aspect) * 3, 0, 1)
    let pitch =
      0.077 + 0.33 * scale + 0.27 * clamp(Math.log2(d / 120) * 0.48, 0, 1) + this.tilt - portrait * 0.035
    const indoor = g.indoors
    const { u } = hallLocal(x, z)
    if (indoor)
      pitch = 0.096 + 0.09 * clamp((d - 0.7) / 1.23, 0, 1) + 0.205 * clamp((u - 30) / 6, 0, 1) + this.tilt
    const radius =
      (g.sea
        ? Math.max(d * 4, 10500)
        : d *
          (3.81 - portrait * 0.68 + (indoor ? 1.34 * portrait * clamp(1.8 - d, 0, 1) : 0)) *
          (1 - 0.18 * scale)) * this.zoom
    // Retain a clear view in narrow streets by pitching up over nearby roofs.
    let rise = 0
    if (!g.sea && !indoor) {
      const range = Math.min(270, radius)
      for (const i of this.map.details.keys()) {
        const [u, v, w, h, height] = g.sky[i],
          along = (x - u) * s + (v - z) * c
        if (
          along < -w ||
          along > range + w ||
          Math.abs((x - u) * c + (z - v) * s) > Math.hypot(w, h) * 0.59
        )
          continue
        const pts = g.footprints.get(i)!
        for (const q of [0.2, 0.55, 0.85, 1]) {
          if (inPoly(x - s * range * q, z + c * range * q, pts)) {
            rise = Math.max(rise, Math.atan2(height + 1, range * q) - pitch)
            break
          }
        }
      }
    }
    this.rise += (rise - this.rise) * (1 - Math.exp(-dt * (rise > this.rise ? 24 : 5)))
    pitch = g.sea ? 1.23 : clamp(pitch + this.rise, 0.03, 1.285)
    const a = pitch + (g.sea ? 0.084 : 0.177 + portrait * 0.084),
      y = this.crest + 0.065 + d * 0.54 + radius * Math.sin(a),
      dist = radius * Math.cos(a)
    cam.position.set(x - s * dist, y, z + c * dist)
    cam.lookAt(
      cam.position.x + s * Math.cos(pitch),
      y - Math.sin(pitch),
      cam.position.z - c * Math.cos(pitch),
    )
    cam.near = Math.max(0.035, d * 0.039)
    cam.far = Math.max(2300, d * 23)
    cam.updateProjectionMatrix()
    this.fog.near = Math.max(155, Math.min(1030, d * 12), d * 5)
    this.fog.far = Math.max(885, Math.min(1850, d * 19 + 720), d * 12)
    if (g.sea) {
      this.fog.near = 22000
      this.fog.far = 48000
    }
    if (this.shot) {
      if (g.showcase > 0) {
        this.shot.pose(g.showcase)
        cam.updateProjectionMatrix()
      } else {
        this.shot.release()
        this.shot = undefined
      }
    }
    if (this.victory) this.victory.pose(g.winTime)
    this.sky.scale.setScalar(cam.far)
    this.sky.position.copy(cam.position)
    this.sky.rotation.y = t * 0.002
    this.sky.visible = !g.sea || g.won
    this.scene.background = g.sea && !g.won ? this.strait : null
    const sun = this.sunlight,
      r = Math.max(27, d * 6)
    sun.position.set(x - r * 0.84, r * 1.76, z - r * 0.45)
    sun.target.position.set(x, 0, z)
    const shadows = d < 75 && !this.simplifyShadows
    if (sun.castShadow !== shadows) {
      sun.castShadow = shadows
      this.renderer.shadowMap.enabled = sun.castShadow
    }
    const sc = sun.shadow.camera
    sc.left = sc.bottom = -r
    sc.right = sc.top = r
    sc.far = r * 5
    sc.updateProjectionMatrix()
    // Keep the ball visible when reversing towards the market or a tall block.
    for (const [i, b] of this.map.details) {
      const [u, v, w, l, h] = g.sky[i]
      const footprint = g.footprints.get(i)
      b.visible = true
      if (!footprint || Math.abs(x - u) > w * 0.5 + dist + d || Math.abs(z - v) > l * 0.5 + dist + d)
        continue
      if (inPoly(x, z, footprint)) {
        b.visible = false
        continue
      }
      // Two rays around the centre ray catch oblique facades without
      // hiding an entire block when the camera looks parallel to it.
      const hits: number[] = []
      for (const offset of [0, d * 0.23, -d * 0.23]) {
        hits.length = 0
        polygonCuts([x + c * offset, z + s * offset], [cam.position.x, cam.position.z], footprint, hits)
        if (
          hits.some((t) => this.shell.position.y + (y - this.shell.position.y) * t - 0.14 * d * (1 - t) < h)
        ) {
          b.visible = false
          break
        }
      }
    }
    for (const it of g.special) {
      const m = this.map.specials.get(it.id)!
      if (!m.visible) continue
      if (it.points && inPoly(x, z, it.points) && d < 9) {
        m.visible = false
        continue
      }
      for (const j of [0.22, 0.5, 0.8, 1]) {
        const u = x - s * j * dist,
          v = z + c * j * dist,
          eye = this.shell.position.y + (y - this.shell.position.y) * j
        if (
          eye < (it.points ? 11 : it.s * 0.75) &&
          (it.points ? inPoly(u, v, it.points) : Math.hypot(u - it.x, v - it.z) < it.r * 0.73)
        ) {
          m.visible = false
          break
        }
      }
    }
    this.gleam.update(g, cam, t)
    this.map.cover(cam.position, this.shell.position, d)
    this.map.actors.update(g, cam.position)
    this.renderer.render(this.scene, cam)
    if (frameTime <= 0 || frameTime > 0.28) return
    this.fpsTimer += frameTime
    this.fpsFrames++
    if (this.fpsTimer > 2) {
      const fps = this.fpsFrames / this.fpsTimer
      this.slowWindows = fps < 24 ? this.slowWindows + 1 : 0
      const ratio = this.renderer.getPixelRatio()
      const minRatio = this.renderer instanceof LiteRenderer ? 0.35 : 0.72
      if (fps < 29 && ratio > minRatio + 0.01) {
        this.ratioCap = Math.max(minRatio, ratio * (fps < 18 ? 0.7 : 0.85))
        this.renderer.setPixelRatio(this.ratioCap)
      }
      // Under sustained load retain contact shadows, but drop the dynamic
      // 1536px depth pass. Avoid toggling it on/off as the view changes.
      if (this.slowWindows >= 2 && d < 75) this.simplifyShadows = true
      this.fpsTimer = this.fpsFrames = 0
    }
  }
}
function makeRenderer() {
  try {
    return new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  } catch {
    return new LiteRenderer()
  }
}
