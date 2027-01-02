import { settleLanding } from './swarm/coat-check/landing'
import { FloatRipples } from './float-ripples'
import { Flyer } from './flyer'
import { MerlionPark } from './merlion'
import { schemes } from './row-palette'
import { rowBuilding } from './row-art'
import { RowHouses, type RowHouse, type Streetscape } from './rows'
import { paintRow } from './swarm/mural-walls'
import { CableView } from './cable-view'
import { cableArea } from './ropeway'
import { obscuresStop } from './platform'
import { aboveWater } from './bay-paths'
import { sunShelter, marinaRail, railStyle, footway } from './promenade'
import { shelter } from './shelter'
import { Woodland, warmRoadside } from './woodland'
import { oldRainTree } from './fig'
import { heritageRainTree } from './heritage'
import { Groves, type Greenery } from './groves'
import { lowerFloor, upperTrim } from './passage-art'
import type { Passage, PassageRow } from './passages'
import { placeGantries } from './erp'
import { GantryView } from './erp-art'
import { deckArt } from './deck-art'
import { estateBlock } from './hdb-art'
import { soffit, type VoidDeck } from './void-deck'
import { Housing, type Flat } from './housing'
import { streetBlade } from './street-art'
import { blade } from './street-name'
import { StreetPlates } from './plates'
import type { JunctionData } from './junctions'
import { Corners, type CornerLayer } from './corners'
import { Bending } from './bend'
import { Shopfronts, type Shop } from './shopfronts'
import { ShopLife } from './swarm/shop-life'
import { Lamps, Overpasses, poleModel } from './crossings'
import { ways, beacon, signal, crossing, fitFootbridges } from './wayfinding'
import { Aerodrome } from './aerodrome'
import { Strait } from './strait'
import { Beaches, nearBeach, type BeachData } from './beaches'
import { HarbourView } from './harbour-view'
import { Harbour, type HarbourData } from './harbour'
import { AerialCity, surveyMaterial } from './aerial'
import { LightLoad } from './swarm/light-load'
import { scaleBridge } from './swarm/scale-bridge'
import { home, type Landing } from './swarm/landing'
import * as T from 'three'
import { signGeometry, streetPlates, warmSignAtlas } from './signs'
import { lettering } from './road-paint'
import { DistrictRoads, endsSurvey, roadBand } from './district-roads'
import { HorizonData } from './horizon-data'
import { HorizonCells } from './horizon-cells'
import { Roofline } from './roofline'
import { RoofData, type RoofRecord } from './roof-data'
import { skylineBatch } from './skyline'
import { addBlockPlate } from './block-plate'
import { frontage, registerWalkUp, walkUp, windows, expo } from './frontage'
import { hotelWindows, linkBalconies } from './seng-poh'
import { streamlineBlock, streamlineTrim } from './tiong-bahru'
import { Survey, type SurveyData, type Walkway } from './survey'
import walks from './footways.json'
import type { ForestData } from './forest'
import { trailMarker } from './forest-art'
import { gasing } from './recess'
import forests from './forest-files.json'
import grounds from './grounds.json'
import type { Grounds } from './grounds'
import type { Habitat } from './habitats'
import type { Crumbs } from './crumbs'
import { Regions } from './regions'
import { passengerCar, bodyVariant } from './fleet'
import { isMatchBall } from './kick'
import { yardModel, slideSection } from './playground'
import { roadModel, warmTraffic } from './vehicles'
import measured from './street-files.json'
import { Hall } from './hall'
import { GroundPaint } from './ground-paint'
import { growInstances, tintInstance, uploadInstances } from './instance-storage'
import { VisibleRows } from './visible-rows'
import { Actors, floorAt, vehicleBlocksView } from './actors'
import { arrival } from './outings'
import { ExpressView } from './express-art'
import { ExpressTraffic } from './express-traffic'
import { joinRoad } from './road-level'
import { Expressways, type ExpressData, type RoadPoint } from './expressways'
import { clearViewpoint } from './location'
import { RoadDirectory } from './road-directory'
import { Traffic, type Network } from './traffic'
import { Art, mat, polygon, cream, white } from './art'
import { Game, ring, type Overview, type Chunk, type Sky, type Item, marketSites } from './game'
import { crossesBox, inPoly, clamp } from './geo'
import { StopSigns } from './stop-sign'
import { marketFloor } from './market-shell'
import { streetGroup, flats, market, road, world, local, start, hallLocal } from './market'
import { model, smallModel, openBox } from './props'
import { Relief } from './relief'
import { attractions, standIns, cityItems } from './districts'
import { Central } from './central'
import { malls } from './malls'
import { mallFacade } from './mall-art'
import { cbd } from './cbd'
import { MRTView } from './mrt'
import { ionBase, ionOrigin } from './orchard'
import { addOrchardLights, orchardLightsName } from './swarm/orchard-lights'
import { load } from './map-loader'
export { load }
const walkKeys = new Set(walks)
const groundKeys = new Set(grounds)
const forestKeys = new Set(forests)
// Use the projected trunk, low roots or crown, whichever intersects
// the shot. A tree on the far side of the ball must stay visible.
function streetTreeWidth(s: Item, height: number) {
  const h = height / s.s
  if (s.crown) {
    const [radius, kind] = s.crown
    if (kind === 0 || kind === 10) return ((h < 0.25 ? 0.102 : h < 0.43 ? 0.37 : 1.03) * radius) / s.s
    if (kind >= 10) return ((h > (kind === 13 ? 0.61 : 0.36) ? 1.13 : 0.15) * radius) / s.s
    if (kind === 9) return ((h > 0.386 ? 1.23 : h < 0.12 ? 0.28 : 0.132) * radius) / s.s
    return ((kind >= 7 || h > (kind === 6 ? 0.66 : 0.39) ? 1.22 : 0.092) * radius) / s.s
  }
  if (s.k === 18 || s.k === 62) return h < 0.26 ? 0.083 : h < 0.43 ? 0.19 : 0.5
  return h < 0.39 ? 0.067 : 0.4
}
const streetKeys = new Set(measured)
const near = (x: number, z: number, x1: number, z1: number, r: number) =>
  Math.abs(x - x1) < r && Math.abs(z - z1) < r
const palette = [0xf0e2c9, 0xfff3db, 0xe6e7de, 0xd6dcd5, 0xeac9af, 0xf7eee0, 0xd2e6e8]
const whiteTone = new T.Color(0xffffff)
const distantWall = palette.map((p) => new T.Color(p).lerp(whiteTone, 0.57))
const pastel = schemes.map(([tone]) => new T.Color(tone).lerp(whiteTone, 0.38))
const whiteWall = palette.map((p) => new T.Color(p).lerp(whiteTone, 0.94))
const shades = [...distantWall, ...whiteWall, ...pastel]
// Source bearings are integer degrees. Reuse the quaternion's Y rotation.
const rotationC = new Float64Array(180),
  rotationS = new Float64Array(180)
