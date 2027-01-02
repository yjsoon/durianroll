import { AfterDark } from './night/lights'
import { lionCopy } from './merlion'
import { scaleBridge } from './swarm/scale-bridge'
import { boat } from './swarm/wok-hei/food'
import { FlockArt } from './swarm/kampong-flock/art'
import { releaseBuffers, sizeCanvas } from './swarm/phone-mile'
import { drawnBy } from './swarm/night-memory'
import { trackJet } from './swarm/apron-life/crew'
import { pocketLandmark } from './landmarks'
import { LoadContact } from './load-contact'
import { feetOut } from './swarm/cargo-tumble/trophies'
import { Clearance } from './swarm/cargo-tumble/clearance'
import { Pile, sheetMaterial } from './cargo-draw'
import { pocketRow } from './pocket-row'
import { pocketBlock } from './pocket-block'
import { Skipping } from './flick-art'
import { Grounding } from './grounding'
import { MatchView } from './match-view'
import { Ride } from './roll-feel'
import { marinaRail, railStyle } from './promenade'
import { shelter } from './shelter'
import { Drinks } from './drinks'
import { KopiPull, Sparks } from './pickup-fx'
import { goldenKopi } from './combo'
import { erp } from './erp'
import { erpModel } from './erp-art'
import { portalDistance, pitchAt, level } from './road-level'
import { deckLimit, soffit } from './void-deck'
import { makeFlight, placeFlights, type Flight } from './flight'
import { roadModel } from './vehicles'
import { passengerCar, bodyVariant } from './fleet'
import { Boom, streetPitch } from './boom'
import { Sightline } from './sightline'
import { closeFocus } from './swarm/close-focus'
import { CornerSight } from './swarm/corner-sight'
import { tradeWinds } from './tropics'
import { drift } from './swarm/cloud-parade'
import { parkSticker } from './park-canopy'
import { oldRainTree } from './fig'
import { heritageRainTree } from './heritage'
import { parkKind } from './groves'
import { standIns, isSite, keepsake } from './districts'
import { malls } from './malls'
import { mallModel } from './mall-art'
import { cbdSticker } from './cbd'
import { gondolaModel } from './cable-sites'
import { isPort } from './harbour'
import { portModel } from './ships'
import { isAir } from './aviation'
import { airModel } from './jets'
import { isMrt, mrtModel } from './mrt'
import { glowHaul, RailGlow } from './swarm/rail-glow'
import { animateRiders, joinRide } from './riders'
import { isLiving } from './neighbours'
import { homeModel, initialSize, landing, positionCargo, trimCargo } from './cargo'
import { signGeometry, signMaterial, warmSignAtlas } from './signs'
import { Finale, souvenir } from './finale'
import { Coast } from './coast'
import { lotusPools } from './lotus-pools'
import { flyerPool } from './flyer-plan'
import { surfaceHeight } from './buoyancy'
import { Waterline } from './waterline'
import { Wake } from './wake'
import { WetWheels } from './swarm/wet-wheels'
import { WetFootprints } from './swarm/wet-footprints'
import { RiverSpray } from './swarm/river-spray'
import { VoidWindows } from './swarm/void-windows'
import { lightMarket, type MarketLights } from './swarm/market-lights'
import { JalanLamps } from './swarm/jalan-lamps'
import { RiverLanterns } from './swarm/river-lanterns'
import { LiteRiverLanterns } from './swarm/smooth-river'
import { stickyTower } from './skyline'
import { bridgeModel } from './crossings'
import { overhead } from './wayfinding'
import { Gleam } from './gleam'
import { RoarMarks } from './roar-marks'
import { SandsShot } from './sands'
import { floorAt, vehicles } from './actors'
import { durian, Expression } from './durian'
import { LiteRenderer } from './lite'
import * as T from 'three'
import { Art, gold, mat } from './art'
import { Game, type Item } from './game'
import { facade, type IslandMap } from './map'
import { mulberry, clamp, smooth, inPoly, polygonCuts } from './geo'
import { parkingSouvenir } from './playground'
import { signKeepsake } from './street-art'
import { model, bus } from './props'
import { deck, heading, hallLocal, hallFloor, outsideGate } from './market'
import { detail, firstDetail, lowest, quality, setQuality } from './quality'
import { saves } from './saves'

