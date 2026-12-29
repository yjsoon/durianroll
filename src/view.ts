import { durian } from './durian'
import { LiteRenderer } from './lite'
import * as T from 'three'
import { Art, gem, white, cream, gold, red, mat, cube, ink, polygon } from './art'
import { Game, ring, type Item } from './game'
import { IslandMap } from './map'
import { mulberry, clamp, inPoly, segDist } from './geo'
import { model } from './props'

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
      'varying float h;void main(){gl_FragColor=vec4(mix(vec3(.88,.98,.98),vec3(.18,.73,1.),smoothstep(-.06,.43,h)),1.);}',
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
  shadow = new T.Mesh(
    new T.CircleGeometry(0.5, 40),
    new T.MeshBasicMaterial({ transparent: true, color: 0x302942, opacity: 0.32, depthWrite: false }),
  )
  fog = new T.Fog(0xc1eef6, 120, 740)
  blockFinish?: T.MeshLambertMaterial
  eyes = this.shell.getObjectByName('blink')!
  stickers: T.Object3D[] = []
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
  map!: IslandMap
  crest = 0
  markers = new Map<string, T.Group>()
  markerGroup = new T.Group()
  waves = new T.Group()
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
        foam.box(
          i % 2 ? 0x8de6ed : 0x55d8de,
          rand() * 74000 - 37000,
          -5.5,
          rand() * 55000 - 30000,
          rand() * 255 + 32,
          0.24,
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
    if (g.sea || d < 8 || d > 680) return 0
    let top = 0
    g.nearby(g.x, g.z, d * 0.6 + 100, (i) => {
      const [x, z, w, b, h] = g.sky[i]
      if (h > 1.8 * d || g.taken.has('b' + i)) return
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
    )
    this.shadow.rotation.x = -Math.PI / 2
    this.resize()
    window.addEventListener('resize', () => this.resize())
  }
  resize() {
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.7, Math.sqrt(2500000 / (innerWidth * innerHeight))),
    )
    this.renderer.setSize(innerWidth, innerHeight)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.fov = this.camera.aspect < 0.9 ? clamp(52 / this.camera.aspect, 69, 98) : 62
    this.camera.updateProjectionMatrix()
  }
  roll(dx: number, dz: number) {
    const l = Math.hypot(dx, dz)
    if (l > 0) this.shell.rotateOnWorldAxis(axis.set(dz, 0, -dx).normalize(), (l * 2) / this.d)
  }
  attach(t: Item) {
    const g = this.game
    if (t.k === -1) this.map.removeBuilding(t.idx!)
    if (t.k >= 0) this.map.propsDirty = true
    if (this.last > g.elapsed - 0.048 && t.k === -1) return
    this.last = g.elapsed
    this.pop = 0.062
    const s = t.s / g.visual
    let mesh: T.Object3D
    if (t.k >= 0) mesh = new T.Mesh(model(t.k), mat)
    else if (t.k === -3) {
      const r = this.map.data.land[t.idx!].map((v, i) => (v - (i % 2 ? t.z : t.x)) / t.s)
      mesh = new T.Mesh(polygon(r, 0.14), new T.MeshLambertMaterial({ color: 0x7dc850 }))
    } else if (t.k === -2 && t.id.startsWith('L')) {
      mesh = this.map.specials.get(t.id)!.clone()
      mesh.visible = true
      mesh.position.y = 0
      mesh.scale.setScalar(1 / t.s)
    } else if (t.k === -2) {
      const town = new T.Group()
      const replica = this.map.specials.get(t.id)!.clone()
      replica.position.y = 0
      replica.visible = true
      const center = g.special.find((s) => s.id === t.id)!
      replica.position.x -= center.x
      replica.position.z -= center.z
      town.add(replica)
      town.scale.setScalar(1 / t.s)
      mesh = town
    } else {
      const building = new T.Mesh(
        this.map.horizon.geometry,
        (this.blockFinish ??= new T.MeshLambertMaterial({
          map: (this.map.horizon.material as T.MeshLambertMaterial).map,
        })),
      )
      building.position.y = 0.38
      mesh = building
    }
    const obj = new T.Group()
    obj.add(mesh)
    obj.scale.setScalar(t.k === -3 ? 0.34 : Math.min(0.28, s))
    obj.userData.d = g.visual
    obj.userData.original = obj.scale.x
    if (t.k === -1) mesh.scale.set(0.68, 0.85, 0.64)
    axis
      .set(t.x - g.x, 0.24 * g.visual, t.z - g.z)
      .normalize()
      .applyQuaternion(this.shell.quaternion.clone().invert())
    obj.position.copy(axis).multiplyScalar(0.49)
    obj.userData.item = { k: t.k, name: t.name, id: t.id, s: t.s, r: t.r, idx: t.idx, yaw: t.yaw }
    obj.quaternion.setFromUnitVectors(temp.set(0, 1, 0), axis)
    obj.rotateY(t.yaw)
    this.shell.add(obj)
    this.stickers.push(obj)
    if (this.stickers.length > 52) {
      const old = this.stickers.shift()!
      old.removeFromParent()
    }
    if (this.particles.length < 64)
      for (let i = 0; i < 9; i++) {
        const m = new T.Mesh(this.geom, this.sparks[i % 4])
        m.position.set(g.x, g.visual * 0.71, g.z)
        const v = new T.Vector3(Math.sin(i * 2.4), Math.random() * 1.55, Math.cos(i * 2.4)).multiplyScalar(
          g.visual * 1.35,
        )
        this.scene.add(m)
        this.particles.push({ mesh: m, velocity: v, life: 0.46 })
      }
  }
  draw(dt: number, t: number) {
    const g = this.game,
      { x, z, yaw } = g
    this.map.update(t)
    const d = (this.d += (g.visual - this.d) * (1 - Math.exp(-7 * dt)))
    this.pop *= Math.exp(-8 * dt)
    this.eyes.scale.y = clamp(Math.abs(((t + 1.5) % 5.25) - 2.625) * 12, 0.115, 1)
    this.crest +=
      (this.floorHeight() + (this.map.relief?.at(x, z) || 0) - this.crest) * (1 - Math.exp(-dt * 9))
    if (g.sea) this.archipelago(t)
    this.shell.position.set(x, this.crest + 0.065 + d * 0.524 + g.winTime * 780, z)
    this.shell.scale.setScalar(d * (1 + this.pop + g.winTime * 0.86))
    if (g.won) this.shell.rotateY(dt * 2)
    this.shadow.position.set(x, this.crest + 0.123, z)
    this.shadow.scale.setScalar(d * 1.26)
    for (const o of this.stickers)
      o.scale.setScalar(Math.min(0.29, (o.userData.d / d) * o.userData.original))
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
    const radius =
      (g.sea ? Math.max(d * 4, 10500) : d * (4.08 - portrait * 0.88) * (1 - 0.18 * scale)) * this.zoom
    // Retain a clear view in narrow streets by pitching up over nearby roofs.
    let rise = 0
    if (!g.sea) {
      const range = Math.min(270, radius)
      for (const [i, b] of this.map.details) {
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
    this.fog.far = Math.max(740, Math.min(1750, d * 24), d * 12)
    if (g.sea) {
      this.fog.near = 22000
      this.fog.far = 48000
    }
    this.sky.scale.setScalar(cam.far)
    this.sky.position.copy(cam.position)
    this.sky.rotation.y = t * 0.002
    this.sky.visible = !g.sea
    this.scene.background = g.sea ? new T.Color(0x39bed2) : null
    const sun = this.sunlight,
      r = Math.max(27, d * 6)
    sun.position.set(x - r * 0.84, r * 1.76, z - r * 0.45)
    sun.target.position.set(x, 0, z)
    if (sun.castShadow !== d < 75) {
      sun.castShadow = d < 75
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
      const behind = (x - u) * s + (v - z) * c,
        lateral = Math.abs((x - u) * c + (z - v) * s)
      b.visible =
        !(Math.abs(x - u) < w * 0.55 && Math.abs(z - v) < l * 0.55 && inPoly(x, z, g.footprints.get(i)!)) &&
        !(
          behind > 0 &&
          behind < dist + Math.max(w, l) * 0.46 &&
          lateral < Math.min(w, l) * 0.48 &&
          h > this.shell.position.y + Math.min(1, behind / dist) * (y - this.shell.position.y)
        )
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
    this.renderer.render(this.scene, cam)
    this.fpsTimer += dt
    this.fpsFrames++
    if (this.fpsTimer > 2) {
      const fps = this.fpsFrames / this.fpsTimer
      if (fps < 34 && this.renderer.getPixelRatio() > 0.79)
        this.renderer.setPixelRatio(Math.max(0.75, this.renderer.getPixelRatio() * 0.8))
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