for (let angle = 0; angle < 180; angle++) {
  const half = (angle * Math.PI) / 360,
    s = Math.sin(half)
  rotationC[angle] = 1 - 2 * s * s
  rotationS[angle] = Math.cos(half) * 2 * s
}
const skyPalette = [0x6695af, 0x7ab0c3, 0x99b6c6, 0x789bb8]
const layers = new Map<number, T.MeshLambertMaterial>()
export function facade(style: number) {
  if (layers.has(style)) return layers.get(style)!
  const c = document.createElement('canvas')
  c.width = style >= 2 ? 512 : 128
  c.height = style >= 2 ? 384 : 128
  const p = c.getContext('2d')!,
    glass = style === 1,
    shop = style === 2
  const rect = (col: string, x: number, y: number, w: number, h: number) => {
    p.fillStyle = col
    p.fillRect(x, y, w, h)
  }
  rect('#ffffff', 0, 0, 128, 128)
  rect(glass ? '#d1e8f5' : '#63889a', glass ? 2 : 14, glass ? 2 : 17, glass ? 124 : 100, glass ? 119 : 76)
  if (!glass) {
    rect('#3c5967', 14, 17, 100, 12)
    rect('#97b8c1', 15, 66, 98, 26)
    for (let i = 0; i < 4; i++) rect(shop ? '#206f6e' : '#fffdf7', 12 + 33 * i, 17, 5, 78)
    rect('#ffffff', 7, 93, 114, 7)
    rect('#b3babb', 7, 100, 114, 6)
    rect(shop ? '#2a9f93' : '#edb590', 0, 114, 128, 14)
  } else rect('#98b8ce', 3, 5, 123, 14)
  if (style === 6) hotelWindows(p)
  else if (style >= 2) windows(p, style)
  const map = new T.CanvasTexture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 2
  const m = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide })
  layers.set(style, m)
  return m
}
const wall = new T.PlaneGeometry(1, 1)
function architecture(
  height: number,
  type: string,
  id: number,
  r: number[],
  x: number,
  z: number,
  name: string,
  home?: Flat,
  open?: VoidDeck,
  passage?: Passage,
  house?: RowHouse,
) {
  const mall = malls.get(id)
  if (mall) return mallFacade(mall, passage)
  if (house) {
    const row = rowBuilding(house, height, r, x, z, passage)
    if (!passage) paintRow(row, house, height, r)
    return row
  }
  if (passage?.kind === 'shelter') {
    const shade = sunShelter(passage, ring(r), x, z, height)
    if (shade) return shade
  }
  const g = new T.Group(),
    a = new Art(),
    sit = streamlineBlock(id),
    old = !!sit || walkUp(x, z, height, type),
    bay = name.includes('Marina Bay Sands'),
    link = id === 60879 && type === 'hotel',
    s = link
      ? 6
      : bay
        ? 5
        : old
          ? 3
          : type === 'shophouse'
            ? 2
            : height > 59 && !type.startsWith('hdb')
              ? 1
              : type.startsWith('hdb')
                ? 4
                : 0
  const camp = Math.hypot(x - 19300, z + 13400) < 800 &&
    (name === 'Basic Military Training Centre' || name.endsWith(' Company') || name.startsWith('Cookhouse '))
  const [wallTint, roofTint] = camp ? [0xfff0cc, 0xce6039] : ways.finishes[id] ?? []
  if (!old && !passage && (type.startsWith('hdb') || type === 'carpark'))
    return estateBlock(height, type, id, r, x, z, home, open, wallTint, roofTint)
  const lower = open ? soffit : (passage?.clearance ?? 0)
  const h = Math.max(height, 2, lower + 0.24),
    floors = link ? 4 : home?.[4] ?? (sit ? 5 : Math.max(1, Math.round(h / 3.25)))
  const flat = r.map((v, i) => v - (i % 2 ? z : x))
  const roof = polygon(flat),
    tint = bay
      ? 0xf7faf8
      : s === 3
        ? 0xfffdf2
        : (wallTint ?? (s === 1 ? skyPalette[id % 4] : palette[id % 7]))
  let area = 0
  for (let n = 0; n < flat.length; n += 2)
    area += flat[n] * flat[(n + 3) % flat.length] - flat[n + 1] * flat[(n + 2) % flat.length]
  const face = area < 0 ? 1 : -1
  a.add(roof, roofTint ?? (s === 2 ? 0xd77548 : 0xeee6cf), 0, h, 0)
  if (open) {
    a.add(roof, 0xe3ded2, 0, soffit, 0)
    a.add(roof, 0xc9c4b4, 0, 0.068, 0)
  }
  if (passage) a.add(roof, passage.kind === 'glass' ? 0xe8ddca : 0xd0d0c6, 0, lower, 0)
  roof.dispose()
  const details = new Art(),
    hdb = type.startsWith('hdb')
  const accent = [0x3eaaaa, 0xf1a263, 0xe67b5a, 0x699ec9, 0x7ca95d][id % 5]
  const end = sit ? streamlineTrim(details, sit, ring(flat), h, x, z, passage) : undefined
  const uvs: number[] = []
  const fascia = passage && (passage.kind === 'glass' || passage.kind === 'shelter' || h - lower < 1.8)
  for (let i = 0; i < flat.length; i += 2) {
    const j = (i + 2) % flat.length,
      ax = flat[i],
      az = flat[i + 1],
      bx = flat[j],
      bz = flat[j + 1],
      width = Math.hypot(bx - ax, bz - az)
    const n = link ? 4 * Math.max(1, Math.round(width / 16)) : Math.max(1, Math.round(width / 3.5))
    const angle = Math.atan2(az - bz, bx - ax)
    a.add(
      wall,
      tint,
      (ax + bx) / 2,
      (h + lower) / 2,
      (az + bz) / 2,
      Math.fround(width) || 1e-8,
      Math.fround(h - lower),
      1,
      angle,
    )
    if (!sit && passage) upperTrim(details, passage, ax, az, bx, bz, h, face, accent)
    else if (!sit && width > 3.9) {
      const cx = (ax + bx) * 0.5,
        cz = (az + bz) * 0.5
      details.box(s === 2 ? 0xbe4d2e : cream, cx, h - 0.052, cz, width + 0.14, 0.233, 0.49, angle)
      if (old)
        frontage(details, id, old, h, home ? 'Blk ' + home[1] : name, cx, cz, width, angle, face, floors)
      if (link) {
        linkBalconies(details, h, cx, cz, width, angle, face, n / 4)
      } else if (camp) {
        // Deep green sunshades above the long rows of bunk windows.
        for (let floor = 1; floor <= floors; floor++)
          details.box(0x376451, cx, h * floor / floors - 0.34, cz, width, 0.19, 1.48, angle)
      } else if (bay) {
        expo(details, h, cx, cz, width, angle, face)
      } else if (s === 2) {
        details.box(accent, cx, 2.93, cz, width, 0.293, 2.088, angle)
        details.box(white, ax, h * 0.5, az, 0.325, h, 0.382, angle)
        details.box(0x315366, cx, 1.41, cz, width - 0.42, 2.68, 0.154, angle)
      } else if (h > 14) {
        details.box(tint, cx, 3.516, cz, width, 0.36, 1.12, angle)
        if (s === 1 && width > 12)
          for (let j = 0; j < 5; j++)
            details.box(
              0xdde7ed,
              ax + ((bx - ax) * j) / 5,
              h * 0.5,
              az + ((bz - az) * j) / 5,
              0.24,
              h,
              0.29,
              angle,
            )
      }
    }
    const cols = s >= 2 ? n / 4 : n,
      levels = passage ? Math.max(1, Math.round((h - lower) / 3.25)) : floors - (open ? 1 : 0),
      rows = link ? levels / 4 : s >= 2 ? levels / 3 : levels
    if (fascia) uvs.push(0, 0, 0, 0, 0, 0, 0, 0)
    else uvs.push(0, rows, cols, rows, 0, 0, cols, 0)
  }
  const top = a.p.length / 3 - uvs.length / 2
  if (h > 9 && inPoly(0, 0, ring(flat))) {
    details.box(cream, 0, h + 0.613, 0, 3.88, 1.3, 3.017)
    details.box(0xb5c8c5, 0, h + 1.347, 0, 4.112, 0.19, 3.314)
    if (hdb) details.cyl(0x8fa9b4, 0, h + 2.401, 0, 2.385, 1.974)
  }
  const piers = passage && lowerFloor(g, details, passage, x, z, tint, a.i.length, ring(r))
  const cover = open && deckArt(g, details, open, x, z, accent, a.i.length)
  const geo = a.geo(details)
  if (piers) g.userData.revealPiers = piers.reveal.bind(piers, geo)
  if (cover) g.userData.revealDeck = cover.reveal.bind(cover, geo)
  const coords = new Float32Array(geo.attributes.position.count * 2)
  coords.set(uvs, top * 2)
  geo.setAttribute('uv', new T.BufferAttribute(coords, 2))
  const m = new T.Mesh(geo, facade(s))
  m.castShadow = true
  m.receiveShadow = true
  g.add(m)
  g.position.set(x, 0, z)
  if (home && (!passage || sit)) addBlockPlate(g, home, old, end)
  return g
}
function strip(a: Art, line: number[], w: number, x: number, z: number, bound: number, survey: Survey) {
  // Most ways in a 2 km chunk are outside the street pass. Do not build
  // a tile key, sample the local market frame or find a bearing for them.
  let surveyed: boolean | undefined
  for (let j = 2; j < line.length; j += 2) {
    const ax = line[j - 2],
      az = line[j - 1],
      dx = line[j] - ax,
      dz = line[j + 1] - az,
      l = Math.sqrt(dx * dx + dz * dz),
      u = ax + dx / 2,
      v = az + dz / 2
    if (!near(x, z, u, v, bound + l * 0.5) || l < 0.2) continue
    surveyed ??= survey.loaded.has(Math.floor(line[0] / 2048) + '_' + Math.floor(line[1] / 2048))
    if (surveyed && l < 65) {
      const { f, r } = local(u, v)
      if (f > -16 && f < 98 && r > -3.3 && r < 8) continue
    }
    const ry = Math.atan2(-dz, dx)
    a.ground(0xd2c7ae, u, -0.0305, v, l + 1, w + 2.36, ry)
    a.ground(0x93989c, u, -0.002, v, l + 0.71, w, ry)
    if (!surveyed && w >= 5 && near(u, v, x, z, 180)) {
      for (let side of [-1, 1]) {
        const off = side * (w * 0.5 - 0.23)
        a.ground(0xffd443, u - (dz / l) * off, 0.004, v + (dx / l) * off, l, 0.105, ry)
      }
      for (let d = 1; d < l; d += 6)
        a.ground(white, ax + (dx * d) / l, 0.0035, az + (dz * d) / l, 2, 0.115, ry)
    }
  }
}
function clear(o: T.Object3D) {
  o.traverse((c) => {
    if (c instanceof T.Mesh) {
      c.geometry.dispose()
      if (c.userData.blockPlate || c.userData.passagePlate) {
        c.material.map?.dispose()
        c.material.dispose()
      }
    }
  })
  o.removeFromParent()
}
function streetSurface(grass: T.MeshLambertMaterial) {
  const material = grass.clone()
  // The triangle under Lau Pa Sat spans 11 km. At street level its vertices
  // project almost onto the horizon, so rounding can put grass above the
  // paving. Intersect the pixel's view ray with the flat island instead.
  const viewport = new T.Vector4()
  material.onBeforeRender = (renderer) => renderer.getCurrentViewport(viewport)
  material.onBeforeCompile = (shader) => {
    shader.uniforms.landViewport = { value: viewport }
    shader.fragmentShader =
      'uniform vec4 landViewport; uniform mat4 projectionMatrix, modelMatrix;\n' +
      shader.fragmentShader.replace(
        '#include <logdepthbuf_fragment>',
        `
        vec2 ndc = 2.0 * (gl_FragCoord.xy - landViewport.xy) / landViewport.zw - 1.0;
        vec2 ray = (ndc + projectionMatrix[2].xy) / vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
        float down = -dot(viewMatrix[1].xyz, vec3(ray, -1.0));
        float height = cameraPosition.y - modelMatrix[3].y;
        float invZ = height == 0.0 ? gl_FragCoord.w : down / height;
        float groundDepth = 0.5 * (1.0 - projectionMatrix[2][2] + projectionMatrix[3][2] * invZ);
        // MSAA shares one written depth across the pixel. Use its far edge
        // so even the farthest sample of water or paving stays on top.
        gl_FragDepth = groundDepth + 0.5 * fwidth(groundDepth);
        `,
      )
  }
  return material
}
// The worker shares in-flight requests only. Hand these promises directly
// to the first tile loads, even when the downloads beat scene construction.
// Delete on consumption so evicted tiles can be released and fetched again.
class StreetFiles {
  private crumbs = new Regions<Crumbs>('crumbs')
  private habitats = new Regions<Habitat>('habitats')
  private details = new Map<string, ReturnType<StreetFiles['detail']>>()
  private chunks = new Map<string, Promise<Chunk>>()
  private detail(key: string) {
    return Promise.all([
      load<SurveyData>('streets/' + key),
      walkKeys.has(key) ? load<Walkway[]>('footways/' + key).catch(() => undefined) : undefined,
      groundKeys.has(key) ? load<Grounds>('grounds/' + key).catch(() => undefined) : undefined,
      this.habitats.get(key),
      forestKeys.has(key) ? load<ForestData>('forest/' + key).catch(() => undefined) : undefined,
      this.crumbs.get(key),
    ])
  }
  warm(key: string, map: Overview, d: number) {
    if (d < 68 && streetKeys.has(key)) {
      const detail = this.detail(key)
      // Register a handler now. surveyTile and request still see the
      // original rejections and retain their own fallback/retry policies.
      void detail.catch(() => {})
      this.details.set(key, detail)
    }
    if (!map.chunks.includes(key)) return
    const chunk = load<Chunk>(key)
    void chunk.catch(() => {})
    this.chunks.set(key, chunk)
  }
  survey(key: string) {
    const job = this.details.get(key)
    this.details.delete(key)
    return job ?? this.detail(key)
  }
  chunk(key: string) {
    const job = this.chunks.get(key)
    this.chunks.delete(key)
    return job ?? load<Chunk>(key)
  }
}

function streetData() {
  return {
    relief: load<{ h: number[][] }>('relief').catch(() => undefined),
    junctions: load<JunctionData>('junctions').catch(() => undefined),
    roads: Promise.all([
      load<ExpressData>('expressways').catch(() => undefined),
      load<PassageRow[]>('passages').catch((): PassageRow[] => []),
      load<HarbourData>('harbour').catch(() => undefined),
      load<Streetscape>('rows').catch(() => undefined),
      load<import('./bus-path').TurnAtlas>('turns').catch(() => undefined),
    ]),
  }
}