const temp = new T.Vector3()
export class View {
  renderer: T.WebGLRenderer | LiteRenderer
  private mouth = false
  readonly boom = new CornerSight(new Boom(), new Boom())
  private sightline = new Sightline()
  private flockArt?: FlockArt
  camera = new T.PerspectiveCamera(62, 1, 0.04, 1250)
  scene = new T.Scene()
  sky = tradeWinds()
  private lighting?: AfterDark
  setFruitLighting(night: boolean, indoors = 0) {
    // A soft fill on the rolling assembly keeps the attached objects legible.
    // No shared materials change and we keep the moon's directional shading.
    this.waterline.lantern.value = night ? 0.55 - 0.5 * indoors : 0
  }
  private timeOfDay(finale: number) {
    if (this.game.night) this.lighting ??= new AfterDark(this, this.fill, this.sightline)
    this.lighting?.update(this.game, finale)
  }
  private fill = new T.HemisphereLight(0xfffaff, 0xc4d8ff, 1.93)
  sunlight = new T.DirectionalLight(0xfff1d2, 2)
  shell = durian()
  readonly support = new LoadContact(this.shell)
  private clearance = new Clearance()
  gleam = new Gleam()
  private roarMarks?: RoarMarks
  match = new MatchView()
  readonly skip = new Skipping()
  readonly grounding = new Grounding()
  readonly shadow = this.grounding.shadow
  private strait = new T.Color(0x39bed2)
  fog = new T.Fog(0xb2e1fa, 120, 740)
  expression = new Expression(this.shell)
  stickers: T.Object3D[] = []
  readonly pile?: Pile
  private waterline = new Waterline()
  shot?: SandsShot
  victory?: Finale
  // Only the closest few pickups need an airborne transition.
  flights: Flight[] = []
  private lastHighlight = -10
  private lastPlane = -10
  private lastCarriage = -10
  private seaBlend = 0
  private chute = 0
  readonly drinks = new Drinks()
  kopi?: import('./swarm/kopi-lab/lab').KopiLab
  readonly sparks = new Sparks()
  readonly ride = new Ride()
  readonly coffee = new KopiPull()
  zoom = 1
  tilt = 0
  d = 0.6
  rise = 0
  pop = 0
  last = 0
  fpsTimer = 0
  fpsFrames = 0
  private quickest = Infinity
  private slowWindows = 0
  private smoothWindows = 0
  // Seconds this page's own code took out of the window's frames.
  busy = 0
  private presented = 0
  private built = new WeakMap<T.Material, number>() // A bit for each kind of shader below.
  private building: (T.WebGLProgram & { isReady(): boolean })[] = [] // Three's types leave out isReady.
  private unused: typeof this.building = []
  private ramp = this.rampShaders()
  private hidden?: ReturnType<IslandMap['exitTextures']>
  private chart = this.chartShaders()
  private ratioCap = 1.7
  private pendingRatio = 0
  map!: IslandMap
  crest = 0
  markers = new Map<string, T.Group>()
  markerGroup = new T.Group()
  waves = new T.Group()
  wake?: Wake
  private wetWheels?: WetWheels
  private wetFootprints?: WetFootprints
  private riverSpray?: RiverSpray
  private railGlow?: RailGlow
  private voidWindows?: VoidWindows
  private marketLights?: MarketLights
  private jalanLamps?: JalanLamps
  private riverLanterns?: RiverLanterns | LiteRiverLanterns
  ferryTour = false
  private coast = new Coast()
  archipelago(t: number) {
    const g = this.game
    if (!this.markers.size) {
      this.scene.add(this.markerGroup, this.waves, this.coast.root)
      for (const island of g.islands) {
        const marker = new T.Group(),
          a = new Art()
        a.add(new T.OctahedronGeometry(1), gold, 0, 300, 0, 210, 345, 210)
        const ring = new T.Mesh(
          new T.RingGeometry(310, 367, 32),
          new T.MeshBasicMaterial({ color: 0xfff2ab, side: T.DoubleSide }),
        )
        ring.rotation.x = -Math.PI / 2
        const cold = new Art()
        cold.add(new T.OctahedronGeometry(1), 0x477998, 0, 300, 0, 202, 325, 202)
        cold.box(0xd3e7ed, 0, 300, 0, 236, 120, 236)
        marker.add(a.mesh(false), ring, cold.mesh(false))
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
    this.coast.update(g, t)
    const target = g.targetIsland
    for (const island of g.islands) {
      const m = this.markers.get(island.id)!
      m.visible = !g.taken.has(island.id)
      if (!m.visible) continue
      const ready = g.eligible(island),
        next = island === target
      m.rotation.y = t * 2
      m.children[0].visible = ready
      m.children[1].visible = ready
      m.children[2].visible = !ready
      m.children[0].position.y = 120 + Math.sin(t * 3) * 98
      m.scale.setScalar((ready ? (next ? 1.32 : 0.72) : 0.5) * clamp(g.visual / 3700, 0.65, 2.37))
    }
  }
  floorHeight() {
    const g = this.game
    return g.roof + g.highwayY + (g.indoors ? hallFloor(hallLocal(g.x, g.z).u) : 0)
  }
  constructor(
    public game: Game,
    renderer = makeRenderer(),
  ) {
    this.settleFruit()
    game.cargoWalls = this.clearance
    this.waterline.use(this.shell)
    game.delivery.spray = (t) => this.drinks.burst(game, t, true)
    this.renderer = renderer
    this.ratioCap = quality.sharp
    drawnBy(renderer)
    if (renderer instanceof T.WebGLRenderer) {
      renderer.domElement.addEventListener('webglcontextlost', () => {
        releaseBuffers(renderer, this.scene, this.shell)
        // The shaders went with the context. Prepare them again.
        this.built = new WeakMap()
        this.building = []
        this.unused = []
        this.ramp = this.rampShaders()
        this.chart = this.chartShaders()
        this.hidden = undefined
      })
      this.pile = new Pile((sheet) => this.waterline.use(sheet))
      this.shell.add(this.pile.root)
    }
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
    this.scene.updateMatrixWorld = (force) => place(this.scene, force)
    this.scene.add(
      sun,
      sun.target,
      this.fill,
      this.sky,
      this.shell,
      this.shadow,
      this.gleam.mesh,
      this.skip.mesh,
      this.match.root,
      this.sparks.mesh,
      this.ride.burst,
      this.coffee.mesh,
      this.drinks.root,
    )
    if (game.ghost?.shell) this.scene.add(game.ghost.shell)
    this.resize()
    window.addEventListener('resize', this.onResize)
  }
  readonly onResize = () => this.resize()
  private baseFov = 62
  private boostFov = 0
  resize() {
    this.pendingRatio = 0
    const ratio = Math.min(devicePixelRatio, this.ratioCap, Math.sqrt(2500000 / (innerWidth * innerHeight)))
    if (this.renderer instanceof T.WebGLRenderer) sizeCanvas(this.renderer, innerWidth, innerHeight, ratio)
    else {
      this.renderer.setPixelRatio(ratio)
      this.renderer.setSize(innerWidth, innerHeight)
    }
    this.camera.aspect = innerWidth / innerHeight
    this.camera.fov = this.baseFov = this.camera.aspect < 0.9 ? clamp(52 / this.camera.aspect, 69, 98) : 62
    this.camera.updateProjectionMatrix()
  }
  homeYaw = heading
  centreCamera() {
    this.game.yaw = this.homeYaw
    this.tilt = 0
    this.zoom = 1
    this.boom.reset()
    this.rise = 0
  }
  // The initial pose presents the face to the player once, on arrival.
  // From here on the peel, cheek patch and leaf share one rolling frame.
  private settleFruit() {
    this.shell.rotation.set(-0.243, -this.game.yaw, 0.039, 'YXZ')
  }
  arrive() {
    this.wake?.clear(this.game)
    this.wetWheels?.clear()
    this.wetFootprints?.clear()
    this.homeYaw = this.game.yaw
    this.centreCamera()
    this.crest = this.floorHeight() + (this.map.relief?.at(this.game.x, this.game.z) || 0)
    this.settleFruit()
    this.ride.reset()
    this.support.reset()
    this.clearance.reset()
    this.skip.reset()
    this.chute = 0
    this.match.reset()
    this.sparks.clear()
    this.drinks.clear()
    this.coffee.mesh.visible = false
    this.flights.forEach((a) => {
      a.obj.position.copy(a.to)
      a.obj.quaternion.copy(a.orient)
      a.obj.userData.flying = false
    })
    this.flights.length = 0
    this.pop = 0
  }
  roll(dx: number, dz: number) {
    this.support.turn(dx, dz, this.d)
    this.kopi?.roll()
  }
  attach(t: Item, restoring = false) {
    const g = this.game,
      reclaim = !restoring && g.second.scored(g, t),
      hero =
        reclaim ||
        g.walk?.latest === t.id ||
        (isPort(t) && g.lastFind === g.elapsed && g.finds[0]?.id === t.id) ||
        t.k === goldenKopi ||
        isSite(t) ||
        isMrt(t) ||
        t.k === -16 ||
        isAir(t) ||
        t.k === -3
    if (t.k === -1) this.map.removeBuilding(t.idx!)
    if (this.map && t.k >= 0 && !t.motion) this.map.propsDirty = true
    if (!restoring) {
      if (t.indoor && g.d < 3.43) this.drinks.burst(g, t)
      this.wake?.scoop(g, t)
      if (!hero && ((t.k === -1 && this.last > g.elapsed - 0.078) || t.s < g.visual * 0.024)) return
      if (g.sea && t.k !== -3 && t.s < g.visual * 0.013 && t.k !== -8 && !hero && !isSite(t) && !isAir(t))
        return
      const previous = trimCargo(this.stickers, t, g.elapsed, reclaim)
      if (previous === -2) return
      if (previous >= 0) {
        const [old] = this.stickers.splice(previous, 1)
        this.pile?.drop(old)
        old.removeFromParent()
        if (old.userData.estate) (old.children[0].children[0] as T.Mesh).geometry.dispose()
        if (old.userData.item.k === 63 || old.userData.item.k === 76)
          (old.children[0] as T.Mesh).geometry.dispose()
      }
      this.last = g.elapsed
      this.pop = reclaim
        ? 0.106
        : hero
          ? 0.061
          : Math.max(this.pop, 0.025 + 0.071 * Math.min(0.28, t.s / g.visual))
    }
    let mesh: T.Object3D
    let estate = false
    const panel = railStyle(t)
    if (t.sign !== undefined) mesh = new T.Mesh(signGeometry(t.sign), signMaterial())
    else if (t.id === g.service.dish.id) mesh = new T.Mesh(boat(), mat)
    else if (panel) mesh = new T.Mesh(marinaRail(panel), mat)
    else if (t.k === 76) mesh = new T.Mesh(parkingSouvenir(t.stop ?? 'P'), mat)
    else if (t.k === 63) mesh = new T.Mesh(signKeepsake(t), mat)
    else if (t.k === erp) mesh = new T.Mesh(erpModel(this.game.gantries[t.idx!]), mat)
    else if (t.k === overhead) mesh = new T.Mesh(bridgeModel(t, true), mat)
    else if (t.k === 35) {
      // Older saved stickers retain the surveyed size, but no platform.
      const length = t.s === 6 || t.s === 12 || t.s === 9 ? t.s : 0
      mesh = new T.Mesh(shelter(t.platform?.[0] ?? length, true), mat)
    } else if (passengerCar(t.k)) mesh = new T.Mesh(roadModel(t.k, t.cabTrim ?? bodyVariant(t.k, t.id)), mat)
    else if (heritageRainTree(t)) mesh = new T.Mesh(oldRainTree(), mat)
    else if (
      parkKind(t) !== undefined ||
      (t.k === 18 && t.crown?.[1] === 0 && t.crown[0] > 0 && t.crown[0] <= 7.4)
    )
      mesh = parkSticker(t)
    else if (t.k >= 0)
      mesh = this.kopi?.glass(t) ?? new T.Mesh(t.route ? bus(t.route, t.dest!) : model(t.k), mat)
    else if (t.k === -16) {
      mesh = gondolaModel(t.idx!, true)
      mesh.scale.setScalar(1 / t.s)
    } else if (isPort(t)) mesh = portModel(t.idx!, g.port!.byId.get(t.id))
    else if (isAir(t)) mesh = airModel(t, true, g.air?.byId.get(t.id)?.livery)
    else if (isMrt(t)) mesh = mrtModel(t, 'sticker')
    else if (t.k === -3) mesh = souvenir(this, t)
    else if (t.k === -2 && t.id.startsWith('L')) {
      if (t.id === 'LMerlion') mesh = lionCopy(this.map.landmark(t.id))
      else
        mesh = pocketLandmark(t.name) ?? standIns.get(t.name)?.makeFar() ?? this.map.landmark(t.id).clone()
      this.sightline.restore(mesh)
      mesh.visible = true
      mesh.position.set(0, 0, 0)
      mesh.scale.setScalar(1 / t.s)
    } else if (t.k === -2) mesh = new T.Mesh(homeModel(t.id === 'market'), mat)
    else if (t.k === -1 && malls.has(t.idx!)) {
      mesh = mallModel(t.idx!, true)
      mesh.scale.setScalar(1 / t.s)
    } else if (t.k === -1 && isSite(t)) mesh = cbdSticker(t.idx!)
    else if (t.k === -1) {
      const block = g.sky[t.idx!]
      const house = g.rows?.byIndex.get(t.idx!)
      const flat = house
        ? pocketRow(block, house, t.s)
        : pocketBlock(block, t.idx!, g.housing?.byIndex.get(t.idx!), t.s)
      if (flat) {
        mesh = flat
        estate = true
      } else {
        mesh = stickyTower(block)
        const [, , , , h, w, b] = block
        mesh.scale.set(w / t.s, h / t.s, b / t.s)
        mesh.position.y = (0.485 * h) / t.s
      }
    } else return
    if (t.rail !== undefined) mesh.scale.set(t.rail / t.s, 2.6 / t.s, 2.6 / t.s)
    if (t.k === 8) feetOut(mesh)
    mesh.traverse((o) => {
      o.castShadow = false
      o.receiveShadow = false
    })
    const obj = new T.Group()
    obj.name = t.name
    obj.add(mesh)
    const duration = t.k === -3 ? 0.86 : hero ? 0.515 : 0.317
    obj.userData = {
      estate,
      item: keepsake(t),
      d: g.visual,
      at: g.elapsed,
      original: initialSize(t, g.visual),
      reclaimed: reclaim,
      flying: false,
    }
    obj.scale.setScalar(obj.userData.original)
    landing(obj, this.shell, this.stickers, t, g.yaw, g.vx, g.vz, this.d, duration)
    if (isLiving(t.k)) joinRide(obj, t.id, t.k)
    else this.pile?.add(obj)
    this.waterline.use(obj)
    this.shell.add(obj)
    this.stickers.push(obj)
    if (restoring) return
    if (t.id === 'LMarina Bay Sands' && g.showcase > 0) {
      this.shot = new SandsShot(this, obj)
      obj.userData.direction.copy(obj.userData.finalPos).normalize()
    } else if (
      t.id !== 'i0' &&
      (this.flights.length < (hero ? 13 : 8) ||
        t.k === -3 ||
        t.id === 'LMarina Bay Sands' ||
        t.k === -8 ||
        t.k === -9) &&
      (hero || t.s > g.visual * 0.04)
    ) {
      const from = new T.Vector3(
        t.x,
        t.k >= 0 ? floorAt(t) + (t.lift || 0) : (this.map.relief?.at(t.x, t.z) || 0) + (t.lift || 0),
        t.z,
      )
      const highlight =
        t.k === -9
          ? g.elapsed - this.lastPlane > 3.5 || (g.lastFind === g.elapsed && g.finds[0]?.id === t.id)
          : !g.sea &&
            !g.taken.has('LMarina Bay Sands') &&
            (t.k === -8
              ? g.elapsed - this.lastCarriage > 4
              : (isSite(t) ||
                  (isPort(t) && hero) ||
                  t.k === 19 ||
                  t.k === -6 ||
                  t.k === -7 ||
                  isLiving(t.k) ||
                  t.k === 48) &&
                g.elapsed - this.lastHighlight > 1.72)
      if (highlight && t.k === -9) this.lastPlane = g.elapsed
      if (highlight) this.lastHighlight = g.elapsed
      if (highlight && t.k === -8) this.lastCarriage = g.elapsed
      const flight = makeFlight(obj, t, from, g.visual, duration, reclaim || highlight || t.k === goldenKopi)
      this.flights.push(flight)
      obj.userData.finalPos = flight.to
      obj.userData.finalRot = flight.orient
      obj.userData.released = true
      obj.userData.flying = true
    }
    this.sparks.burst(g, this.crest, hero)
  }
  private ridge?: import('./cable-scene').CableScene
  async startCable() {
    const g = this.game,
      ride = g.cableRide!
    this.d = g.d = ride.start.d
    g.countdown = g.quick = false
    ride.place(g)
    this.arrive()
    const ridge = (this.ridge = await this.map.initCable())
    const sun = this.sunlight
    ridge.setVisible(this.scene, [this.shell, sun, sun.target, this.fill, this.sparks.mesh, this.sky])
    sun.castShadow = false
    this.renderer.shadowMap.enabled = false
    this.fog.near = 475
    this.fog.far = 2210
    this.camera.far = 8100
    this.camera.near = 0.16
  }
  private drawRidge(dt: number, t: number, frameTime: number) {
    const g = this.game,
      ride = g.cableRide!,
      cam = this.camera
    const d = (this.d += (g.d - this.d) * (1 - Math.exp(-10 * dt)))
    this.pop *= Math.exp(-9 * dt)
    const aim = g.steady ? 0 : clamp((ride.velocity - 13) * 0.219, 0, 7)
    this.boostFov += (aim - this.boostFov) * (1 - Math.exp(-4 * dt))
    cam.fov = this.baseFov + this.boostFov
    cam.updateProjectionMatrix()
    this.ridge!.update(g, t, cam, dt, this.tilt)
    this.crest = g.roof
    this.shell.position.set(g.x, g.roof + d * 0.478, g.z)
    this.shell.scale.setScalar(d * (1 + this.pop + ride.impact * 0.035))
    this.expression.update(g, t, dt)
    placeFlights(this.flights, this.shell, cam, dt, t, false)
    animateRiders(this.stickers, t, g)
    positionCargo(this.stickers, d, false, g)
    this.pile?.update()
    this.sparks.update(dt, d)
    this.sky.scale.setScalar(cam.far)
    this.sky.position.copy(cam.position)
    drift(this.sky, t, g.steady)
    this.sunlight.position.set(g.x - 110, g.roof + 180, g.z - 56)
    this.sunlight.target.position.set(g.x, g.roof, g.z)
    this.timeOfDay(0)
    if (this.pendingRatio) {
      this.renderer.setPixelRatio(this.pendingRatio)
      this.pendingRatio = 0
    }
    this.renderer.render(this.scene, cam)
    this.observeFrame(frameTime)
  }
  // Only a presented frame has a wall-clock duration. Replay speed, a
  // paused tab and off-screen captures must not change the quality budget.
  draw(dt: number, t: number, frameTime = 0) {
    const g = this.game,
      { x, z, yaw } = g
    if (this.ridge) return this.drawRidge(dt, t, frameTime)
    this.map.update(t)
    if (this.renderer instanceof T.WebGLRenderer) {
      this.map.relief?.warm(this.renderer, this.camera, g.visual)
      // Upload what the market hides one sheet a frame, not as it all appears.
      const sheet = g.indoors && (this.hidden ??= this.map.exitTextures()).next().value
      if (sheet) this.renderer.initTexture(sheet)
    }
    this.match.update(g, dt, t)
    g.tricks?.art.update(g)
    const d = (this.d += (g.visual - this.d) * (1 - Math.exp(-7 * dt)))
    this.pop *= Math.exp(-8 * dt)
    if (g.won && !this.victory) this.victory = new Finale(this)
    const terrain = this.map.relief?.at(x, z) || 0
    const ground = this.floorHeight() + terrain
    if (g.carriage || g.indoors || g.slide.supported || !dt || ground > this.crest) this.crest = ground
    else this.crest += (ground - this.crest) * (1 - Math.exp(-dt * 9))
    if (g.sea) this.archipelago(t)
    if (!this.wake) {
      this.wake = new Wake(this.map.data, [...lotusPools, flyerPool], g.buoyancy)
      this.scene.add(this.wake.root)
    }
    const wet = this.wake.update(g, terrain, d)
    this.waterline.update(x, terrain + surfaceHeight(d), z, d, wet ? this.wake.immersion : 0, g.streetTime)
    const sand = !wet && !g.carriage && !g.indoors && this.map.beaches?.onSand(x, z)
    const offset = this.grounding.update(g, d, terrain, wet, sand)
    this.shell.position.set(
      x,
      this.crest + offset + (wet ? surfaceHeight(d) : 0) + d * (0.511 - this.wake.immersion),
      z,
    )
    this.ride.shape(g, this.shell, d, this.pop, this.camera)
    this.skip.update(g, d, ground + offset, t, wet)
    this.sparks.update(dt, d)
    this.coffee.update(g, d, ground)
    if (g.indoors || this.drinks.root.visible) this.drinks.update(g)
    const cam = this.camera
    const scale = clamp(Math.log2(d / 0.6) / 8, 0, 1)
    const portrait = clamp((0.8 - cam.aspect) * 3, 0, 1)
    let pitch =
      0.079 + 0.235 * scale + 0.32 * clamp(Math.log2(d / 162) * 0.41, 0, 1) + this.tilt - portrait * 0.035
    pitch += this.match.pitch
    const clearance = g.slide.camera(g)
    if (this.chute || clearance) {
      this.chute +=
        (clearance - this.chute) * (dt ? 1 - Math.exp(-dt * (clearance > this.chute ? 19 : 7)) : 1)
      if (this.chute < 0.001) this.chute = 0
      pitch += this.chute * 0.72
    }
    const indoor = g.indoors
    const { u, v: hallV } = hallLocal(x, z)
    if (indoor)
      pitch = 0.096 + 0.09 * clamp((d - 0.7) / 1.23, 0, 1) + 0.205 * clamp((u - 30) / 6, 0, 1) + this.tilt
    const exit = indoor ? 0 : outsideGate(x, z, yaw, d)
    if (exit) pitch = T.MathUtils.lerp(pitch, 0.389 + this.tilt, exit)
    this.seaBlend = g.sea ? (!dt ? 1 : this.seaBlend + (1 - this.seaBlend) * (1 - Math.exp(-dt * 1.82))) : 0
    const desired =
      T.MathUtils.lerp(
        d *
          (3.81 - portrait * 0.68 + (indoor ? 1.34 * portrait * clamp(1.8 - d, 0, 1) : 0)) *
          (1 - 0.18 * scale),
        Math.max(d * 2.855, 5340),
        this.seaBlend,
      ) * this.zoom
    const route = g.carriage,
      depth = route ? portalDistance(route.road, route.at) : -Infinity
    let inTube = depth > 26
    if (route)
      pitch -= pitchAt(route.road, route.at, route.lateral) * Math.cos(route.road.point(route.at).yaw - yaw)
    const { radius, lift: autoRise } = route
      ? { radius: desired, lift: 0 }
      : this.boom.measure(g, d, desired, pitch, this.crest, dt, portrait, this.map.details)
    const look = route ? yaw : yaw + this.boom.shoulder
    const s = Math.sin(look),
      c = Math.cos(look)
    // Tiny gaps between the piers would otherwise send the lens up
    // and down with every bay, obscuring what is on the pavement.
    const arcade = g.underLink ?? (!g.moving ? g.arcadeAt(g.x, g.z, g.d) : undefined)
    const rise = this.boom.rise(autoRise, !!arcade?.source.startsWith('five/'))
    this.rise =
      dt && !this.boom.eased
        ? this.rise + (rise - this.rise) * (1 - Math.exp(-dt * (rise > this.rise ? 10 : 4.5)))
        : rise
    pitch = T.MathUtils.lerp(
      clamp(pitch + this.rise, indoor ? 0.03 : streetPitch, 1.285),
      clamp(0.99 + this.tilt, 0.49, 1.32),
      this.seaBlend,
    )
    const aimOffset = T.MathUtils.lerp(0.177 + this.match.extra + portrait * 0.084, 0.065, this.seaBlend)
    // The sides of the travelator and the nearest shutters can open,
    // but the dining room behind them is fixed. Lift a sideways zoomed
    // out camera over its stalls. Never lift through the active ceiling.
    if (indoor) {
      const lateral = Math.sin(heading - yaw)
      const room = (lateral > 0 && u < 30 ? 11.55 : 8.95) - Math.sign(lateral) * hallV
      const desiredSlope = ((deck + 3.92 + 0.18 * d - this.crest - d * 0.559) * Math.abs(lateral)) / room
      const reach = radius * Math.abs(lateral)
      const over = Math.atan(desiredSlope) - aimOffset
      pitch += Math.max(0, over - pitch) * smooth(room - Math.min(3.5, room * 0.55), room, reach)
    }
    const a = pitch + aimOffset
    let y = this.crest + 0.065 + d * 0.559 + radius * Math.sin(a),
      dist = radius * Math.cos(a)
    // Keep the lens below a low ceiling. Preserve framing, especially
    // when the durian reaches its largest diameter under a void deck.
    if (!route && !indoor) {
      const low =
        g.d <= deckLimit && this.crest < soffit && (g.underBlock ?? g.deckAt(x - s * dist, z + c * dist, g.d))
      const limit = this.boom.ceiling(
        Math.min(low ? soffit : Infinity, this.boom.clearance, arcade?.clearance ?? Infinity),
      )
      if (y > limit - 0.36 && this.crest < limit) {
        dist = Math.max(dist, radius * 0.88)
        y = limit - 0.36
        pitch = Math.atan2(y - this.crest - 0.065 - d * 0.559, dist) - aimOffset
      }
    }
    if (route && depth > -dist - 2) {
      // The tunnel has a physical roof. Push the lens in if it would
      // leave the bore while the user is looking across the traffic.
      const forward = route.road.point(route.at).yaw
      const sideways = Math.sin(forward - yaw)
      const room = route.road.width(route.at) + 0.4 - Math.sign(sideways) * route.lateral
      const cap = room / Math.max(0.001, Math.abs(sideways))
      if (cap < dist) {
        // Lift the eye as it meets a wall. Even with the player right
        // against the kerb, the eye stays inside on both renderers.
        const next = Math.max(0.22, cap)
        y =
          this.crest +
          0.065 +
          d * 0.559 +
          Math.max(Math.tan(pitch + aimOffset) * next, Math.sqrt(Math.max(0, (d * 2.73) ** 2 - next ** 2)))
        dist = next
      }
      const back = route.at - dist * Math.cos(forward - yaw)
      y = Math.min(y, level(route.road, back) + 5.38)
      pitch = Math.atan2(y - this.crest - 0.065 - d * 0.559, dist) - aimOffset
    }
    if (!indoor && g.express && d < 6.3 && !g.tunnel) {
      // Pass under a raised carriageway without the camera going up
      // through the concrete, including when the player is on a side road.
      let cap = y
      for (const f of [1, 0.65, 0.3]) {
        const eye = x - s * dist * f,
          south = z + c * dist * f
        g.express.around(
          eye,
          south,
          17,
          ({ road }, at, _, gap) => {
            if (road === route?.road || gap > road.width(at) + 2.6) return
            const roof = level(road, at) - 1.88
            if (roof < this.crest + d * 0.5 + 0.75) return
            const floor = this.crest + d * 0.5
            cap = Math.min(cap, floor + (roof - floor) / f)
          },
          true,
        )
      }
      if (cap < y) {
        y = cap
        pitch = Math.atan2(y - this.crest - 0.065 - d * 0.559, dist) - aimOffset
      }
    }
    cam.position.set(x - s * dist, y, z + c * dist)
    cam.lookAt(
      cam.position.x + s * Math.cos(pitch),
      y - Math.sin(pitch),
      cam.position.z - c * Math.cos(pitch),
    )
    // Keep the play space stable on a bump. Widen the lens only as
    // movement actually builds up, easing back when boost is released.
    if (route && depth >= -35 && depth <= 55) {
      // Once both the eye and the forward view are inside, there is
      // no exterior to draw. Looking back must still show the city.
      const course = route.road.point(route.at).yaw
      const heading = Math.cos(yaw - course)
      const change = portalDistance(route.road, route.at + 1) - depth
      const towards = change * heading
      const lens = depth - towards * dist
      inTube =
        lens > 0 &&
        (towards > 0.54 ||
          depth > 36 ||
          level(route.road, route.at - heading * dist) < 0.01 ||
          g.highwayY < 0.01)
    }
    const targetFov =
      g.steady || g.sea
        ? 0
        : g.traction.momentum * (g.indoors ? 2.2 : 3.85) +
          (g.boosting ? Math.min(4, (Math.hypot(g.vx, g.vz) / Math.max(1, d ** 0.77)) * 1.34) : 0)
    const kick = g.flick.running ? g.flick.strength * 5.5 : -2.15 * g.flick.fill
    this.boostFov = g.steady
      ? 0
      : this.boostFov + (targetFov + kick - this.boostFov) * (1 - Math.exp(-(g.flick.running ? 13 : 6) * dt))
    cam.fov = this.baseFov + this.boostFov
    cam.near = Math.max(0.035, d * 0.039)
    // Distant jets project into the skyline several kilometres before
    // they fly overhead. Buildings retain their normal fog distance.
    cam.far = Math.max(g.indoors ? 2300 : 11100, d * 23)
    this.fog.near = Math.max(155, Math.min(1030, d * 12), d * 5)
    this.fog.far = Math.max(1080, Math.min(2250, d * 23 + 810), d * 13.5)
    if (route) {
      // The bay opens up above the tree line on Benjamin Sheares Bridge.
      const horizon = smooth(0.2, 9, g.highwayY)
      this.fog.near += horizon * 220
      this.fog.far += horizon * 1070
    }
    if (route && depth > 0) {
      const factor = smooth(0, 61, depth)
      this.fog.near = T.MathUtils.lerp(this.fog.near, 62, factor)
      this.fog.far = T.MathUtils.lerp(this.fog.far, 285, factor)
    }
    if (g.sea) {
      const bridge = scaleBridge(g)
      this.fog.near = bridge.mist(this.fog.near, Math.max(22000, radius * 1.38))
      this.fog.far = bridge.mist(this.fog.far, Math.max(48000, radius * 2.65))
      // Let the strait fade all the way out before the far plane clips it.
      cam.far = Math.max(cam.far, this.fog.far)
    }
    cam.updateProjectionMatrix()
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
    this.expression.update(g, t, dt)
    placeFlights(this.flights, this.shell, cam, dt, t, g.won)
    animateRiders(this.stickers, t, g)
    positionCargo(this.stickers, d, g.won, g)
    this.kopi?.update(dt)
    const free = wet || g.sea || g.won || g.showcase > 0
    this.support.place(this.grounding, this.stickers, d, dt, free)
    if (free) this.clearance.reset()
    else this.clearance.fit(this, terrain, dt)
    if (wet && !g.portRun && !this.ferryTour)
      this.wetWheels ??= new WetWheels(this.scene, this.renderer instanceof LiteRenderer)
    this.wetWheels?.update(g, this.shell, this.stickers, d, terrain + surfaceHeight(d), this.grounding.floor)
    if (wet && d <= 14 && !g.portRun && !this.ferryTour) this.wetFootprints ??= new WetFootprints(this)
    this.wetFootprints?.update(wet)
    if (wet && !g.steady && !g.portRun && !this.ferryTour)
      this.riverSpray ??= new RiverSpray(this.scene, this.renderer instanceof LiteRenderer)
    this.riverSpray?.update(g, d, terrain + surfaceHeight(d))
    g.ghost?.sample(g, this.shell.position.y, this.shell.quaternion)
    this.pile?.update()
    const cut = !(this.renderer instanceof LiteRenderer)
    this.map.highway?.prepareLens(g)
    const watching = g.air?.apron.watching
    if (watching) trackJet(cam, watching)
    this.sightline.update(cam, this.shell.position, watching || g.sea || g.showcase > 0 ? 0 : d)
    const { street } = this.map
    if (street.visible && street.bunting) {
      street.bunting.lift(50 - hallV, u - 55, this.shell.position.y, d)
      this.sightline.use(street.bunting.mesh)
    }
    this.map.merlion?.fountain?.cover(this.sightline)
    this.sightline.use(this.map.roofline.mesh)
    for (const frame of this.map.openFrames) this.sightline.use(frame)
    // Dining tables and the hanging name board, while in the food centre.
    closeFocus(this.sightline, this.map, g.indoors)
    for (const { mesh } of this.map.shopLife.built.values()) this.sightline.use(mesh)
    if (cut) {
      this.map.shopfronts?.cover(this.sightline)
      this.map.overpasses.cover(this.sightline)
      this.map.gantries.cover(this.sightline)
      this.sightline.use(this.map.horizon)
      for (const mesh of this.map.central.root.children) this.sightline.use(mesh)
    }
    this.sky.scale.setScalar(cam.far)
    this.sky.position.copy(cam.position)
    drift(this.sky, t, g.steady)
    const overhead = !g.won && scaleBridge(g).offshore(g) && this.map.strait.coversSky(cam)
    this.sky.visible = !overhead
    this.scene.background = overhead ? this.strait : null
    if (!overhead) this.map.strait.extend(cam, this.fog.far)
    const sun = this.sunlight,
      r = Math.max(27, d * 6)
    const finale = g.won ? smooth(0.24, 2.2, g.winTime) : 0
    sun.position.set(x - r * 0.84, r * (1.76 - 0.69 * finale), z + r * (2.23 * finale - 0.45))
    this.fill.intensity = 1.93 + 0.34 * finale
    sun.target.position.set(x, 0, z)
    const shadows = d < 75 && quality.shadows && !inTube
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
      const [u, v, w, l, height] = g.sky[i]
      const mall = malls.get(i)
      const h = mall?.podium ?? height
      const footprint = mall?.points ?? g.footprints.get(i)
      b.visible = true
      // A link roof extends beyond the footprint checked by the software renderer.
      if (!cut && b.userData.coveredLink) this.sightline.use(b)
      const open = b.userData.passage
      if (open) {
        const below = g.d + g.roof <= open.limit + 1e-7 && y < open.clearance
        b.userData.revealPiers(
          x,
          z,
          cam.position.x,
          cam.position.z,
          below && Math.abs(x - u) < w * 0.5 + dist + d && Math.abs(z - v) < l * 0.5 + dist + d ? d : 0,
        )
        if (below) {
          if (cut) this.sightline.use(b)
          continue
        }
      }
      if (b.userData.revealDeck) {
        const near =
          g.d <= deckLimit &&
          y < soffit &&
          !indoor &&
          Math.abs(x - u) < w * 0.5 + dist + d &&
          Math.abs(z - v) < l * 0.5 + dist + d
        b.userData.revealDeck(x, z, cam.position.x, cam.position.z, near ? d : 0)
        if (g.d <= deckLimit && y < soffit) {
          if (cut) this.sightline.use(b)
          continue
        }
      }
      if (cut) {
        this.sightline.use(b)
        if (
          (footprint && y < h && inPoly(cam.position.x, cam.position.z, footprint)) ||
          mall?.sections.some((t) => y < t.height && inPoly(cam.position.x, cam.position.z, t.points))
        )
          b.visible = false
        continue
      }
      if (!footprint || Math.abs(x - u) > w * 0.5 + dist + d || Math.abs(z - v) > l * 0.5 + dist + d) continue
      if (inPoly(x, z, footprint)) {
        b.visible = false
        continue
      }
      // Two rays around the centre ray catch oblique facades without
      // hiding an entire block when the camera looks parallel to it.
      const hits: number[] = []
      for (const offset of [0, d * 0.23, -d * 0.23, d * 0.46, -d * 0.46]) {
        hits.length = 0
        polygonCuts([x + c * offset, z + s * offset], [cam.position.x, cam.position.z], footprint, hits)
        if (
          hits.some(
            (t) => this.shell.position.y + (y - this.shell.position.y) * t - 0.46 * d * (1 - t) < h + 1,
          )
        ) {
          b.visible = false
          break
        }
      }
    }
    for (const it of g.special) {
      const m = this.map.specials.get(it.id)!
      if (!m.visible) continue
      if (it.id === 'market' && exit > 0 && it.points) {
        // The player has cleared the threshold, but the lens is still
        // over the travelator. Keep the plinth and the street visible.
        const hits: number[] = []
        polygonCuts([x, z], [cam.position.x, cam.position.z], it.points, hits)
        if (hits.length || inPoly(cam.position.x, cam.position.z, it.points)) {
          m.visible = false
          this.map.hall.showRamp()
          continue
        }
      }
      // The live wheel can arrive after the miniature was visited.
      // Both renderers can cut a sightline in the arcade, keeping the
      // wall beyond the fruit and the cabins above the garden visible.
      if (it.id === 'LSingapore Flyer' && this.map.flyer?.assembly.visible) {
        this.sightline.use(this.map.flyer.assembly)
        continue
      }
      if (cut && m.children.length) {
        this.sightline.use(m)
        if (it.points && y < (it.height ?? 11) && inPoly(cam.position.x, cam.position.z, it.points))
          m.visible = false
        continue
      }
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
    // Every block has its final visibility for this frame by now.
    if ((g as Game & { night?: boolean }).night)
      (this.voidWindows ??= new VoidWindows(this.scene)).update(
        g,
        this.map,
        cut ? this.sightline : undefined,
        cam.position,
      )
    else if (this.voidWindows) {
      this.voidWindows.dispose()
      this.voidWindows = undefined
    }
    if ((g as Game & { night?: boolean }).night && this.map.highway)
      (this.jalanLamps ??= new JalanLamps(this.map.highway.root)).update(g, cam, cut ? this.sightline : undefined)
    else if (this.jalanLamps) {
      this.jalanLamps.dispose()
      this.jalanLamps = undefined
    }
    this.gleam.update(g, cam, t)
    if (g.roar) (this.roarMarks ??= new RoarMarks()).update(this.scene, g)
    this.map.harbour?.update(
      cam,
      this.fog.far,
      this.map.seaPlane.position.y,
      (x, z) => this.map.relief?.at(x, z) ?? 0,
      cut ? this.sightline : undefined,
    )
    // The GPU can choose the visible face per axis in the vertex shader.
    this.map.aerial?.select(cut)
    this.map.horizon.geometry.setDrawRange(0, cut ? 18 : 30)
    if (cut) this.map.horizonCells.select(this.map.horizon, cam, this.fog.far)
    this.map.roofline.select(cam, shadows, cut)
    this.map.districtRoads.select(cam)
    this.map.cover(cam.position, this.shell.position, d, cut)
    this.marketLights = lightMarket(this.marketLights, g, this.map.hall)
    // Shopfronts have now settled which awnings are folded away.
    if (g.night) {
      const lanterns = (this.riverLanterns ??= cut ? new RiverLanterns(this.scene) : new LiteRiverLanterns(this.scene))
      if (lanterns instanceof LiteRiverLanterns) lanterns.update(g, this.map, cam)
      else lanterns.update(g, this.map, this.sightline)
    } else if (this.riverLanterns) {
      this.riverLanterns.dispose()
      this.riverLanterns = undefined
    }
    if (this.map.terrain.visible && !g.sea && !inTube) this.map.groundPaint.select(cam, this.fog.far)
    this.map.rows.select(cam, shadows)
    this.map.actors.sightline = this.sightline
    this.map.actors.update(g, cam.position, this.crest, cam)
    this.map.airport.lamps.update(g, cam, this.fog)
    if (g.kampong.active.length) this.flockArt ??= new FlockArt()
    this.flockArt?.draw(g.kampong, this.scene, (x, z) => this.map.relief?.at(x, z) ?? 0)
    this.timeOfDay(finale)
    // Setting the drawing buffer size clears its contents. Commit any change
    // immediately before the next render so a slow tablet never shows a blank frame.
    if (this.pendingRatio) {
      this.renderer.setPixelRatio(this.pendingRatio)
      this.pendingRatio = 0
    }
    // Surface meshes are intentionally absent underground. Restore
    // visibility immediately after rendering, including after a jump.
    const opening = this.map.highway?.hasOpening ?? false
    if (opening !== this.mouth) {
      this.mouth = opening
      this.shell.traverse((o) => {
        if (o instanceof T.Group) o.renderOrder = opening ? 3 : 0
      })
      this.map.actors.root.renderOrder = opening ? 3 : 0
      this.scene.userData.opening = opening
    }
    if (g.night) {
      if (!this.railGlow) {
        this.railGlow = new RailGlow(128, 3)
        this.waterline.use(this.railGlow.mesh)
        this.shell.add(this.railGlow.mesh)
      }
      glowHaul(this.railGlow, this.stickers)
    }
    if (inTube && this.map.highway) {
      const surface: T.Object3D[] = []
      const keep = new Set<T.Object3D>([
        this.shell,
        this.sunlight,
        this.fill,
        this.sunlight.target,
        this.shadow,
        this.map.highway.root,
        this.map.actors.root,
        this.gleam.mesh,
        this.skip.mesh,
        this.sky,
        this.sparks.mesh,
        this.ride.burst,
      ])
      for (const m of this.scene.children)
        if (m.visible && !keep.has(m)) {
          surface.push(m)
          m.visible = false
        }
      try {
        this.renderer.render(this.scene, cam)
      } finally {
        for (const m of surface) m.visible = true
      }
    } else this.renderer.render(this.scene, cam)
    if (this.renderer instanceof T.WebGLRenderer) {
      if (shadows && d > 58) this.warmShaders(this.renderer, 'skyline')
      // Each build holds up a software renderer, so only start after a quick frame.
      else if (frameTime > 0 && frameTime < 1 / 24) {
        if (g.indoors) this.warmShaders(this.renderer, 'ramp')
        else if (!g.sea && d > 1100) this.warmShaders(this.renderer, 'chart')
      }
    }
    // Trips and postcards borrow the shell between frames.
    if (this.railGlow) this.railGlow.mesh.visible = false
    this.observeFrame(frameTime)
  }
  // The ramp introduces whole batches that aren't in the scene yet. Only
  // their shader features matter here. No vertices or textures are uploaded.
  private *rampShaders() {
    const front = new T.Mesh(undefined, facade(0))
    const map = front.material.map
    const depth = { depthPacking: T.RGBADepthPacking, side: T.DoubleSide } as const
    yield new T.Mesh(undefined, new T.MeshDepthMaterial({ ...depth, map }))
    this.sightline.use(front)
    yield front
    // Street names use the unlit, alpha-tested variant of a textured face.
    yield new T.Mesh(undefined, new T.MeshBasicMaterial({ map, alphaTest: 1 }))
    const car: T.InstancedMesh = new T.InstancedMesh(undefined, vehicles, 1)
    car.setColorAt(0, new T.Color())
    this.sightline.use(car)
    yield car
    car.material = new T.MeshDepthMaterial(depth)
    yield car
    while (warmSignAtlas()) yield
    yield new T.InstancedMesh(undefined, this.map.signInk, 1)
    yield new T.Mesh(undefined, new T.MeshDepthMaterial({ ...depth, map, side: T.BackSide }))
    const sign = new T.Mesh(undefined, signMaterial())
    this.waterline.use(sign)
    yield sign
  }
  private *chartShaders() {
    yield* this.map.chartShaders()
    if (this.game.trial) return // Even Skyline sprint ends before the first island.
    // The first island uses the shared shore sheet. Singapore also draws
    // its mapped top and plain underside separately when it rolls up.
    const materials = [sheetMaterial(null, true), new T.MeshBasicMaterial({ side: T.DoubleSide })]
    const map = this.map.relief?.overview
    if (map) materials.push(new T.MeshBasicMaterial({ side: T.DoubleSide, map }))
    for (const material of materials) {
      const mesh = new T.Mesh(undefined, material)
      this.waterline.use(mesh)
      yield mesh
    }
  }
  // The street appears in one frame on leaving the market, and needs its
  // shaders then. Shadows stop in one frame at 75 m, and every lit material
  // then needs another. Build those beforehand, one at a time: a newly visible
  // object's own shader has to wait for every build already started.
  private warmShaders(renderer: T.WebGLRenderer, phase: 'ramp' | 'skyline' | 'chart') {
    const programs = renderer.info.programs! as typeof this.building
    if (this.building.some((p) => programs.includes(p) && !p.isReady())) return
    // At 1.6 km the roofs, shadows, roads and coastline all arrive together.
    // Their unlit programs already have the right lighting and shadow state.
    if (phase === 'chart') {
      const mesh = this.chart.next().value
      if (!mesh) return
      const count = programs.length
      renderer.compile(mesh, this.camera, this.scene)
      this.building = programs.slice(count)
      return
    }
    const street = phase === 'ramp',
      before = renderer.shadowMap.enabled,
      shadows = street && before
    // A shader's first use waits for the graphics card to finish everything sent
    // before it. Do that on the ramp, one per frame, not as the street uploads.
    if (!street) this.unused = []
    const unused = !this.map.inAisle && this.unused.shift()
    if (unused) {
      if (programs.includes(unused)) unused.getUniforms()
      return
    }
    const kind = (o: T.Mesh) =>
      1 << ((o instanceof T.InstancedMesh ? (o.instanceColor ? 2 : 1) : 0) + (shadows ? 3 : 0))
    const missing = (o: T.Mesh) =>
      // Unlit materials keep the shader they have when shadows stop.
      [o.material].flat().some((m) => (street || 'emissive' in m) && !((this.built.get(m) ?? 0) & kind(o)))
    const pending: T.Mesh[] = []
    const find = (o: T.Object3D) => {
      if (o instanceof T.Mesh && missing(o)) pending.push(o)
    }
    if (street) {
      // Hidden meshes too, apart from landmarks and terrain: most are still
      // being made or downloaded, and the street needs none of their own shaders.
      const later = new Set<T.Object3D | undefined>([...this.map.specials.values(), this.map.relief?.mesh])
      const visit = (o: T.Object3D) => {
        if (later.has(o)) return
        find(o)
        for (const child of o.children) visit(child)
      }
      visit(this.scene)
      if (!pending.length && this.map.inAisle) {
        const mesh = this.ramp.next().value
        if (mesh && (shadows || !(mesh.material instanceof T.MeshDepthMaterial))) pending.push(mesh)
      }
    } else this.scene.traverseVisible(find)
    if (!pending.length) return
    const count = programs.length
    const batch = new T.Object3D()
    batch.traverse = (prepare) => {
      for (const mesh of pending) {
        if (programs.length > count) break
        if (!missing(mesh)) continue
        prepare(mesh)
        for (const m of [mesh.material].flat()) this.built.set(m, (this.built.get(m) ?? 0) | kind(mesh))
      }
    }
    // Three compiles shadow casters in linear colour, without scene fog.
    const depth = pending[0].material instanceof T.MeshDepthMaterial
    const target = renderer.getRenderTarget()
    const fog = this.scene.fog
    this.sunlight.castShadow = renderer.shadowMap.enabled = shadows
    try {
      if (depth) {
        this.scene.fog = null
        renderer.setRenderTarget(this.sunlight.shadow.map)
      }
      renderer.compile(batch, this.camera, this.scene)
      this.building = programs.slice(count)
      if (street) this.unused.push(...this.building)
    } finally {
      this.sunlight.castShadow = renderer.shadowMap.enabled = before
      if (depth) {
        this.scene.fog = fog
        renderer.setRenderTarget(target)
      }
    }
  }
  private observeFrame(frameTime: number) {
    // A single long stall shouldn't determine quality, but consecutive slow
    // presentations on a software renderer should still lower resolution.
    if (!(frameTime > 0) || frameTime > 1.5) return
    this.fpsTimer += Math.min(0.28, frameTime)
    this.fpsFrames++
    this.presented += frameTime
    this.quickest = Math.min(this.quickest, frameTime)
    // The street compiles its shaders as it appears. Judge sooner in the aisle,
    // so a slow device drops the shadows before then instead of compiling twice.
    // Loading stalls between quick frames still get the full two seconds.
    const steady = this.quickest > 1 / 24
    const window = steady && this.map.inAisle && this.slowWindows < 2 ? 1 : 2
    if (this.fpsTimer > window) {
      const fps = this.fpsFrames / this.fpsTimer
      const slow = fps < 29
      this.slowWindows = slow ? this.slowWindows + 1 : 0
      const ratio = this.renderer.getPixelRatio()
      // Fewer pixels only help a slow graphics card. While the page's own code
      // fills the frame, lower the detail first and keep the picture sharp.
      const lite = this.renderer instanceof LiteRenderer
      const working = !lite && this.busy > this.presented * 0.6
      const minRatio = lite ? 0.35 : working ? 0.72 : quality.blunt
      const pixels = ratio > minRatio + 0.01 && (!working || detail === lowest)
      if (slow && pixels) {
        this.ratioCap = Math.max(minRatio, ratio * (fps < 18 ? 0.7 : 0.85))
        this.pendingRatio = this.ratioCap
      }
      // Under sustained load retain contact shadows, but drop the dynamic
      // 1536px depth pass. Detail never comes back during a visit, so the
      // picture doesn't flicker between two levels as the view changes.
      if (this.slowWindows >= 2 && detail < lowest && (fps < 24 || !pixels)) {
        setQuality(detail + 1)
        // Without shadows the street needs a different set.
        this.ramp = this.rampShaders()
        saves.setItem('sgDetail', String(detail))
        this.slowWindows = this.smoothWindows = 0
      }
      // Two minutes of smooth frames earn the next visit another look at the
      // level above, in case one bad day lowered it.
      if (detail && fps > 55 && ++this.smoothWindows === 60) saves.setItem('sgDetail', String(detail - 1))
      this.fpsTimer = this.fpsFrames = this.busy = this.presented = 0
      this.quickest = Infinity
    }
  }
}
// Three works out the place of every object before each frame, including the
// hundreds that are hidden or drawn by the pile. Leave those until they are
// shown again.
function place(o: T.Object3D, moved = false) {
  if (!o.visible || (!o.layers.mask && !o.children.length)) {
    if (moved) o.matrixWorldNeedsUpdate = true
    return
  }
  if (o.matrixAutoUpdate) o.updateMatrix()
  if (o.matrixWorldNeedsUpdate || moved) {
    if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix)
    else o.matrixWorld.copy(o.matrix)
    o.matrixWorldNeedsUpdate = false
    moved = true
  }
  for (const child of o.children) place(child, moved)
}
// Plain, instanced and tinted objects share most materials, and Three looks
// the shader up again at every switch between them. Draw each kind together.
type Drawn = Record<'groupOrder' | 'renderOrder' | 'z' | 'id', number> & { material: { id: number }; object: T.Object3D }
const kind = ({ object }: Drawn) => (object instanceof T.InstancedMesh ? (object.instanceColor ? 2 : 1) : 0)
const byShader = (a: Drawn, b: Drawn) =>
  a.groupOrder - b.groupOrder ||
  a.renderOrder - b.renderOrder ||
  a.material.id - b.material.id ||
  kind(a) - kind(b) ||
  a.z - b.z ||
  a.id - b.id
function makeRenderer() {
  setQuality(firstDetail(saves.getItem('sgDetail'), navigator))
  try {
    const renderer = new T.WebGLRenderer({
      antialias: quality.antialias,
      powerPreference: 'high-performance',
    })
    renderer.setOpaqueSort(byShader)
    return renderer
  } catch {
    return new LiteRenderer()
  }
}
