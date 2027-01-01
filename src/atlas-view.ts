import { walkways } from './bay-paths'
import { parkVisits, parkPitch } from './parks'
import { walkNames, walks, type WalkName } from './walks'
import { teaWays, rowViews, teaPitch } from './row-visits'
import { blockId, flatName, type Flat } from './housing'
import { ionVisit } from './orchard'
import { malls } from './malls'
import { blade } from './street-name'
import { cornerId, type Corner } from './corners'
import { heritage, heritageHeight, neighbourhood } from './heritage'
import { clamp } from './geo'
import type { Chunk } from './game'
import type { Item } from './items'
import { load } from './map-loader'
import { landingPlace, downtownItems, stationVisits } from './visits'
import { distanceLabel } from './finds'
import { requirement, format, spots, type Game } from './game'
import type { IslandMap } from './map'
import { expressPin, minimumRoadWidth, safeStreet } from './road-directory'
import { drawPaths, drawExpressways } from './radar'
import { start } from './market'

const signAreas = new WeakMap<Corner, string>()
const govt = 'https://data.gov.sg/datasets/'
const signSource = govt + 'd_bbf0132c7290d6838f82003972d933d5/view'
const taxiSource = govt + 'd_fa1896e73ded89dd513788d501d45033/view'
type Kind =
  | 'district'
  | 'food'
  | 'landmark'
  | 'island'
  | 'stop'
  | 'rail'
  | 'tower'
  | 'mall'
  | 'tree'
  | 'monument'
  | 'sign'
  | 'terrace'
  | 'park'
  | 'walk'
  | 'shop'
  | 'block'
  | 'road'
export type Destination = {
  name: string
  x: number
  z: number
  kind: Kind
  route?: number
  walk?: WalkName
  roadKey?: string
  ramp?: number
  metres?: number
  pitch?: number
  arcade?: boolean
  id?: string
  note?: string
  source?: string
  yaw?: number
  words?: string
  landing?: [number, number]
  code?: string
  locked?: boolean
  item?: Item // A suggested pickup, which can leave the world as the durian grows.
}
export function blockDestination(flat: Flat, g: Game): Destination | undefined {
  const [i, , , postal, levels, year, x, z, bx, bz, outward] = flat
  const id = blockId(i)
  const site = id.startsWith('b') ? undefined : g.special.find((t) => t.id === id)
  if (!site && (g.omitted.has(i) || !g.sky[i])) return
  const size = site?.s ?? g.buildingSize(i)
  const collected = g.taken.has(id)
  return {
    name: flatName(flat),
    x,
    z,
    id: collected ? undefined : id,
    kind: 'block',
    note: [
      postal,
      levels + ' storeys',
      String(year),
      ...(flat[11] ? ['Open void deck up to 2.5 m'] : []),
      collected ? 'Collected' : 'Collect at ' + requirement(4 * size),
    ].join(' · '),
    landing: [bx, bz],
    yaw: -outward,
    source: 'https://data.gov.sg/datasets/d_17f5382f26140b1fdae0ba2ef6239d2f/view',
  }
}

type Point = { x: number; y: number }
type Rect = Point & { w: number; h: number }
type Pin = { t: Destination; c: Point }
const districtOrder = [0, 19, 23, 15, 27, 28, 4, 13, 3, 9, 31, 16, 25, 18, 1, 2, 6, 10, 14, 26, 29]
const ink = '#163649',
  paper = '#fffdf0'