export function startStreets(map: Overview, d: number, away?: Landing) {
  const data = streetData()
  const streets = new StreetFiles()
  for (const key of away ? [away.key] : home) streets.warm(key, map, d)
  return { ...data, streets }
}

export type ReturnSpot = { x: number; z: number; yaw: number; d: number; roof: number; indoors: boolean; carriage?: RoadPoint }

export class IslandMap {
  beaches?: Beaches
  private beachLoad?: Promise<void>
  harbour?: HarbourView
  aerial?: AerialCity
  canopy?: LightLoad
  woodland?: Woodland
  highway?: ExpressView
  housing?: Housing
  housingReady?: Promise<void>
  signsReady?: Promise<void>
  private directory?: RoadDirectory
  get roads() {
    return (this.directory ??= new RoadDirectory(
      this.game.traffic!.data,
      this.game.express,
      this.game.gantries,
    ))
  }
  ropes?: CableView
  central: Central
  airport: Aerodrome
  railway: MRTView
  private floor = (x: number, z: number) => this.relief?.at(x, z) ?? 0
  relief?: Relief
  chunks = new Map<string, Chunk>()
  pending = new Map<string, Promise<void>>()
  plannedStreets = new Map<string, Promise<void>>()
  private defer = new Map<string, number>()
  terrain = new T.Group()
  readonly strait = new Strait()
  seaPlane = this.strait.plane
  groundPaint: GroundPaint
  land: T.Mesh[] = []
  private readonly grass = new T.MeshLambertMaterial({ color: 0xaed673, side: T.DoubleSide })
  private readonly streetGrass = streetSurface(this.grass)
  private islandSurface(map: T.Texture) {
    const material = new T.MeshBasicMaterial({ map, side: T.DoubleSide, fog: false })
    this.game.trail.paint(material)
    return material
  }
  *chartShaders() {
    if (this.aerial) {
      for (const source of [this.aerial.shade, this.aerial.blocks])
        yield new T.Mesh(source.geometry, surveyMaterial(source, null))
      // The roads fade in as the relief fades out. Both need blended programs.
      if (this.game.express)
        yield new T.Mesh(undefined, new T.MeshBasicMaterial({ vertexColors: true, transparent: true }))
    }
    const map = this.relief?.overview
    if (map) {
      yield new T.Mesh(undefined, this.islandSurface(map))
      const relief = new T.MeshBasicMaterial({ map, transparent: true })
      this.game.trail.paint(relief, [0, 0])
      yield new T.Mesh(undefined, relief)
    }
  }
  specials = new Map<string, T.Group>()
  // IDs and dimensions are immediately available for collisions and
  // discovery. Populate the expensive meshes only near their district.
  merlion?: MerlionPark
  flyer?: Flyer
  private pendingLandmarks = new Map<string, () => T.Group>()
  landmark(id: string) {
    const root = this.specials.get(id)!
    const make = this.pendingLandmarks.get(id)
    if (make) {
      const model = make()
      root.name = model.name
      root.add(...model.children.slice())
      if (id === 'LION Orchard') addOrchardLights(root, -1, ionOrigin, ionBase.points)
      this.pendingLandmarks.delete(id)
    }
    return root
  }
  details = new Map<number, T.Group>()
  private nearbyFacades: Chunk['b'] = []
  private prepared = new Map<number, T.Group>()
  private nextFacade = 0
  private warmFrame = 0
  // At the two ends of the ramp, stock in the street and streamed props
  // become visible in groups. Cache the same meshes during the approach
  // without adding instances to the scene, moving items or taking them.
  private marketPrep = this.marketModels()
  private marketReady = false
  private *marketModels() {
    const kinds = new Set<number>()
    for (const it of this.startup) {
      if (it.motion || it.k < 0 || kinds.has(it.k)) continue
      kinds.add(it.k)
      if (it.k === 63) streetBlade(blade(it.stop, it.idx))
      else model(it.k)
      yield
    }
    while (warmSignAtlas()) yield
    yield* warmTraffic()
    shelter()
    yield
    for (const k of kinds) {
      if (k === 63) continue
      smallModel(k)
      yield
    }
    yield* warmRoadside()
    yield* this.airport.warmExit(this.game)
  }
  // Everything large the market hides. The towers' sheet comes first, for the
  // draw behind the loading screen. The blocks next door have a name board on
  // every stair, and all of them come into view in one frame.
  *exitTextures() {
    yield this.central.sheet
    for (const id of this.neighbourhood.keys()) {
      const maps: T.Texture[] = []
      this.specials.get(id)?.traverse((o) => {
        if (o instanceof T.Mesh) for (const m of [o.material].flat()) if (m.map) maps.push(m.map)
      })
      yield* maps
    }
    while (warmSignAtlas()) yield
    yield this.signInk.map
  }
  // Construct detailed buildings one at a time before the player needs
  // them. Only the usual distance check can actually put one in the scene.
  prepare() {
    if (!this.ready || this.dirty || this.game.sea) return
    // While the aisle hides every street, the other queues below can
    // consume the entire approach. Reserve one cell per frame for the ramp.
    if (this.inAisle) this.survey.warmOne()
    // Split the downtown models over the approach. Leave alternate
    // frames for road cells, market props and nearby frontage.
    this.warmFrame++
    if (this.game.indoors) {
      if (this.warmFrame % 3 === 1 && this.game.traffic?.warmExit()) return
      if (this.warmFrame % 3 === 2 && !this.marketReady) {
        if (!this.marketPrep.next().done) return
        this.marketReady = true
      }
      if (this.warmFrame % 5 === 3 && this.shopfronts?.warmExit()) return
      if (this.warmFrame % 5 === 4 && this.game.pavements.warmExit()) return
    }
    if (this.warmFrame % 4 === 0 && this.game.d > 1 && this.highway?.warmExit()) return
    if (this.warmFrame % 2 === 0 && this.central.warm(this.game)) return
    if (this.pendingLandmarks.size && this.game.d > 1.6) {
      const { x, z, d } = this.game
      for (const l of this.game.special) {
        if (
          !this.pendingLandmarks.has(l.id) ||
          // Civic sites use a stand-in at a distance. Only construct the
          // detailed facade shortly before the switch in update().
          (standIns.has(l.name) &&
            (l.name.startsWith('Changi Terminal')
              ? d > 440 || !near(x, z, l.x, l.z, 1690)
              : d >= 280 || !near(x, z, l.x, l.z, 830))) ||
          this.game.taken.has(l.id) ||
          !near(x, z, l.x, l.z, Math.max(2100, d * 16))
        )
          continue
        this.landmark(l.id)
        return
      }
    }
    if (this.game.d >= 68) return
    if (this.warmFrame % 2 && this.prepared.size < 70) {
      const next = this.nearbyFacades[this.nextFacade]
      if (next) {
        this.nextFacade++
        const [, f, name, r, id] = next,
          [x, z] = this.game.sky[id]
        this.prepared.set(
          id,
          architecture(
            this.game.sky[id][4],
            f,
            id,
            r,
            x,
            z,
            name,
            this.housing?.byIndex.get(id),
            this.game.deck(id),
            this.game.openings.get(id),
            this.game.rows?.byIndex.get(id),
          ),
        )
        return
      }
    }
    if (!this.inAisle) this.survey.warmOne()
  }
  private preparedAt = 0
  sample = new T.Object3D()
  private platesAtNight?: T.MeshLambertMaterial
  get signInk() {
    return (this.platesAtNight ??= streetPlates(this.game.trail.night))
  }
  horizon = skylineBatch()
  readonly roofline = new Roofline()
  private roofsByBlock?: RoofData
  rows = new VisibleRows()
  props = new Map<number, T.InstancedMesh>()
  // Stairs, open goal frames and shelters remain underneath the player.
  // Cover just the part between the lens and the fruit.
  readonly openFrames: T.InstancedMesh[] = []
  private hoods: { item: Item; slot: number; stored?: T.Matrix4 }[] = []
  private roofs?: T.InstancedMesh
  private cutRoofs(cam: T.Vector3, target: T.Vector3, d: number) {
    if (!this.roofs) return
    for (const o of this.hoods) {
      const t = o.item
      const dx = t.x - 0.36 * Math.cos(t.yaw) - target.x
      const dz = t.z + 0.36 * Math.sin(t.yaw) - target.z
      // Cut the pitched hood as a whole if it would be in front of
      // the near cheek. Keep both side walls and every tread.
      const eyeX = cam.x - target.x,
        eyeZ = cam.z - target.z
      const f = clamp((dx * eyeX + dz * eyeZ) / Math.max(0.01, eyeX * eyeX + eyeZ * eyeZ), 0, 1)
      const y = target.y + f * (cam.y - target.y) - floorAt(t)
      const hide =
        y > 1.88 - d * 0.52 &&
        y < 2.69 + d * 0.46 &&
        (dx - f * eyeX) ** 2 + (dz - f * eyeZ) ** 2 < (0.81 + d * 0.52) ** 2
      if (hide && !o.stored) {
        o.stored = new T.Matrix4()
        this.rows.original(this.roofs, o.slot, o.stored)
        this.rows.set(this.roofs, o.slot, this.hidden)
      } else if (!hide && o.stored) {
        this.rows.set(this.roofs, o.slot, o.stored)
        o.stored = undefined
      }
    }
  }
  street = road()
  // The carpark, conserved shop bays and rounded corner staircases
  // should still read in an aerial view. Keep the street meshes intact for
  // the collection viewer, and avoid drawing individual fruit at this scale.
  private streetFar = road(true)
  private neighbourhood = new Map([
    ['market', market(true)],
    ['71', flats(71, true)],
    ['58', flats(58, true)],
  ])
  plinth = streetGroup()
  routes?: T.Mesh
  readonly districtRoads: DistrictRoads
  oldx = Infinity
  oldz = Infinity
  oldD = 0
  skyX = Infinity
  skyZ = Infinity
  skyD = 0
  // Dense building IDs index the instance buffer directly. The empty
  // slot is -1 so building 0 and the first visible mesh are both valid.
  private slots: Int32Array
  readonly horizonCells: HorizonCells
  private readonly custom: Uint8Array
  private readonly horizonData: HorizonData
  next = 0
  dirty = false
  lastX = Infinity
  lastZ = Infinity
  lastD = 0
  propsDirty = false
  private gameRevision = 0
  private deliveryRevision = 0
  private shiftRevision = 0
  private leanAxis = new T.Vector3()
  private tipping = new T.Quaternion()
  private ripples?: FloatRipples
  private movingProps: { item: Item; m: T.InstancedMesh; slot: number; shadow?: number }[] = []
  startup: Item[]
  indoor = false
  inAisle = false
  hall = new Hall()
  actors = new Actors()
  stopSigns = new StopSigns()
  plates = new StreetPlates()
  shopfronts?: Shopfronts
  readonly shopLife: ShopLife
  private doors?: Promise<void>
  lamps: Lamps
  overpasses: Overpasses
  gantries: GantryView
  survey: Survey
  ready = false
  constructor(
    public scene: T.Scene,
    public game: Game,
    public data: Overview,
    sky: Sky[],
  ) {
    this.slots = new Int32Array(sky.length).fill(-1)
    this.custom = new Uint8Array(sky.length)
    for (const i of cbd.keys()) this.custom[i] = 1
    for (const i of malls.keys()) this.custom[i] = 1
    this.horizonCells = new HorizonCells(this.slots)
    this.startup = game.stock
    this.survey = new Survey(game)
    this.districtRoads = new DistrictRoads(game.trail)
    scene.add(this.districtRoads.mesh)
    this.woodland = new Woodland(this.scene)
    this.lamps = new Lamps(scene)
    this.shopLife = new ShopLife(scene)
    this.overpasses = new Overpasses(scene)
    this.gantries = new GantryView(scene)
    scene.add(this.plates.root, this.stopSigns.root, this.hall.root, this.hall.cordon, this.actors.root)
    scene.add(this.survey.root)
    const things = marketSites().concat(cityItems())
    this.specials.set('market', market())
    this.specials.set('71', flats(71))
    this.specials.set('58', flats(58))
    for (const l of attractions) {
      const id = 'L' + l.name
      const g = new T.Group()
      g.position.set(l.x, 0, l.z)
      this.pendingLandmarks.set(id, l.make)
      this.specials.set(id, g)
    }
    game.configure(data, sky, things)
    this.horizonData = new HorizonData(game)
    this.central = new Central(scene)
    this.airport = new Aerodrome(scene)
    this.railway = new MRTView(scene, game.mrt!)
    this.plinth.add(marketFloor())
    scene.add(
      this.plinth,
      this.street,
      this.streetFar,
      ...this.neighbourhood.values(),
      this.terrain,
      this.horizon,
      this.roofline.mesh,
      this.roofline.shade,
      ...this.specials.values(),
    )
    this.horizon.count = 0
    this.horizon.frustumCulled = false
    for (const coast of data.land) {
      const m = new T.Mesh(polygon(coast), this.streetGrass)
      m.geometry.userData.ground = true
      m.position.y = -0.114
      m.receiveShadow = true
      this.land.push(m)
      this.terrain.add(m)
    }
    this.groundPaint = new GroundPaint(data.green, data.water)
    this.strait.wind.use(this.groundPaint.mesh.material as T.Material, true)
    this.terrain.add(this.groundPaint.mesh)
    const sea = this.seaPlane
    sea.geometry.userData.ground = true
    // Draw water between the sky and the terrain without writing depth.
    // A single 300 km triangle used to clip through streets at oblique
    // angles on mobile-precision rasterisers.
    sea.renderOrder = -8
    sea.rotation.x = -Math.PI / 2
    sea.position.y = -0.26
    scene.add(sea)
  }
  private delay(key: string) {
    this.defer.set(key, performance.now() + 15000)
  }
  // Direct arrivals wait for the sand alongside the street tile. Bound
  // the optional wait even if the worker needs several network retries.
  // A late success can still paint the beach without a second download.
  private prepareBeach(x: number, z: number) {
    if (this.beaches || this.game.visual >= 56 || !nearBeach(x, z)) return
    if (this.beachLoad) return this.beachLoad
    if ((this.defer.get('beaches') ?? 0) > performance.now()) return
    this.beachLoad = new Promise<void>((ready) => {
      const timer = setTimeout(ready, 3500)
      void Promise.resolve()
        .then(() => load<BeachData>('beaches'))
        .then((data) => {
          const beach = new Beaches(data)
          const g = this.game
          beach.update(g.x, g.z, g.visual, g.streetTime)
          this.terrain.add(beach.root)
          this.beaches = beach
        })
        .catch(() => this.delay('beaches'))
        .finally(() => {
          clearTimeout(timer)
          this.beachLoad = undefined
          ready()
        })
    })
    return this.beachLoad
  }
  private streets = new StreetFiles()
  private async surveyTile(key: string) {
    try {
      const [data, paths, yard, habitat, forest, crumbs] = await this.streets.survey(key)
      if (paths) data.walks = paths
      if (yard) data.grounds = yard
      if (habitat) data.habitat = habitat
      if (forest) data.forest = forest
      this.survey.add(key, data)
      if (crumbs) this.game.pavements.crumbs.add(key, crumbs)
      this.oldx = Infinity
      this.dirty = true
    } catch {
      // The centreline layer is still usable without the optional LTA tile.
      this.delay('streets/' + key)
    } finally {
      this.plannedStreets.delete(key)
    }
  }
  async request(key: string, foreground = true, x = this.game.x, z = this.game.z) {
    if (!foreground && (this.defer.get(key) ?? 0) > performance.now()) return
    // A resumed roll requests the saved location directly, bypassing
    // jump(). Ignore unrelated neighbouring tiles and background fetches.
    const beach =
      foreground && key === Math.floor(x / 2048) + '_' + Math.floor(z / 2048)
        ? this.prepareBeach(x, z)
        : undefined
    let detail = this.plannedStreets.get(key)
    if (
      this.game.d < 68 &&
      streetKeys.has(key) &&
      !this.survey.loaded.has(key) &&
      !detail &&
      (foreground || (this.defer.get('streets/' + key) ?? 0) <= performance.now())
    ) {
      detail = this.surveyTile(key)
      this.plannedStreets.set(key, detail)
    }
    if (!this.chunks.has(key) && this.data.chunks.includes(key)) {
      if (!this.pending.has(key))
        this.pending.set(
          key,
          this.loadChunk(key).finally(() => this.pending.delete(key)),
        )
      try {
        await this.pending.get(key)
        this.defer.delete(key)
      } catch (e) {
        this.delay(key)
        if (foreground) throw e
      }
    }
    if (foreground && detail) await detail
    if (beach) await beach
  }
  // At a tile boundary the neighbouring street can supply missing finds.
  // Wait only for surveys already in flight within the walk's bounds.
  async settleStreets(r: number) {
    const { x, z, streetTime } = this.game
    const nearby = []
    for (const [key, survey] of this.plannedStreets) {
      const [i, j] = key.split('_').map(Number)
      if (near(x, z, i * 2048 + 1024, j * 2048 + 1024, 1024 + r)) nearby.push(survey)
    }
    await Promise.all(nearby)
    this.update(streetTime)
  }
  // Tiles load in the background and unload behind the player. Until they
  // are back, the street list is missing their trees and furniture.
  private loadedAround(x: number, z: number, r: number) {
    for (let i = Math.floor((x - r) / 2048); i <= Math.floor((x + r) / 2048); i++)
      for (let j = Math.floor((z - r) / 2048); j <= Math.floor((z + r) / 2048); j++) {
        const key = i + '_' + j
        if (this.data.chunks.includes(key) && !this.chunks.has(key)) return false
        if (this.game.d < 68 && streetKeys.has(key) && !this.survey.loaded.has(key)) return false
      }
    return true
  }
  private async loadChunk(key: string) {
    const c = await this.streets.chunk(key)
    this.chunks.set(key, c)
    this.skyD = 0
    this.dirty = true
    this.game.passages.add(c.r, key)
    for (const [h, f, n, r, i] of c.b) {
      if (this.game.omitted.has(i) || cbd.has(i)) continue
      const wall = ring(r)
      this.game.footprints.set(i, wall)
      if (walkUp(this.game.sky[i][0], this.game.sky[i][1], h, f) && !streamlineBlock(i)) registerWalkUp(wall)
      this.game.names.set(
        i,
        malls.get(i)?.name ||
          n ||
          ways.names[i] ||
          (f.startsWith('hdb')
            ? 'HDB block'
            : f === 'shophouse'
              ? 'Shophouse'
              : h > 35
                ? 'Tower block'
                : 'Building'),
      )
    }
  }
  // The horizon has its own immutable footprint index. Release the
  // detailed contours, road clearance cells and furniture after a jump.
  private trim(x: number, z: number) {
    if (this.chunks.size <= 12) return
    for (const [key, tile] of this.chunks) {
      const [i, j] = key.split('_').map(Number)
      if (near(x, z, (i + 0.5) * 2048, (j + 0.5) * 2048, 3530)) continue
      this.chunks.delete(key)
      this.game.passages.remove(key)
      for (const b of tile.b) {
        this.game.footprints.delete(b[4])
        this.game.openings.release(b[4])
      }
      this.skyD = 0
    }
  }
  async initCable() {
    const [module, ridges, port] = await Promise.all([
      import('./cable-scene'),
      load<import('./ridge').Ridge>('ridges'),
      load<HarbourData>('harbour').catch(() => undefined),
      load<Streetscape>('rows').catch(() => undefined),
    ])
    if (port) {
      this.game.port = new Harbour(port)
      this.harbour = new HarbourView(this.scene, this.game, port)
    }
    const scene = new module.CableScene(this, ridges)
    this.ready = true
    return scene
  }
  async init(network?: Network, away?: Landing, first?: ReturnType<typeof startStreets>) {
    if (first) this.streets = first.streets
    const data = first ?? streetData()
    void data.relief
      .then((data) => {
        if (!data) return
        this.relief = new Relief(data.h, this.game.trail)
        this.scene.add(this.relief.mesh)
      })
      .catch(() => {
        /* Keep flat terrain if the height layer is unavailable. */
      })
    const extra = data.junctions
      .then((j) => {
        if (!j) return
        const { poles, corners } = j
        this.game.pavements.loadHeads(poles)
        this.dirty = true
        return corners
      })
      .catch(() => undefined)
    const [life, [highways, passages, port, fronts, turns]] = await Promise.all([
      network ?? load<Network>('life'),
      data.roads,
      // A direct arrival waits for its own tile, not the market's two.
      Promise.all(
        away
          ? [this.request(away.key, true, away.x, away.z)]
          : [...home.map((key) => this.request(key)), this.prepareBeach(this.game.x, this.game.z)],
      ),
    ])
    if (port) {
      this.game.port = new Harbour(port)
      this.harbour = new HarbourView(this.scene, this.game, port)
    }
    this.game.rows = fronts ? new RowHouses(fronts, this.game) : undefined
    this.game.loadOpenings(this.game.rows ? passages.concat(this.game.rows.lower) : passages)
    const baseCorners = load<CornerLayer>('corners').catch(() => ({}))
    void baseCorners.then((data) => {
      if (!this.game.corners) {
        this.game.corners = new Corners(data)
        this.dirty = true
      }
    })
    this.signsReady = Promise.all([baseCorners, extra])
      .then(([data, plus]) => {
        if (!plus) return
        this.game.corners = new Corners(data, plus)
        this.dirty = true
      })
      .catch(() => {
        /* The core survey still carries lane paint and road signs. */
      })
    this.doors = load<Shop[]>('shops')
      .then((rows) => {
        this.game.shops = this.shopfronts = new Shopfronts(
          rows.filter((row) => this.game.openings.backs(row)),
          this.scene,
        )
        this.dirty = true
      })
      .catch(() => {
        /* Street tiles still have their windows and doors. */
      })
    void load<RoofRecord[]>('roofline')
      .then((rows) => {
        this.roofsByBlock = new RoofData(this.game.sky.length, rows)
        this.skyD = 0
        this.dirty = true
      })
      .catch(() => {
        /* Retain the original building classification and palette. */
      })
    this.housingReady = load<Flat[]>('housing')
      .then((rows) => {
        this.housing = this.game.housing = new Housing(rows)
        // Remove any placeholder facades prepared during a slow download.
        // The skyline pass will recreate just these with block plates.
        for (const group of [this.prepared, this.details]) {
          for (const [id, building] of group)
            if (this.housing.byIndex.has(id)) {
              clear(building)
              group.delete(id)
            }
        }
        this.skyD = 0
        this.dirty = true
      })
      .catch(() => {
        /* Basic blocks and their collision heights are always available. */
      })
    const groves = (this.game.groves = new Groves())
    for (const name of ['greenery', 'park-canopy', 'infill'])
      void load<Greenery>(name)
        .then((data) => {
          groves.add(data, name === 'infill')
          this.dirty = true
        })
        .catch(() => {
          /* Basic street trees still come with each neighbourhood. */
        })
    void load<Greenery>('park-meadow')
      .then((data) => {
        if (this.woodland) this.woodland.meadow = data
        this.propsDirty = true
      })
      .catch(() => {
        /* Low flowers and grasses have no collisions. */
      })
    // Individual trees are still part of each street tile. The far canopy
    // and roofs wait until the roll is on its way to the size that shows them.
    this.canopy = new LightLoad(this.game, (data, skyline) => {
      this.aerial = new AerialCity(this.scene, this.game, data, skyline)
    })
    this.canopy.tick()
    // Soundwalk times its door cue to the original repeating local service.
    this.game.traffic = new Traffic(life, turns, () => !this.game.soundwalk)
    if (highways) {
      this.game.express = new Expressways(highways)
      this.game.motorwayTraffic = new ExpressTraffic(this.game.express)
      this.highway = new ExpressView(this.game.express, this.scene, this.game)
      this.game.footbridges = fitFootbridges(this.game.express, this.game.traffic)
    }
    this.game.gantries = placeGantries(this.game.traffic, this.game.express)
    // jump() paints a direct arrival. Painting the market first would
    // stream its tiles in the background.
    if (!away) this.update(0)
    this.ready = true
  }
  // A postcode's landing point can lie over the chunk boundary from
  // the building's centre. Wait for these few neighbouring footprints
  // before testing clearance or restoring a roll under a flat or link.
  async prepareAddress(x: number, z: number) {
    await Promise.all([this.doors, this.housingReady])
    const keys = new Set<string>()
    this.game.nearby(x, z, 190, (i) => {
      if (
        (!this.housing?.byIndex.has(i) && !this.game.openings.has(i)) ||
        this.game.footprints.has(i) ||
        this.game.taken.buildings[i]
      )
        return
      const [u, v, w, l] = this.game.sky[i]
      if (Math.abs(u - x) > w * 0.5 + 32 || Math.abs(v - z) > l * 0.5 + 32) return
      keys.add(Math.floor(u / 2048) + '_' + Math.floor(v / 2048))
    })
    await Promise.allSettled(Array.from(keys, (key) => this.request(key)))
  }
  // Only player-selected trips replace the one return spot. A failed load
  // leaves it available, and returning never creates a trip back again.
  previous?: ReturnSpot
  async travel(x: number, z: number, exact: boolean | ReturnSpot) {
    const g = this.game
    const origin = typeof exact === 'boolean'
      ? { x: g.x, z: g.z, yaw: g.yaw, d: g.d, roof: g.roof, indoors: g.indoors, carriage: g.carriage && { ...g.carriage } }
      : undefined
    const landing = await this.jump(x, z, exact)
    this.previous = origin
    g.hops++
    return landing
  }
  // Scripted replays have a calibrated starting height and position. Map
  // visits, including jumps after a player takes over, use physical support.
  async jump(x: number, z: number, exact: boolean | ReturnSpot = false, fixedStart = false) {
    const g = this.game
    const back = typeof exact === 'object' ? exact : undefined
    const home = back?.indoors ?? (x === start.x && z === start.z)
    const landing = !exact && g.d < 10 ? arrival(x, z) : undefined
    let bx = landing?.x ?? x,
      bz = landing?.z ?? z
    const key = Math.floor(bx / 2048) + '_' + Math.floor(bz / 2048)
    await Promise.all([this.request(key, true, bx, bz), this.canopy?.settle()])
    if (exact && g.d < 10) await this.prepareAddress(bx, bz)
    let best = Infinity
    if (!exact && !home && !landing && g.d < 10)
      for (const [, , p] of this.chunks.get(key)?.r || []) {
        for (let i = 2; i < p.length; i += 2) {
          const u = (p[i - 2] + p[i]) / 2,
            v = (p[i - 1] + p[i + 1]) / 2,
            d = Math.hypot(x - u, z - v)
          if (d < best) {
            best = d
            bx = u
            bz = v
          }
        }
      }
    if (best < Infinity && !nearBeach(x, z)) {
      // A nearest-road landing can cross into a different approach cell.
      const beach = this.prepareBeach(bx, bz)
      if (beach) await beach
    }
    // Travel lets the street run while leaving the player exactly as
    // they arrived. Rolling, growth and the game clock resume on input.
    g.moving = false
    g.second.clear()
    g.scramble.clear()
    g.slide.clear()
    g.play.clear()
    g.traction.reset()
    g.squeeze.reset()
    g.wallHold.begin()
    g.buoyancy?.reset()
    g.waterContact = false
    g.waterSpeed = 0
    g.flick.clear()
    g.lastImpact = undefined
    g.lastHit = -10
    g.x = bx
    g.z = bz
    if (landing) g.yaw = landing.yaw
    if (back) g.yaw = back.yaw
    g.roof = 0
    g.underBlock = g.deckAt(bx, bz, g.d)
    g.underLink = undefined
    g.vx = g.vz = 0
    // The ramp admits a wider durian than an ordinary arrival. One that
    // hasn't grown since it left still fits where it was.
    const unchanged = !!back && g.d <= back.d
    g.onDeck = home && (unchanged || g.d < (back ? 5 : 4.5)) && !g.taken.has('market')
    if (home && !g.onDeck) Object.assign(g, world(50, -2))
    const settled = unchanged && (!home || g.onDeck)
    // A boost can reach a roof too high for an arrival. If the building has
    // gone since, gravity takes over on the first step.
    if (settled) g.roof = back.roof
    else if (!fixedStart) settleLanding(g)
    if (settled && back.carriage) {
      // A durian that rolled into a tunnel can be too wide to join one afresh.
      g.carriage = { ...back.carriage }
      g.cruise = false
      g.turnOff = undefined
    } else if (!joinRoad(g, back?.carriage?.road.id, back?.carriage?.at) && back && !home && !settled) {
      // It has outgrown that spot or its road. Don't leave it inside a wall.
      clearViewpoint(g)
      g.underBlock = g.deckAt(g.x, g.z, g.d)
    }
    this.dirty = true
    this.next = 0
    this.update(g.streetTime)
    g.underLink = g.arcadeAt(g.x, g.z, g.d)
    return landing
  }
  update(t: number) {
    const g = this.game,
      { x, z } = g,
      d = g.visual
    const bridge = scaleBridge(g)
    bridge.tick(g)
    // The queues are sized for a market visit at 60 frames a second. Slower
    // devices take several steps a frame, or the rest arrives in one long
    // pause on leaving.
    const steps = g.indoors ? clamp(Math.round((t - this.preparedAt) * 60), 1, 6) : 1
    this.preparedAt = t
    for (let i = 0; i < steps; i++) this.prepare()
    if (!g.sea && d > 14) {
      this.horizonData.sync(this.relief, this.roofsByBlock)
      this.horizonData.warm()
    }
    if (!g.sea && !this.inAisle) this.roofline.paint(this.hideBox)
    this.hall.update(g)
    this.survey.butterflies?.update(g)
    if (this.deliveryRevision !== g.delivery.revision || this.shiftRevision !== g.shunt.revision)
      this.propsDirty = true
    else if (this.movingProps.length) {
      this.ripples?.begin()
      for (const { item, m, slot, shadow } of this.movingProps) {
        this.placeMoving(item, floorAt(item))
        this.rows.move(m, slot, this.sample.matrix)
        if (shadow !== undefined) {
          const pose = this.sample.matrix
          this.rows.original(this.blobs, shadow, pose)
          pose.setPosition(item.x + item.s * 0.08, floorAt(item) + 0.002, item.z + item.s * 0.041)
          this.rows.move(this.blobs, shadow, pose)
        }
      }
      this.ripples?.end()
    }
    this.highway?.update(g)
    if (this.indoor !== g.indoors) {
      this.indoor = g.indoors
      this.dirty = true
    }
    const aisleU = this.indoor ? hallLocal(x, z).u : Infinity
    const front = aisleU < 19
    if (front !== this.inAisle) {
      this.inAisle = front
      this.dirty = true
      this.skyD = 0
    }
    this.strait.update(x, z, d, g.streetTime)
    if (!this.indoor && !this.beachLoad && !this.beaches) void this.prepareBeach(x, z)
    this.beaches?.update(x, z, d, g.streetTime)
    this.relief?.setScale(d, bridge.offshore(g), x, z)
    this.districtRoads.update(g)
    this.terrain.visible = !this.indoor && !bridge.covers(this.relief, g) && !g.won
    if (d > 55) void g.trail.texture
    this.canopy?.tick(d)
    this.aerial?.update(this.floor)
    bridge.aerial(this.aerial, g, this.floor)
    this.central.update(g, this.floor, this.details)
    this.airport.update(g, this.floor)
    const onLine = !g.indoors && !g.won && d < 960 && cableArea(x, z, d < 40 ? 620 : 1290)
    if (onLine) {
      if (!this.ropes) {
        this.ropes = new CableView()
        this.scene.add(this.ropes.root)
      }
      this.ropes.update(g, this.floor)
    }
    if (this.ropes) this.ropes.root.visible = onLine
    this.overpasses.update(g, this.floor)
    this.gantries.update(g, this.floor)
    this.railway.root.visible = !this.inAisle && !g.won && d < 2500
    if (this.railway.root.visible)
      this.railway.update(x, z, d, g.streetTime, g.taken, this.floor, g.night)
    if (g.sea && this.relief?.overview && !this.land[0].userData.atlas) {
      // The coastline polygons are individually removable in the finale.
      this.grass.dispose()
      this.streetGrass.dispose()
      for (const m of this.land) {
        const p = m.geometry.attributes.position,
          uv = m.geometry.attributes.uv
        for (let i = 0; i < p.count; i++)
          uv.setXY(i, (p.getX(i) + 28170) / 57600, 1 - (p.getZ(i) + 20940) / 38400)
        uv.needsUpdate = true
        m.material = this.islandSurface(this.relief.overview)
        m.userData.atlas = true
      }
    } else if (this.land.length && !this.land[0].userData.atlas) {
      // Offshore, half a pixel can span more than the depth of the foam.
      // Keep native per-sample depth while waiting for the chart to load.
      const surface = g.sea ? this.grass : this.streetGrass
      if (this.land[0].material !== surface) for (const m of this.land) m.material = surface
    }
    for (const b of this.specials.values()) b.position.y = this.relief?.at(b.position.x, b.position.z) || 0
    const street = !this.inAisle && near(x, z, start.x, start.z, Math.max(680, d * 9)) && d < 310
    this.street.visible = street && d < 30 && near(x, z, start.x, start.z, 170)
    this.streetFar.visible = (street || this.inAisle) && !this.street.visible
    this.plinth.visible = this.street.visible && !g.taken.has('market') && aisleU > 29
    for (const s of g.special) {
      const visible =
        (!this.inAisle || s.id === '58' || s.id === '71') &&
        !(this.indoor && s.id === 'market') &&
        !g.taken.has(s.id) &&
        near(x, z, s.x, s.z, Math.max(1640, d * 11)) &&
        !g.won
      const neighbourhood = this.neighbourhood.get(s.id)
      if (neighbourhood) {
        const keep = visible && (aisleU < 24 || d > 36 || !near(x, z, s.x, s.z, 160 + s.r))
        neighbourhood.visible = keep
        if (keep) {
          const close = this.specials.get(s.id)!
          neighbourhood.position.y = close.position.y
          close.visible = false
          continue
        }
      }
      const far = this.central.replaceCivic(
        s.name,
        visible,
        s.name.startsWith('Changi Terminal')
          ? d <= 440 && near(x, z, s.x, s.z, 1350)
          : d < 280 && near(x, z, s.x, s.z, 620),
        this.floor(s.x, s.z),
      )
      const obj = visible && !far ? this.landmark(s.id) : this.specials.get(s.id)!
      obj.visible = visible && !far
      if (s.id === 'LION Orchard' && obj.visible) {
        const storefront = obj.getObjectByName(orchardLightsName)
        if (storefront) storefront.visible = d < 40 && near(x, z, s.x, s.z, 165)
      }
      if (s.id === 'LSingapore Flyer' && obj.visible) {
        const range = Math.hypot(x - s.x, z - s.z)
        if (!this.flyer && range < 900 && g.visual < 204) this.flyer = new Flyer(obj)
        this.flyer?.update(g, range)
      }
      if (s.id === 'LMerlion') {
        if (obj.visible) this.merlion ??= new MerlionPark(obj)
        this.merlion?.update(g, Math.hypot(x - s.x, z - s.z))
      }
    }
    for (const a of g.islands) this.land[a.idx!].visible = !g.taken.has(a.id)
    for (const [i, b] of this.details)
      if (g.taken.buildings[i]) {
        clear(b)
        this.details.delete(i)
      }
    if (g.sea) {
      this.horizon.visible = false
      this.roofline.mesh.visible = false
      this.terrain.visible = !g.won
      this.groundPaint.mesh.visible = false
    }
    bridge.shoreline(this.horizon, g)
    if (!g.sea && bridge.sunk(this.relief, d)) this.skyline([])
    this.terrain.scale.y = g.sea ? 1 : Math.max(1, d * 0.02)
    if (
      this.indoor &&
      !this.dirty &&
      Math.abs(d - this.lastD) < 0.16 * d &&
      Math.hypot(x - this.lastX, z - this.lastZ) < 2.5 &&
      !this.propsDirty
    )
      return
    const refreshProps = this.propsDirty || this.gameRevision !== g.play.revision
    this.gameRevision = g.play.revision
    this.propsDirty = false
    if (
      !this.dirty &&
      roadBand(d) === roadBand(this.oldD) &&
      Math.hypot(x - this.lastX, z - this.lastZ) < Math.max(5, d * 0.61) &&
      Math.abs(d - this.lastD) < d * 0.14 &&
      this.next > t
    ) {
      if (refreshProps) this.updateProps()
      return
    }
    this.lastX = x
    this.lastZ = z
    this.lastD = d
    this.next = t + 60
    this.dirty = false
    if (d < 250) {
      const r = Math.max(360, d * 5)
      for (let i = Math.floor((x - r) / 2048); i <= Math.floor((x + r) / 2048); i++)
        for (let j = Math.floor((z - r) / 2048); j <= Math.floor((z + r) / 2048); j++)
          void this.request(i + '_' + j, false)
    }
    this.trim(x, z)
    const chunks = [...this.chunks.entries()]
      .filter(([k]) => {
        const [i, j] = k.split('_').map(Number)
        return near(x, z, i * 2048 + 1024, j * 2048 + 1024, 2050)
      })
      .map(([, v]) => v)
    g.refresh(chunks, this.loadedAround(x, z, d * 0.5 + 100))
    if (this.inAisle) {
      this.survey.root.visible = false
      this.survey.trim()
    } else this.survey.update()
    this.updateProps()
    const distance = Math.hypot(x - this.oldx, z - this.oldz)
    if (
      !this.routes ||
      roadBand(d) !== roadBand(this.oldD) ||
      (roadBand(d) === 3 && this.districtRoads.outdated(this.relief)) ||
      distance > Math.max(100, d * 3) ||
      Math.abs(d - this.oldD) > d * 0.32 ||
      this.chunks.size !== this.routes.userData.version
    ) {
      this.oldx = x
      this.oldz = z
      this.oldD = d
      if (this.routes) clear(this.routes)
      const a = new Art()
      this.districtRoads.prepare(g, chunks, this.relief)
      if (d < endsSurvey) {
        const bound = Math.max(260, d * 5)
        for (const chunk of chunks)
          for (const road of chunk.r) {
            if (aboveWater(road)) continue
            const [w, , line] = road
            if (road.foot) footway(a, line, w, road.foot, x, z, bound)
            else strip(a, line, w, x, z, bound, this.survey)
          }
      }
      if (d < 65)
        for (const chunk of chunks)
          for (const [u, v, heading, k] of chunk.paint || [])
            if (near(u, v, x, z, Math.max(235, d * 5))) lettering(a, u, v, heading, k)
      this.routes = a.mesh(false)
      this.routes.userData.version = this.chunks.size
      this.scene.add(this.routes)
    }
    if (this.routes) this.routes.visible = !this.inAisle
    if (g.sea) {
      for (const m of this.details.values()) m.visible = false
    } else if (
      Math.hypot(x - this.skyX, z - this.skyZ) > Math.max(36, d * 0.65) ||
      Math.abs(d - this.skyD) > d * 0.12
    ) {
      this.skyline(chunks)
      this.skyX = x
      this.skyZ = z
      this.skyD = d
      this.horizon.userData.last = g.count
    }
  }
  skyline(chunks: Chunk[]) {
    const g = this.game,
      { x, z } = g,
      d = g.visual,
      focus = !this.inAisle && d < 40 ? Math.min(118, 78 + 1.6 * d) : 0
    // A pedestrian can stand by a mall or an airport terminal hundreds
    // of metres from its centre. Promote its actual footprint based on
    // the nearest edge. Otherwise the distant box can cover the road.
    const within = (id: number, r: number) => {
      const [u, v, w, l] = g.sky[id]
      const pad = Math.min(40, r * 0.35)
      return (
        Math.abs(u - x) < r + Math.max(0, 0.5 * w - pad) && Math.abs(v - z) < r + Math.max(0, 0.5 * l - pad)
      )
    }
    for (const [i, b] of this.details)
      if (!focus || !within(i, focus + 40)) {
        clear(b)
        this.details.delete(i)
      }
    this.nearbyFacades.length = 0
    this.nextFacade = 0
    const reach = this.inAisle ? 129 : focus + 57
    for (const [id, b] of this.prepared)
      if (d >= 40 || !within(id, reach + 23) || g.taken.buildings[id]) {
        this.prepared.delete(id)
        clear(b)
      }
    if (d < 40)
      for (const chunk of chunks)
        for (const entry of chunk.b) {
          const [, f, name, r, id] = entry
          const [u, v] = g.sky[id]
          if (
            g.omitted.has(id) ||
            cbd.has(id) ||
            this.details.has(id) ||
            !within(id, reach) ||
            g.taken.buildings[id]
          )
            continue
          if (!focus || !within(id, focus)) {
            if (!this.prepared.has(id)) this.nearbyFacades.push(entry)
            continue
          }
          const b =
            this.prepared.get(id) ??
            architecture(
              g.sky[id][4],
              f,
              id,
              r,
              u,
              v,
              name,
              this.housing?.byIndex.get(id),
              this.game.deck(id),
              this.game.openings.get(id),
              this.game.rows?.byIndex.get(id),
            )
          this.prepared.delete(id)
          this.scene.add(b)
          this.details.set(id, b)
        }
    const proximity = (i: number) => Math.abs(g.sky[i][0] - x) + Math.abs(g.sky[i][1] - z)
    this.central.updateMalls(g, this.floor, this.details)
    this.shopfronts?.update(g, this.details)
    this.roofline.prepare(g, this.details, this.roofsByBlock, this.floor, this.inAisle)
    this.nearbyFacades.sort((a, b) => proximity(a[4]) - proximity(b[4]))
    const m = this.horizon
    const matrices = m.instanceMatrix.array
    let count = 0
    const panel = m.geometry.attributes.panel as T.InstancedBufferAttribute
    this.slots.fill(-1)
    this.horizonCells.begin()
    this.cut.clear()
    // Keep low-rise districts in view up to the fog. A separate short
    // range used to cut entire rows of terraces away in clear daylight.
    const lowRiseReach = Math.max(780, Math.min(1900, d * 22 + 650))
    const local = this.details.size > 0,
      exact = this.roofline.size > 0
    const occupied = this.custom
    const taken = g.taken.buildings
    const tiny = d > 350 ? d * 0.026 : 0
    const far = 9 * d * d
    const cache = this.horizonData
    cache.sync(this.relief, this.roofsByBlock)
    const { plan, y, finish } = cache
    const scale = this.relief?.mesh.visible ? this.relief.mesh.scale.y : 0
    scaleBridge(g).level(this.relief)
    g.nearby(x, z, this.inAisle ? 420 : Math.max(860, Math.min(1900, d * 27 + 680), d * 9), (i) => {
      if (taken[i] || occupied[i] || (local && this.details.has(i)) || (exact && this.roofline.owns(i)))
        return
      const k = i * 6,
        l = i * 2
      if (!finish[l]) cache.add(i)
      const u = plan[k],
        v = plan[k + 1],
        h = y[l]
      if (d < 175 && h < 34 && Math.max(Math.abs(x - u), Math.abs(z - v)) > lowRiseReach) return
      if (tiny && h < tiny && plan[k + 4] < tiny && (x - u) * (x - u) + (z - v) * (z - v) > far) return
      const ground = y[l + 1] * scale
      const width = plan[k + 2],
        depth = plan[k + 3],
        angle = plan[k + 5]
      const c = rotationC[angle],
        s = rotationS[angle],
        j = count * 16
      matrices[j] = width * c
      matrices[j + 1] = 0
      matrices[j + 2] = -width * s
      matrices[j + 3] = 0
      matrices[j + 4] = 0
      matrices[j + 5] = h + ground
      matrices[j + 6] = 0
      matrices[j + 7] = 0
      matrices[j + 8] = depth * s
      matrices[j + 9] = 0
      matrices[j + 10] = depth * c
      matrices[j + 11] = 0
      matrices[j + 12] = u
      matrices[j + 13] = (h + ground) * 0.5
      matrices[j + 14] = v
      matrices[j + 15] = 1
      this.horizonCells.record(
        i,
        u,
        v,
        h + ground,
        0.5 * (Math.abs(matrices[j]) + Math.abs(matrices[j + 8])) + 1,
        0.5 * (Math.abs(matrices[j + 2]) + Math.abs(matrices[j + 10])) + 1,
      )
      const tone = finish[l],
        bays = finish[l + 1]
      panel.setXYZW(count, tone & 1023, bays & 31, (bays >> 5) & 31, bays >> 10)
      tintInstance(m, count++, shades[tone >> 10])
    })
    m.count = count
    panel.clearUpdateRanges()
    if (count) panel.addUpdateRange(0, count * 4)
    panel.needsUpdate = true
    m.instanceMatrix.clearUpdateRanges()
    if (count) m.instanceMatrix.addUpdateRange(0, count * 16)
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) {
      m.instanceColor.clearUpdateRanges()
      if (count) m.instanceColor.addUpdateRange(0, count * 3)
      m.instanceColor.needsUpdate = true
    }
  }
  // Temporarily cut down only the roofs intersecting the sightline to the
  // durian. Keep the lower storeys for orientation and restore the instance
  // when the camera clears it. No shared geometry or collision data changes.
  cut = new Map<number, number>()
  obstacles: { item: Item; m: T.InstancedMesh; slot: number; bent?: boolean; stored?: T.Matrix4 }[] = []
  hidden = new T.Matrix4().makeScale(0, 0, 0)
  private bend = new Bending()
  private cutProps(cam: T.Vector3, target: T.Vector3, d: number) {
    const ax = cam.x - target.x,
      az = cam.z - target.z,
      dist = Math.hypot(ax, az) || 0.01,
      dx = ax / dist,
      dz = az / dist
    const bend = this.bend
    bend.begin(this.game)
    for (const o of this.obstacles) {
      const { item: s, m, slot } = o
      const x = s.x - target.x,
        z = s.z - target.z
      const f = x * dx + z * dz
      const edge = clamp(1 - f / dist, 0, 1) * d * 0.48
      const lean = bend.press(s)
      const h = target.y + (cam.y - target.y) * clamp(f / dist, 0, 1)
      const lateral = Math.abs(x * dz - z * dx)
      const k = s.k
      const w =
        (k === 40
          ? 0.085
          : k === 39
            ? 0.13
            : k === 17 || k === 18 || k === 65 || heritageRainTree(s)
              ? streetTreeWidth(s, h + edge)
              : k === 63
                ? (h + edge > blade(s.stop, s.idx).upper
                    ? blade(s.stop, s.idx).width * 0.5
                    : blade(s.stop, s.idx).post + 0.083) / s.s
                : k === 64
                  ? h + edge > 2.1
                    ? 0.144
                    : 0.055
                  : k === signal || k === crossing || k === beacon
                    ? h + edge > s.s * 0.68
                      ? s.timer
                        ? 0.219
                        : 0.125
                      : 0.046
                    : k === 20
                      ? 0.042
                      : k === 21
                        ? 0.446
                        : 0.31) * s.s
      // A railing and a bike can carry the durian. Their nominal length
      // isn't their height. Keep supports visible underneath the ball.
      const top =
        (k === 35
          ? 3.47
          : k === 41 || k === 13
            ? 1.05
            : ([12, 19, 21, 15, 16, 35].includes(k) ? 0.46 : 1) * s.s) + floorAt(s)
      const hide =
        !lean &&
        (passengerCar(k)
          ? f > -s.s &&
            f < dist + s.s &&
            lateral < s.s * 0.58 + d * 0.48 &&
            vehicleBlocksView(s, target.x, target.z, d, target.y - 0.537 * d - 0.065, cam)
          : k === 35
            ? f > -s.r &&
              f < dist + s.r &&
              lateral < s.r + d * 0.48 &&
              obscuresStop(
                s.platform?.[0] ?? 9,
                s.yaw,
                -x,
                -z,
                target.y - floorAt(s),
                ax,
                az,
                cam.y - target.y,
                d * 0.48,
              )
            : k === 41
              ? f > -1.5 &&
                f < dist + 1.5 &&
                lateral < 1.6 + d * 0.5 &&
                target.y - 0.39 * d < top &&
                crossesBox(
                  target.x,
                  target.z,
                  cam.x,
                  cam.z,
                  s.x,
                  s.z,
                  s.yaw,
                  (s.rail ?? s.s) * 1.02,
                  0.095,
                  d * 0.33,
                  Math.min(1, (top - target.y + 0.39 * d) / Math.max(0.01, cam.y - target.y + 0.39 * d)),
                )
              : f > 0 && f < dist + w && h - edge < top && lateral < edge + w)
      if (hide && (k === signal || k === crossing || k === beacon)) this.lamps.hidden.add(s.id)
      if (k === 35) {
        const plate = this.stopSigns.signs.get(s.id)
        if (plate) plate.visible = !hide
      }
      if (hide || lean) {
        if (!o.stored) {
          o.stored = new T.Matrix4()
          this.rows.original(m, slot, o.stored)
        } else if (hide && !o.bent) continue
        o.bent = !!lean
        const current = lean ? bend.transform(o.stored, lean, s) : this.hidden
        this.rows.set(m, slot, current)
        if (k === 63 || k === 76 || k === trailMarker) this.plates.setMatrix(s, current)
      } else if (o.stored) {
        this.rows.set(m, slot, o.stored)
        if (k === 63 || k === 76 || k === trailMarker) this.plates.setMatrix(s, o.stored)
        o.stored = undefined
        o.bent = false
      } else continue
    }
    bend.end()
  }
  cover(cam: T.Vector3, target: T.Vector3, d: number, shader = false) {
    const m = this.horizon,
      g = this.game
    this.hall.cover(g, cam)
    if (this.hoods.length) this.cutRoofs(cam, target, d)
    this.central.cover(cam, target, d, shader)
    this.shopfronts?.screen(cam, target, d)
    this.shopLife.update(g, this.details)
    if (this.railway.root.visible) this.railway.cover(cam, target, d)
    this.lamps.hidden.clear()
    if (d < 60) this.cutProps(cam, target, d)
    this.lamps.update(g)
    if (shader) return
    if (!this.cut.size && (d < 24 || d > 780 || g.sea)) return
    const dx = cam.x - target.x,
      dz = cam.z - target.z,
      dy = cam.y - target.y
    const dist = Math.hypot(dx, dz) || 0.01,
      ux = dx / dist,
      uz = dz / dist
    const next = new Map<number, number>()
    const set = (id: number, h: number) => {
      const i = this.slots[id]
      if (i < 0 || g.taken.buildings[id] || this.roofline.owns(id)) return
      const arr = m.instanceMatrix.array
      arr[i * 16 + 5] = h
      arr[i * 16 + 13] = h * 0.5
      m.instanceMatrix.addUpdateRange(i * 16, 16)
      m.instanceMatrix.needsUpdate = true
    }
    if (d >= 24 && d <= 780 && !g.sea) {
      g.nearby(target.x + 0.5 * dx, target.z + 0.5 * dz, dist * 0.5 + 190, (i) => {
        if (this.slots[i] < 0 || this.roofline.owns(i)) return
        const [x, z, w, b, h] = g.sky[i]
        const roof = h + (this.relief?.at(x, z) || 0)
        if (roof < target.y - 0.44 * d) return
        const ax = x - target.x,
          az = z - target.z
        const f = ax * ux + az * uz,
          r = Math.abs(ax * uz - az * ux)
        const half = (Math.abs(w * ux) + Math.abs(b * uz)) * 0.49
        if (
          f < -half ||
          f > dist + half ||
          r > (Math.abs(w * uz) + Math.abs(b * ux)) * 0.5 + d * 0.45 * clamp(1 - f / dist, 0, 1)
        )
          return
        const cap = Math.max(0.09, target.y + dy * clamp((f - half) / dist, 0, 1) - 0.52 * d)
        if (cap >= roof) return
        next.set(i, roof)
        set(i, cap)
      })
    }
    for (const [id, h] of this.cut) if (!next.has(id)) set(id, h)
    this.cut = next
  }
  removeBuilding(i: number) {
    if (malls.has(i)) this.central.hideMall(i)
    if (scaleBridge(this.game).offshore(this.game)) return
    this.roofline.remove(i)
    this.hideBox(i)
  }
  private hideBox = (i: number) => {
    const index = this.slots[i]
    if (index === undefined || index < 0) return
    this.horizon.setMatrixAt(index, this.hidden)
    this.horizon.instanceMatrix.addUpdateRange(index * 16, 16)
    this.horizon.instanceMatrix.needsUpdate = true
  }
  blobs = new T.InstancedMesh(
    new T.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x253443, transparent: true, opacity: 0.235, depthWrite: false }),
    1600,
  )
  private placeMoving(s: Item, floor: number) {
    const ob = this.sample
    ob.position.set(s.x, floor + (s.lift || 0), s.z)
    const thud = s.openedAt === undefined ? 1 : Math.min(1, (this.game.elapsed - s.openedAt) * 2.4)
    const tip = thud < 1 ? 0.34 * Math.sin(thud * 11) * (1 - thud) : 0
    if (tip) ob.position.y += 0.255 * Math.abs(tip)
    ob.rotation.set(s.toss?.spin || 0, s.yaw, tip)
    if (s.k === gasing) ob.rotation.set(0, s.yaw + this.game.streetTime * 4.8, 0.14)
    if (s.afloat !== undefined) {
      const q = (this.ripples ??= new FloatRipples(this.scene)).place(s, this.game)
      ob.position.x += q.x
      ob.position.y += q.y
      ob.position.z += q.z
      ob.rotation.set(q.tiltX, s.yaw, q.tiltZ)
    }
    if (s.skid) {
      const { x, z, angle } = s.skid
      // A tilt about the wheel on the far side raises the near wheel.
      // Compound in world space so the lean always follows the blow.
      this.leanAxis.set(z, 0, -x)
      ob.quaternion.premultiply(this.tipping.setFromAxisAngle(this.leanAxis, angle))
      const reach = s.k === 8 ? 0.423 : s.k === 7 ? 0.399 : s.k === 13 ? 0.206 : 0.282
      ob.position.y += s.s * reach * Math.abs(Math.sin(angle))
    }
    ob.scale.setScalar(s.s)
    ob.updateMatrix()
  }
  updateProps() {
    this.ripples?.begin()
    this.movingProps.length = 0
    this.deliveryRevision = this.game.delivery.revision
    this.shiftRevision = this.game.shunt.revision
    const blobs = this.blobs
    if (!blobs.parent) {
      blobs.frustumCulled = false
      this.scene.add(blobs)
    }
    blobs.count = 0
    const g = this.game,
      d = g.visual,
      ob = this.sample
    for (const m of this.props.values()) m.count = 0
    this.plates.begin(d)
    this.woodland?.begin()
    if (!this.indoor) this.woodland?.grass(g.x, g.z, d)
    this.stopSigns.begin()
    this.obstacles.length = 0
    this.hoods.length = 0
    if (this.roofs) this.roofs.count = 0
    const exiting = this.indoor && hallLocal(g.x, g.z).u >= 20
    // On the early streets by the market, contact still takes items below the size cutoff.
    const tinyRange =
      !this.indoor && !g.outing && !g.spotting && !g.trial && !g.sea && d < 14 &&
      Math.hypot(g.x - start.x, g.z - start.z) < 300
        ? Math.max(12, d * 2)
        : 0
    const minSize = d * 0.02
    for (const s of g.items) {
      if (s.crown) {
        if (!this.indoor && !g.taken.has(s.id))
          this.woodland?.draw(s, Math.hypot(s.x - g.x, s.z - g.z), d, this.obstacles)
        continue
      }
      if (
        s.motion ||
        s === g.service.dish ||
        s === g.service.lime ||
        isMatchBall(s.k) ||
        (!!s.indoor !== this.indoor && (!exiting || (s.s < 0.4 && !(d < 3.8 && s.id.startsWith('produce/')))))
      )
        continue
      const tiny =
        tinyRange > 0 && s.k >= 0 && s.s < 0.2 && !s.lift && !s.toss && !s.skid &&
        s.afloat === undefined && s !== g.wild.fruit &&
        near(g.x, g.z, s.x, s.z, tinyRange)
      const rescued = tiny && s.s < minSize
      if (
        (s.s < 0.6 && Math.hypot(g.x - s.x, g.z - s.z) > Math.max(12, d * 4) && s.id.startsWith('a')) ||
        (s.s < minSize && !rescued) ||
        !near(
          g.x,
          g.z,
          s.x,
          s.z,
          Math.max(s.k === 40 || s.k === 41 ? 110 : s.s > 2 ? 145 : s.s > 0.39 ? 42 : 18, d * 7),
        ) ||
        g.taken.has(s.id) ||
        (s.table && g.taken.has(s.table))
      )
        continue
      // A drink under 20 screen pixels keeps its lid and straw, but not
      // every ice cube. Use the full model for the inventory and husk.
      const car = passengerCar(s.k)
      const coarse = s.indoor
        ? Math.max(Math.hypot(s.x - g.x, s.z - g.z), 2.38 * d) > Math.max(s.s * 18, 3.18)
        : rescued || Math.max(Math.abs(s.x - g.x), Math.abs(s.z - g.z), d * 2) >
          Math.max(
            s.s *
              ([17, 18, 62, 65].includes(s.k)
                ? 5
                : car
                  ? 5
                  : [13, 19, 21].includes(s.k)
                    ? 7
                    : s.k >= 70
                      ? 10
                      : 18),
            9,
          )
      const pad = s.platform?.[0] ?? 9
      const board = s.k === 63 ? blade(s.stop, s.idx) : undefined
      const trim = car ? bodyVariant(s.k, s.id) : 0
      const panel = railStyle(s)
      const rain = heritageRainTree(s)
      // Keep distant models separate from full-resolution kinds above 99.
      const key =
        s.openedAt !== undefined
          ? -5100
          : car
            ? 1100 + 8 * s.k + trim + (coarse ? 4 : 0)
            : board
              ? -2000 - board.shape - (coarse ? 16 : 0)
              : s.k === 35
                ? -1000 - pad - (coarse ? 100 : 0)
                : !coarse && (s.k === signal || s.k === crossing || s.k === beacon) && (s.timer || s.school)
                  ? 600 + s.k * 4 + (s.timer ? 2 : 0) + (s.school ? 1 : 0)
                  : s.sign !== undefined
                    ? 200 + s.sign
                    : panel
                      ? -5250 - panel - (coarse ? 2 : 0)
                      : rain
                        ? coarse
                          ? -5401
                          : -5400
                        : s.k + (coarse ? 3000 : 0)
      let m = this.props.get(key)
      if (!m) {
        m =
          s.sign !== undefined
            ? new T.InstancedMesh(signGeometry(s.sign), this.signInk, 16)
            : new T.InstancedMesh(
                car
                  ? roadModel(s.k, trim, coarse)
                  : s.openedAt !== undefined
                    ? openBox()
                    : s.k === 72 && !coarse
                      ? slideSection(false)
                      : s.k === 76
                        ? yardModel(76, coarse)
                        : s.k === 35
                          ? shelter(pad, coarse)
                          : board
                            ? streetBlade(board, coarse)
                            : s.k === signal || s.k === crossing || s.k === beacon
                              ? poleModel(s.k, false, s.timer, s.school, coarse)
                              : panel
                                ? marinaRail(panel, coarse)
                                : rain
                                  ? oldRainTree(coarse)
                                  : coarse
                                    ? smallModel(s.k)
                                    : model(s.k),
                mat,
                // Start small for a sign or one of many small food models.
                // Far trees and lamps are the only common high-count batches.
                coarse && (s.k === 18 || s.k === 20 || s.k === 41)
                  ? 256
                  : car || board || s.k === 35
                    ? 8
                    : 32,
              )
        m.count = 0
        m.castShadow = !coarse
        m.receiveShadow = true
        m.frustumCulled = false
        this.scene.add(m)
        this.props.set(key, m)
        if ([72, 74, 75, 81, 84, 85, 86].includes(s.k)) {
          m.userData.openFrame = true
          this.openFrames.push(m)
        }
      }
      if (m.count >= m.instanceMatrix.count) growInstances(m)
      const floor = floorAt(s)
      if ((s.k === 63 || s.k === 76 || s.k === trailMarker) && d < 24 && near(s.x, s.z, g.x, g.z, 72))
        this.plates.show(s, floor)
      if (s.k === 35 && d < 58 && near(s.x, s.z, g.x, g.z, 101)) this.stopSigns.show(s, floor)
      if (
        s.afloat !== undefined ||
        s === g.wild.fruit ||
        (s.k === gasing && !coarse) ||
        s.skid ||
        s.toss ||
        (s.openedAt !== undefined && g.elapsed - s.openedAt < 0.42)
      ) {
        this.movingProps.push({ item: s, m, slot: m.count })
        this.placeMoving(s, floor)
      } else {
        ob.position.set(s.x, floor + (s.lift || 0), s.z)
        ob.rotation.set(0, s.yaw, 0)
        if (s.rail !== undefined) ob.scale.set(s.rail, 2.6, 2.6)
        // Keep the ground pivot and authored yaw; enlarge only the render instance.
        else ob.scale.setScalar(tiny ? Math.max(s.s, d * 0.05) : s.s)
        ob.updateMatrix()
        if (d < 60 && !m.userData.openFrame && s.s > d * 0.37 && near(s.x, s.z, g.x, g.z, 12 + d * 10 + s.s))
          this.obstacles.push({ m, item: s, slot: m.count })
      }
      m.setMatrixAt(m.count++, ob.matrix)
      if (s.k === 72 && !coarse) {
        if (!this.roofs) {
          this.roofs = new T.InstancedMesh(slideSection(true), mat, 256)
          this.roofs.count = 0
          this.roofs.castShadow = this.roofs.receiveShadow = true
          this.roofs.frustumCulled = false
          this.scene.add(this.roofs)
        }
        if (this.roofs.count >= this.roofs.instanceMatrix.count) growInstances(this.roofs)
        this.hoods.push({ item: s, slot: this.roofs.count })
        this.roofs.setMatrixAt(this.roofs.count++, ob.matrix)
      }
      if (
        s.k !== 41 &&
        s.k !== signal &&
        s.k !== crossing &&
        s.k !== beacon &&
        !coarse &&
        (!s.lift || s === g.wild.fruit) &&
        blobs.count < 1600 &&
        d < 95
      ) {
        ob.rotation.set(0, s.yaw, 0)
        const vehicle = car || [13, 19, 21].includes(s.k),
          shade = [17, 18, 65].includes(s.k)
        ob.position.set(
          s.x + s.s * (shade ? 0.205 : 0.08),
          floor + 0.002,
          s.z + s.s * (shade ? 0.105 : 0.041),
        )
        ob.scale.set(
          s.s * (vehicle ? 1.15 : shade ? 0.79 : 1.02),
          1,
          s.s * (vehicle ? 0.53 : shade ? 0.621 : 0.77),
        )
        ob.updateMatrix()
        if (s.skid || s === g.wild.fruit) this.movingProps.at(-1)!.shadow = blobs.count
        blobs.setMatrixAt(blobs.count++, ob.matrix)
      }
    }
    this.rows.begin()
    this.woodland?.finish(this.rows)
    this.ripples?.end()
    this.rows.record(blobs)
    if (this.roofs) {
      this.roofs.visible = !!this.roofs.count
      if (this.roofs.visible) {
        uploadInstances(this.roofs)
        this.rows.record(this.roofs)
      }
    }
    this.plates.finish(g.x, g.z)
    this.stopSigns.finish()
    uploadInstances(blobs)
    blobs.visible = blobs.count > 0
    for (const m of this.props.values()) {
      uploadInstances(m)
      m.visible = !!m.count
      this.rows.record(m)
    }
  }
}