const colors: Record<Kind, string> = {
  district: ink,
  food: '#e66731',
  island: '#ffd732',
  stop: '#216396',
  landmark: '#018575',
  tower: '#027465',
  mall: '#984869',
  rail: '#a44379',
  tree: '#3f842b',
  monument: '#954027',
  terrace: '#0e7972',
  park: '#21804a',
  walk: '#8a4724',
  shop: '#8754ae',
  block: '#c34935',
  sign: '#067352',
  road: '#086b53',
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const contains = (r: Rect, p: Point) => p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h
function destinations(g: Game): Destination[] {
  if (g.sea)
    return g.islands
      .filter((i) => !g.taken.has(i.id))
      .map((i) => {
        const { x, z, name, id, s } = i
        const locked = !g.eligible(i)
        return {
          name,
          x,
          z,
          id,
          kind: 'island',
          locked,
          note:
            distanceLabel(s) +
            ' across · ' +
            (locked
              ? 'Collect at ' + distanceLabel(4 * s) + (id === 'i0' ? ' after all 21 islands' : '')
              : 'Ready to collect'),
        }
      })
  const places: Destination[] = spots.map(([name, x, z]) => ({ x, z, name, kind: 'district' }))
  const all = new Set(districtOrder)
  const order = [...districtOrder, ...places.map((_, i) => i).filter((i) => !all.has(i))]
  const pins = order.map((i) => places[i])
  for (const l of g.special.slice(3)) {
    if (l.name === ionVisit.name) {
      const collected = g.taken.has(l.id)
      pins.push({
        ...ionVisit,
        kind: 'mall',
        x: l.x,
        z: l.z,
        id: collected ? undefined : l.id,
        note: 'Shopping · ' + (collected ? 'Collected' : 'Collect at ' + requirement(l.s * 4)),
      })
      continue
    }
    if (g.taken.has(l.id)) continue
    pins.push({
      name: l.name,
      kind: 'landmark',
      x: l.x,
      z: l.z,
      id: l.id,
      note: 'Collect at ' + requirement(l.s * 4),
      landing: landingPlace(l),
    })
  }
  for (const [x, z, name, count] of g.traffic?.data.centres ?? []) {
    const home = name === 'Tiong Bahru Market'
    pins.push({
      x,
      z,
      name,
      kind: 'food',
      note: count + ' cooked food stalls',
      landing: home ? [start.x, start.z] : [x, z],
    })
  }
  for (const t of [...downtownItems(g), ...(g.mrt ? stationVisits(g.mrt) : [])]) {
    if (g.taken.has(t.id) || (t.k === -1 && !g.sky[t.idx!])) continue
    const name = ('code' in t ? t.code + ' · ' : '') + t.name
    pins.push({
      name,
      x: t.x,
      z: t.z,
      id: t.id,
      kind: t.k === -1 ? 'tower' : 'rail',
      note: 'Collect at ' + requirement(t.s * 4),
      landing: landingPlace(t),
    })
  }
  for (const m of malls.values()) {
    if (!g.sky[m.index]) continue
    const { x, z, name, landing, yaw, words } = m,
      id = 'b' + m.index
    const taken = g.taken.has(id)
    pins.push({
      x,
      z,
      name,
      kind: 'mall',
      landing,
      yaw,
      words,
      id: taken ? undefined : id,
      note: 'Shopping · ' + (taken ? 'Collected' : 'Collect at ' + requirement(g.buildingSize(m.index) * 4)),
    })
  }
  const aliases: Record<WalkName, string> = {
    macritchie: 'long tailed macaques monkeys prunus petai reservoir nature trail mac ritchie',
    cats: 'tiong bahru market ginger calico tuxedo silver tabby seal point',
    orchard: 'paragon crowds people shoppers pedestrians',
    dogs: 'corgi singapore special dogs park bishan ang mo kio',
    birds: 'birds myna mynah pigeons',
    chickens: 'chickens roosters hens',
    otters: 'otters marina bay helix bridge',
    siloso: 'sentosa beach lagoon swimming swim ring sandcastle parasol ghost crab shell spade ball pail',
    tekong: 'bmtc basic military training centre army camp book out ferry mess tray field bottle kitbag bunk',
    merlion: 'merlion park souvenirs cameras postcard keyring cub fountain one fullerton',
    dragon: 'dragon playground gasing spinning top kuti-kuti zero point rope rubber bands chapteh five stones',
    satay: 'boon tat street sugarcane juice ketupat peanut sauce satay sticks cart food tray',
  }
  for (const walk of walkNames) {
    const { title, area, task, start, pitch } = walks[walk]
    const { x, z, yaw } = start
    pins.push({
      name: walk === 'macritchie' ? 'MacRitchie Nature Trail' : title,
      walk,
      kind: 'walk',
      x,
      z,
      yaw,
      pitch,
      words: (title + ' ' + area + ' ' + aliases[walk]).toLowerCase(),
      note: area + ' · ' + task,
      landing: [x, z],
    })
  }
  for (const { name, x, z, yaw, words } of parkVisits) {
    pins.push({
      name,
      x,
      z,
      yaw,
      words,
      kind: 'park',
      pitch: parkPitch,
      note: 'Park path · ' + (neighbourhood(x, z)?.area ?? 'Singapore'),
      source: govt + 'd_306cc1018cb733346681883ee6d73054/view',
      landing: [x, z],
    })
  }
  for (const p of heritage) {
    const collected = p.id && g.taken.has(p.id)
    const note =
      p.kind === 'tree'
        ? p.note + ' · ' + (collected ? 'Collected' : 'Collect at ' + requirement(heritageHeight * 4))
        : 'National monument · ' + p.note
    pins.push({
      name: p.name,
      kind: p.kind,
      x: p.x,
      z: p.z,
      id: p.id,
      note,
      words: p.text,
      landing: p.approach,
      source: p.url,
      yaw: p.yaw,
    })
  }
  return pins
}

// North stays up at every scale. Work in canvas pixels so the hit area,
// lettering and scale bar remain aligned on high-density phones.
export class AtlasView {
  private context: CanvasRenderingContext2D
  private cx = -1200
  private cz = -3960
  private zoom = 1
  private tiles = new Map<string, Chunk>()
  private pending = new Set<string>()
  private cooldown = new Map<string, number>()
  private tileTimer?: ReturnType<typeof setTimeout>
  private visibleTiles() {
    const { width, height } = this.canvas,
      x = (width * 0.5) / this.k + 100,
      z = (height * 0.5) / this.k + 100
    const keys: string[] = []
    for (let i = Math.floor((this.cx - x) / 2048); i <= Math.floor((this.cx + x) / 2048); i++)
      for (let j = Math.floor((this.cz - z) / 2048); j <= Math.floor((this.cz + z) / 2048); j++) {
        const key = i + '_' + j
        if (this.map.data.chunks.includes(key)) keys.push(key)
      }
    return keys
  }
  // Zooming in on a street across town should show its buildings even
  // while the player remains at the market. Keep these read-only tiles
  // separate from simulation, traffic, pickups and the main streaming set.
  private survey(keys: string[]) {
    const needed = keys.filter(
      (key) =>
        !this.tiles.has(key) &&
        !this.map.chunks.has(key) &&
        !this.pending.has(key) &&
        (this.cooldown.get(key) ?? 0) < performance.now(),
    )
    if (!needed.length) return
    this.tileTimer = setTimeout(() => {
      if (!this.canvas.isConnected) return
      for (const key of needed) {
        if (this.pending.size >= 4) return
        if (this.map.chunks.has(key)) continue
        this.pending.add(key)
        void load<Chunk>(key)
          .then((tile) => {
            if (!this.canvas.isConnected) return
            walkways(key, tile.r)
            this.tiles.set(key, tile)
            if (this.tiles.size > 10) this.tiles.delete(this.tiles.keys().next().value!)
          })
          .catch(() => {
            // A missing optional tile leaves the road map intact.
            this.cooldown.set(key, performance.now() + 15000)
          })
          .finally(() => {
            this.pending.delete(key)
            if (this.canvas.isConnected) this.invalidate()
          })
      }
    }, 115)
  }
  private roadFocus = false
  focusRoads(value: boolean) {
    if (this.roadFocus === value) return
    this.roadFocus = value
    this.select()
  }
  private anchors: Destination[]
  private hits: Pin[] = []
  private captions: { r: Rect; t: Destination; rotated?: { c: Point; a: number; width: number } }[] = []
  private chosen?: Destination
  private touches = new Map<number, Point>()
  private down?: Point
  private moved = false
  private queued = false
  constructor(
    private map: IslandMap,
    private canvas: HTMLCanvasElement,
    private change: (t: Destination | undefined) => void,
  ) {
    this.context = canvas.getContext('2d')!
    this.anchors = destinations(map.game)
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId)
      const p = this.from(e)
      if (!this.touches.size) {
        this.down = p
        this.moved = false
      } else this.moved = true
      this.touches.set(e.pointerId, p)
    }
    canvas.onpointermove = (e) => {
      const from = this.touches.get(e.pointerId)
      if (!from) return
      const to = this.from(e)
      this.touches.set(e.pointerId, to)
      if (!this.moved && this.down && distance(this.down, to) < 10) return
      this.moved = true
      const second = Array.from(this.touches.keys()).find((id) => id !== e.pointerId)
      if (second !== undefined) {
        const b = this.touches.get(second)!
        this.scale(distance(to, b) / Math.max(1, distance(from, b)), b)
      } else this.pan(from.x - to.x, from.y - to.y)
    }
    canvas.onpointerup = (e) => {
      if (this.touches.has(e.pointerId) && !this.moved) this.pick(this.from(e))
      this.touches.delete(e.pointerId)
    }
    canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
      this.touches.delete(e.pointerId)
    }
    canvas.onwheel = (e) => {
      e.preventDefault()
      this.scale(Math.exp(-e.deltaY * 0.0026), this.from(e))
    }
    canvas.onkeydown = (e) => {
      switch (e.code) {
        case 'ArrowUp':
          this.pan(0, -103)
          break
        case 'ArrowDown':
          this.pan(0, 103)
          break
        case 'ArrowLeft':
          this.pan(-103, 0)
          break
        case 'ArrowRight':
          this.pan(103, 0)
          break
        case 'Equal':
          this.scale(2)
          break
        case 'Minus':
          this.scale(0.5)
          break
        case 'Home':
          this.home()
          break
        case 'Enter':
          this.pick(this.middle)
          break
        default:
          return
      }
      e.preventDefault()
    }
    this.draw()
  }
  private get middle() {
    return { x: this.canvas.width / 2, y: this.canvas.height / 2 }
  }
  private get k() {
    return (this.canvas.width * this.zoom) / 57000
  }
  private from(e: MouseEvent) {
    const r = this.canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - r.left) * this.canvas.width) / r.width,
      y: ((e.clientY - r.top) * this.canvas.height) / r.height,
    }
  }
  private at(x: number, z: number) {
    return { x: this.middle.x + (x - this.cx) * this.k, y: this.middle.y + (z - this.cz) * this.k }
  }
  home() {
    this.cx = -1200
    this.cz = -3960
    this.zoom = 1
    this.select()
  }
  here() {
    const g = this.map.game
    this.cx = g.x
    this.cz = g.z
    this.zoom = g.sea ? 1.72 : clamp(3800 / g.d, 2, 32)
    this.select()
  }
  search(query: string, kind: string) {
    const words = query.trim().toLowerCase().split(/\s+/)
    const { game: g } = this.map
    if (kind === 'road') return g.sea ? [] : this.map.roads.search(query)
    const matches = (s: string) => words.every((w) => s.includes(w))
    const found = this.anchors.filter(
      (t) =>
        (kind === 'all' || kind === t.kind || (kind === 'landmark' && t.name === ionVisit.name)) &&
        matches(t.words ?? t.name.toLowerCase()),
    )
    if (!g.sea && g.rows && (kind === 'terrace' || (kind === 'all' && query.trim().length >= 2))) {
      for (const v of rowViews) {
        if (matches((v.name + ' shophouses painted terraces').toLowerCase()))
          found.push({ ...v, kind: 'terrace', landing: [v.x, v.z], note: 'Painted terraces · Street view' })
      }
      for (const [name, x, z, yaw, id] of teaWays) {
        const h = g.rows.byIndex.get(id)
        if (!h || !matches((name + ' ' + h.district + ' shophouses five-foot way kueh').toLowerCase()))
          continue
        found.push({
          kind: 'terrace',
          name,
          x,
          z,
          yaw,
          landing: [x, z],
          arcade: true,
          pitch: teaPitch,
          note: 'Five-foot way · ' + (g.taken.buildings[id] ? 'Already rolled up' : 'Kueh trail'),
        })
      }
    }
    if ((kind === 'sign' || (query.trim().length >= 2 && kind === 'all')) && g.corners) {
      // Keep one result per street, with the nearest legible sign.
      const closest = new Map<string, Destination>()
      for (const t of g.corners.signs) {
        const [k, x, z, , size, street, style, bx, bz] = t
        if (!street || bx === undefined || bz === undefined) continue
        let area = signAreas.get(t)
        if (area === undefined) {
          area = neighbourhood(x, z)?.title ?? ''
          signAreas.set(t, area)
        }
        const taxi = k === 64
        const name = taxi ? street + ' · ' + (g.traffic?.nearest(x, z, 36) || area) : street
        const kindName = taxi ? 'Taxi sign' : style ? 'Heritage sign' : 'Street sign'
        if (
          !matches(
            (
              name +
              ' ' +
              kindName +
              ' ' +
              area +
              ' ' +
              (taxi ? '' : blade(street, style).name)
            ).toLowerCase(),
          )
        )
          continue
        const old = closest.get(name)
        if (old && Math.hypot(old.x - g.x, old.z - g.z) <= Math.hypot(x - g.x, z - g.z)) continue
        const id = cornerId(k, x, z)
        const mapped = g.corners.supplemental.has(t)
        closest.set(name, {
          x,
          z,
          name,
          id,
          kind: 'sign',
          landing: [bx, bz],
          pitch: -0.05,
          note:
            kindName +
            (mapped && !taxi ? ' · Estimated label' : '') +
            ' · ' +
            area +
            ' · ' +
            (g.taken.has(id) ? 'Collected' : 'Collect at ' + requirement(size * 4)),
          yaw: Math.atan2(x - bx, bz - z),
          source: mapped ? (taxi ? taxiSource : signSource) : 'https://singaride.com/map-data/',
        })
      }
      found.push(...closest.values())
    }
    if ((kind === 'shop' || (query.trim().length >= 2 && kind === 'all')) && g.shops) {
      for (const [id, x, z, yaw, , name, style, num, gap] of g.shops.rows) {
        if (g.omitted.has(id) || g.taken.buildings[id] || gap < 2.4) continue
        if (!matches(name.toLowerCase() + ' ' + style)) continue
        const dist = Math.min(5.15, gap - 0.54)
        found.push({
          x,
          z,
          name,
          kind: 'shop',
          note: neighbourhood(x, z)?.title ?? 'Shopfront',
          landing: [x + Math.sin(yaw) * dist, z + Math.cos(yaw) * dist],
          yaw: -yaw,
          source: 'https://www.openstreetmap.org/node/' + num,
        })
      }
    }
    const homes = this.map.housing
    if (
      homes &&
      !g.sea &&
      (kind === 'block' ||
        kind === 'deck' ||
        (kind === 'all' && query.trim().length >= 2 && !/^\d{1,4}$/.test(query.trim())))
    ) {
      for (const flat of homes.matches(query)) {
        if (kind === 'deck' && (!flat[11] || g.taken.buildings[flat[0]])) continue
        const t = blockDestination(flat, g)
        if (t) found.push(t)
      }
    }
    const exactName = query.trim().toLowerCase()
    found.sort(
      (a, b) =>
        Number(b.name.toLowerCase() === exactName) - Number(a.name.toLowerCase() === exactName) ||
        Math.hypot(g.x - a.x, g.z - a.z) - Math.hypot(g.x - b.x, g.z - b.z),
    )
    if (!g.sea && kind === 'all' && query.trim().length >= 2 && !/^\d+$/.test(query.trim())) {
      const roads = this.map.roads
      const exact = roads.find(query)
      if (exact) found.unshift(exact)
      const more = roads.search(query).filter((t) => t !== exact)
      if (exact?.route !== undefined) found.splice(1, 0, ...more)
      else found.push(...more)
    }
    return found
  }
  locate(t: Destination) {
    this.cx = t.x
    this.cz = t.z
    this.zoom =
      t.kind === 'road'
        ? t.route !== undefined
          ? t.ramp !== undefined
            ? 24
            : 15
          : 43
        : t.kind === 'district'
          ? 8
          : t.kind === 'sign' || t.kind === 'shop' || t.kind === 'block' || t.kind === 'tree'
            ? 60
            : 35
    this.select(t)
  }
  showIsland(id: string) {
    const chosen = this.anchors.find((t) => t.id === id)
    if (!chosen) return
    this.cx = chosen.x
    this.cz = chosen.z
    this.zoom = clamp(3900 / Math.max(1, this.map.game.islands.find((t) => t.id === id)?.s ?? 1), 1.5, 8)
    this.select(chosen)
  }
  private pan(x: number, y: number) {
    this.cx += x / this.k
    this.cz += y / this.k
    this.invalidate()
  }
  scale(factor: number, focus = this.middle) {
    const before = this.k
    this.zoom = clamp(this.zoom * factor, 1, 80)
    if (this.zoom === 1) {
      this.home()
      return
    }
    this.cx += (focus.x - this.middle.x) * (1 / before - 1 / this.k)
    this.cz += (focus.y - this.middle.y) * (1 / before - 1 / this.k)
    this.invalidate()
  }
  private invalidate() {
    this.cx = clamp(this.cx, -29800, 27500)
    this.cz = clamp(this.cz, -21900, 15000)
    if (this.queued) return
    this.queued = true
    requestAnimationFrame(() => {
      this.queued = false
      if (this.canvas.isConnected) this.draw()
    })
  }
  private select(t?: Destination) {
    this.chosen = t
    this.change(t)
    this.invalidate()
  }
  private pick(point: Point) {
    let near: Pin | undefined,
      range = 34
    for (const hit of this.hits) {
      const d = distance(point, hit.c)
      if (d < range) {
        near = hit
        range = d
      }
    }
    for (const { r, t, rotated } of this.captions) {
      if (!contains(r, point)) continue
      if (rotated) {
        const { c, a, width } = rotated,
          dx = point.x - c.x,
          dz = point.y - c.y
        // Don't give a diagonal label the whole rectangle around it.
        if (
          Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) > width * 0.5 + 4 ||
          Math.abs(dz * Math.cos(a) - dx * Math.sin(a)) > 14
        )
          continue
      }
      this.select(t)
      return
    }
    if (near) {
      this.select(near.t)
      return
    }
    const { game: g } = this.map
    if (!g.sea && g.traffic) {
      const spot = this.map.roads.pick(
        this.cx + (point.x - this.middle.x) / this.k,
        this.cz + (point.y - this.middle.y) / this.k,
        this.k,
        this.zoom,
        this.roadFocus || this.chosen?.kind === 'road',
      )
      if (spot) {
        this.select(spot)
        return
      }
    }
    this.cx += (point.x - this.middle.x) / this.k
    this.cz += (point.y - this.middle.y) / this.k
    this.zoom = Math.min(80, this.zoom * 2.4)
    this.select()
  }
  private base() {
    clearTimeout(this.tileTimer)
    const p = this.context,
      { width: w, height: h } = this.canvas,
      { game: g, data } = this.map,
      k = this.k
    const x = this.cx,
      z = this.cz
    const path = drawPaths(p, x, z, (w * 0.51) / k)
    p.fillStyle = '#84dcec'
    p.fillRect(0, 0, w, h)
    p.save()
    p.translate(w * 0.5, h * 0.5)
    p.scale(k, k)
    p.translate(-x, -z)
    p.lineJoin = 'round'
    p.lineCap = 'round'
    data.land.forEach((r, i) => {
      if (g.sea && g.taken.has('i' + i)) return
      path(r, '#b6eff0', 10 / k)
      path(r, '#e1edac')
    })
    if (!g.sea) {
      for (const r of data.green) path(r, '#a4d57e')
      for (const r of data.water) path(r, '#77cfdf')
      // Ignore minor streets at island scale. At the closest scale
      // include the active road's surrounding blocks and minor streets.
      if (this.zoom > 16) {
        const keys = this.visibleTiles()
        this.survey(keys)
        for (const key of keys) {
          const c = this.map.chunks.get(key) ?? this.tiles.get(key)
          if (!c) continue
          for (const [, , , r, id] of c.b)
            if (!g.taken.buildings[id] && !g.omitted.has(id)) path(r, '#d3cfaa')
          for (const road of c.r) path(road[2], road.foot ? '#efcda5' : '#fffae4', Math.max(road[0], 2 / k))
        }
        for (const site of g.special)
          if (site.points && !g.taken.has(site.id)) path(site.points.flat(), '#e3b491')
      }
      const special = this.chosen?.kind === 'road' ? this.chosen : undefined
      for (const [name, width, , r] of g.traffic?.data.roads ?? []) {
        if (width < minimumRoadWidth(this.zoom)) continue
        path(r, '#fff9df', Math.max(width, (width > 9 ? 2.7 : 1.64) / k))
      }
      if (g.express) {
        if (this.zoom >= 1.9 || this.roadFocus)
          for (const [, tunnel, line] of g.express.data.arteries)
            if (!tunnel) path(line, '#fff7cd', Math.max(6, 3.1 / k))
        drawExpressways(p, path, g.express, k, special?.route, false, special?.ramp)
      }
      if (special && special.route === undefined) {
        for (const [name, width, , r] of g.traffic?.data.roads ?? [])
          if (r.length && name === special.name) path(r, '#098666', Math.max(width, 5 / k))
        for (const [name, , line] of g.express?.data.arteries ?? [])
          if (name === special.name) path(line, '#098666', Math.max(6, 5 / k))
      }
    }
    p.restore()
  }
  draw() {
    const p = this.context,
      w = this.canvas.width,
      h = this.canvas.height,
      g = this.map.game
    this.hits.length = this.captions.length = 0
    this.base()
    const pins = this.anchors.slice()
    if (
      this.chosen?.kind === 'road' ||
      this.chosen?.kind === 'sign' ||
      this.chosen?.kind === 'terrace' ||
      this.chosen?.kind === 'shop' ||
      this.chosen?.kind === 'block'
    )
      pins.push(this.chosen)
    const focus = this.roadFocus || this.chosen?.kind === 'road'
    if (!g.sea && this.zoom >= (focus ? 28 : 10) && g.traffic) {
      for (const [x, z, code, name] of g.traffic.stopsAround(this.cx, this.cz, (w * 0.53) / this.k)) {
        pins.push({ x, z, name, code, note: 'Bus stop ' + code, kind: 'stop' })
      }
    }
    const you = this.at(g.x, g.z)
    const taken: Rect[] = [
      { x: you.x - 23, y: you.y - 23, w: 46, h: 46 },
      { x: 12, y: h - 69, w: 209, h: 61 },
      { x: w - 74, y: 6, w: 67, h: 88 },
    ]
    if (this.chosen) {
      const { x, y } = this.at(this.chosen.x, this.chosen.z)
      taken.push({ x: x - 23, y: y - 23, w: 46, h: 46 })
      if (this.chosen.kind === 'road' && this.chosen.yaw !== undefined && this.zoom > 8) {
        const a = this.chosen.yaw
        taken.push({ x: x + 31 * Math.sin(a) - 11, y: y - 31 * Math.cos(a) - 11, w: 22, h: 22 })
      }
    }
    const disjoint = (r: Rect) =>
      r.x >= 9 &&
      r.y >= 7 &&
      r.x + r.w < w - 9 &&
      r.y + r.h < h - 7 &&
      taken.every(
        (o) => r.x + r.w + 12 < o.x || o.x + o.w + 12 < r.x || r.y + r.h + 8 < o.y || o.y + o.h + 8 < r.y,
      )
    p.lineJoin = 'round'
    const selected = (t: Destination) => this.chosen?.name === t.name && this.chosen.x === t.x
    for (const t of pins) {
      if (!selected(t) && focus && !g.sea && t.kind !== 'district' && t.kind !== 'stop') continue
      if (
        !selected(t) &&
        ((t.kind === 'rail' && this.zoom < 4.2) ||
          (t.kind === 'tower' && this.zoom < 11) ||
          (t.kind === 'walk' && this.zoom < 5) ||
          (t.kind === 'park' && this.zoom < 8) ||
          (t.kind === 'mall' && this.zoom < 19) ||
          (t.kind === 'tree' && this.zoom < 18) ||
          (t.kind === 'monument' && this.zoom < 13))
      )
        continue
      const c = this.at(t.x, t.z),
        { x, y } = c
      if (x < 0 || x > w || y < 0 || y > h) continue
      this.hits.push({ t, c })
      const r = t.locked
        ? 7
        : t.kind === 'district'
          ? 4
          : t.kind === 'landmark' || t.kind === 'island'
            ? 11
            : t.kind === 'food' && this.zoom < 2
              ? 5.4
              : 9
      p.fillStyle = t.locked ? '#5692aa' : colors[t.kind]
      p.strokeStyle = t.kind === 'island' && !t.locked ? ink : paper
      p.lineWidth = t.kind === 'district' ? 2 : 3
      p.beginPath()
      if (t.kind === 'stop' || t.kind === 'rail') p.roundRect(x - r, y - r, 2 * r, 2 * r, 4)
      else if (
        t.kind === 'landmark' ||
        t.kind === 'tower' ||
        t.kind === 'mall' ||
        (t.kind === 'island' && !t.locked)
      ) {
        p.moveTo(x, y - r - 1)
        p.lineTo(x + r, y)
        p.lineTo(x, y + r + 1)
        p.lineTo(x - r, y)
        p.closePath()
      } else p.arc(x, y, r, 0, 2 * Math.PI)
      p.fill()
      p.stroke()
    }
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    const caption = (t: Destination, c: Point) => {
      const { x, y } = c
      const name = t.kind === 'food' ? t.name.split(' (')[0] : t.name
      const size = t.kind === 'district' ? 28 : 24
      p.font = '700 ' + size + 'px Fredoka, sans-serif'
      const width = Math.min(w * 0.53, p.measureText(name).width) + 8
      const height = size + 5
      const gap = selected(t) ? (t.kind === 'road' ? 55 : 36) : distance(c, you) < 42 ? 36 : 14
      for (const [u, v] of [
        [x, y - height * 0.5 - gap],
        [x, y + height * 0.5 + gap],
        [x + gap + width * 0.5, y],
        [x - gap - width * 0.5, y],
      ]) {
        const r = { x: u - width * 0.5, y: v - height * 0.5, w: width, h: height }
        if (!disjoint(r)) continue
        p.lineWidth = 6
        p.strokeStyle = paper
        p.fillStyle = ink
        p.strokeText(name, u, v, width - 8)
        p.fillText(name, u, v, width - 8)
        this.captions.push({ r, t })
        taken.push(r)
        break
      }
    }
    if (this.chosen) caption(this.chosen, this.at(this.chosen.x, this.chosen.z))
    if (!g.sea && g.express && (this.zoom >= 1.6 || focus)) {
      // The badge is also a button. Its jump point is the part of the
      // alignment currently on-screen, even after panning to the far end.
      p.font = '900 21px Nunito,sans-serif'
      const used = new Set<string>()
      const preferred = ['MCE', 'KPE', 'CTE', 'PIE', 'ECP', 'AYE', 'SLE', 'BKE', 'KJE', 'TPE']
      for (const road of [...g.express.roads].sort(
        (a, b) => preferred.indexOf(a.code) - preferred.indexOf(b.code),
      )) {
        if (used.has(road.code)) continue
        const middle = road.length * 0.5
        const ranked: number[] = [middle]
        for (let m = 0; m < road.length; m += Math.min(620, 80 / this.k)) ranked.push(m)
        ranked.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))
        const offsets = [
          [0, 0],
          [0, 32],
          [0, -32],
          [41, 6],
          [-41, 6],
          [17, 58],
          [-17, 58],
        ]
        outer: for (const [dx, dy] of offsets)
          for (const at of ranked) {
            const { x, z } = road.point(at),
              o = this.at(x, z)
            if (o.x < 0 || o.x > w || o.y < 0 || o.y > h) continue
            const c = { x: o.x + dx, y: o.y + dy }
            const r = { x: c.x - 29, y: c.y - 15, w: 58, h: 30 }
            if (!disjoint(r)) continue
            if (dx || dy) {
              p.beginPath()
              p.moveTo(o.x, o.y)
              p.lineTo(c.x, c.y)
              p.strokeStyle = '#006d51'
              p.lineWidth = 3.6
              p.stroke()
            }
            p.beginPath()
            p.roundRect(r.x, r.y, r.w, r.h, 7)
            p.fillStyle = '#006d51'
            p.strokeStyle = paper
            p.lineWidth = 3
            p.fill()
            p.stroke()
            p.fillStyle = paper
            p.fillText(road.code, c.x, c.y + 1)
            taken.push(r)
            this.captions.push({ t: expressPin(road, at), r })
            used.add(road.code)
            break outer
          }
      }
    }
    for (const { t, c } of this.hits) {
      if (selected(t) || t.kind === 'stop') continue
      if (t.kind === 'district' && ((this.zoom < 2.3 && this.anchors.indexOf(t) >= 13) || this.zoom > 10))
        continue
      if (!g.sea && t.kind !== 'district' && this.zoom < (t.kind === 'landmark' ? 2.7 : 4.8)) continue
      caption(t, c)
    }
    // Name the visible through roads on closer views. The longest
    // segments win. Keep a clear margin around every existing label.
    if (this.zoom > 9 && !g.sea && g.traffic) {
      const names = new Map<
        string,
        { p: Point; d: number; a: number; priority: number; yaw: number; x: number; z: number }
      >()
      for (const [name, width, , line] of g.traffic.data.roads) {
        if (!safeStreet(name) || name === this.chosen?.name) continue
        for (let i = 2; i < line.length; i += 2) {
          const x = (line[i - 2] + line[i]) * 0.5,
            z = (line[i - 1] + line[i + 1]) * 0.5
          if (Math.abs(x - this.cx) > (w * 0.5) / this.k || Math.abs(z - this.cz) > (h * 0.5) / this.k)
            continue
          const dx = line[i] - line[i - 2],
            dz = line[i + 1] - line[i - 1],
            d = Math.hypot(dx, dz)
          if (d * this.k < 15 || d <= (names.get(name)?.d ?? 0)) continue
          const a = Math.atan2(dz, dx)
          const priority = Math.hypot(x - this.cx, z - this.cz) / width
          names.set(name, {
            p: this.at(x, z),
            d,
            a: Math.abs(a) > Math.PI / 2 ? a + Math.PI : a,
            priority,
            yaw: Math.atan2(dx, -dz),
            x,
            z,
          })
        }
      }
      let count = 0
      const limit = this.zoom > 48 ? 13 : 9
      p.font = '900 21px Nunito,sans-serif'
      for (const [name, { p: c, a, yaw, x, z }] of [...names].sort((a, b) => a[1].priority - b[1].priority)) {
        const width = p.measureText(name).width + 8
        if (width > w * 0.4 || width > names.get(name)!.d * this.k * 1.82) continue
        const dx = Math.abs(Math.cos(a)) * width * 0.5 + 10,
          dy = Math.abs(Math.sin(a)) * width * 0.5 + 10
        const r = { x: c.x - dx, y: c.y - dy, w: 2 * dx, h: 2 * dy }
        if (
          !disjoint(r) ||
          this.hits.some(
            ({ c }) => c.x > r.x - 10 && c.x < r.x + r.w + 10 && c.y > r.y - 10 && c.y < r.y + r.h + 10,
          )
        )
          continue
        taken.push(r)
        p.save()
        p.translate(c.x, c.y)
        p.rotate(a)
        p.strokeStyle = paper
        p.lineWidth = 5
        p.strokeText(name, 0, 0)
        p.fillStyle = '#415760'
        p.fillText(name, 0, 0)
        p.restore()
        this.captions.push({ r, t: this.map.roads.streetPin(name, x, z, yaw), rotated: { c, a, width } })
        if (++count >= limit) break
      }
      if (this.zoom >= 17) {
        for (const { t, c } of this.hits) if (t.kind === 'stop' && !selected(t)) caption(t, c)
      }
    }
    if (this.chosen) {
      const c = this.at(this.chosen.x, this.chosen.z)
      p.beginPath()
      p.arc(c.x, c.y, 20, 0, 2 * Math.PI)
      p.strokeStyle = ink
      p.lineWidth = 6
      p.stroke()
      p.strokeStyle = '#ffed6b'
      p.lineWidth = 3
      p.stroke()
      if (this.chosen.kind === 'road' && this.chosen.yaw !== undefined && this.zoom > 8) {
        // A short heading pointer outside the ring previews the jump.
        p.save()
        p.translate(c.x, c.y)
        p.rotate(this.chosen.yaw)
        p.beginPath()
        p.moveTo(0, -39)
        p.lineTo(9, -22)
        p.lineTo(0, -25)
        p.lineTo(-9, -22)
        p.closePath()
        p.strokeStyle = ink
        p.lineWidth = 4
        p.stroke()
        p.fillStyle = '#ffed6b'
        p.fill()
        p.restore()
      }
    }
    p.save()
    p.translate(you.x, you.y)
    p.rotate(g.yaw)
    p.beginPath()
    p.moveTo(0, -24)
    p.lineTo(17, 19)
    p.lineTo(0, 10)
    p.lineTo(-17, 19)
    p.closePath()
    p.strokeStyle = paper
    p.lineWidth = 11
    p.stroke()
    p.strokeStyle = ink
    p.lineWidth = 5
    p.stroke()
    p.fillStyle = '#fc5449'
    p.fill()
    p.restore()
    const bar = [10000, 5000, 2000, 1000, 500, 200, 100, 50, 20].find((v) => v * this.k <= 167)!
    const bw = bar * this.k
    p.fillStyle = '#163649ec'
    p.beginPath()
    p.roundRect(14, h - 63, bw + 32, 49, 14)
    p.fill()
    p.fillStyle = paper
    p.font = '700 23px Fredoka,sans-serif'
    p.fillText(bar >= 1000 ? bar / 1000 + ' km' : bar + ' m', 30 + bw * 0.5, h - 44)
    p.fillRect(30, h - 27, bw, 4)
    p.beginPath()
    p.arc(w - 45, 46, 31, 0, 2 * Math.PI)
    p.fillStyle = '#163649dc'
    p.fill()
    p.fillStyle = paper
    p.fillText('N', w - 45, 57)
    p.beginPath()
    p.moveTo(w - 45, 23)
    p.lineTo(w - 34, 43)
    p.lineTo(w - 45, 39)
    p.lineTo(w - 56, 43)
    p.fillStyle = '#ffcf36'
    p.fill()
  }
}
