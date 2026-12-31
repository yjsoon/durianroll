/** Map-matched names. All art and lettering is drawn here, including the
 * counter displays. Stand-offs are in metres from the surveyed façade. */
import * as T from 'three'
import { Art, cream, gem, ink } from './art'
import { makeProp, type Item } from './items'
import { box, type Contact } from './contact'
import { aisle } from './market'
import { cbd } from './cbd'
import { hash, mulberry } from './geo'
import type { Game } from './game'
import type { Sightline } from './sightline'

export type Shop = [number, number, number, number, number, string, string, number, number]
// Keep the pavement in the common mesh. Only the window and its projecting
// canopy should disappear when the camera backs through a storefront.
type Screen = {
  x: number
  z: number
  c: number
  s: number
  half: number
  depth: number
  shade: number
  from: number
  to: number
  fascia: number
  canopy: number
  hidden: number
}

function inFront(face: Screen, eye: T.Vector3, fruit: T.Vector3, diameter: number) {
  const dx = eye.x - fruit.x,
    dz = eye.z - fruit.z,
    dy = eye.y - fruit.y
  const { x, z, c, s, half, depth, shade } = face
  // Clip the segment into the width of this shop in local wall coordinates.
  const a = (fruit.x - x) * c - (fruit.z - z) * s
  const b = (fruit.x - x) * s + (fruit.z - z) * c
  const du = dx * c - dz * s,
    dv = dx * s + dz * c
  const pad = Math.min(0.18 * diameter, 0.3)
  const w = half + pad
  if (
    (a > w && a + du > w) ||
    (a < -w && a + du < -w) ||
    Math.min(b, b + dv) > shade + pad ||
    Math.max(b, b + dv) < -0.13 ||
    Math.min(eye.y, fruit.y) > 3.6 + pad
  )
    return 0
  let lo = 0,
    hi = 1
  if (Math.abs(du) > 1e-7) {
    const t0 = (-w - a) / du,
      t1 = (w - a) / du
    lo = Math.max(lo, Math.min(t0, t1))
    hi = Math.min(hi, Math.max(t0, t1))
  }
  // Check the glass at ground level, then the awning 2 m overhead. The
  // camera can look along the shop row from under the awning unhindered.
  const blocks = (front: number, base: number) => {
    let l = lo,
      h = hi
    if (Math.abs(dv) < 1e-7) {
      if (b < -0.12 || b > front + pad) return false
    } else {
      const t0 = (-0.12 - b) / dv,
        t1 = (front + pad - b) / dv
      l = Math.max(l, Math.min(t0, t1))
      h = Math.min(h, Math.max(t0, t1))
    }
    if (l > h) return false
    const low = fruit.y + dy * l,
      high = fruit.y + dy * h
    return Math.max(low, high) >= base - pad && Math.min(low, high) < 3.58 + pad
  }
  // A canopy crossing the lens should never make the shop underneath
  // vanish. Skip both sections only when looking through the wall.
  if (blocks(depth, 0)) return 3
  if (blocks(1.45, 2.54)) return 2
  return blocks(shade, 2.24) ? 1 : 0
}

const palettes: Record<string, number[]> = {
  coffee: [0x84492a, 0x165949, 0x763025, 0xac3825],
  drinks: [0x364364, 0x942833, 0x26495b, 0xaa6727],
  tea: [0x148684, 0x725142, 0xb23e4c],
  food: [0xca3d28, 0x1a766c, 0xb04521, 0xa0373f, 0x325d8c],
  market: [0x188475, 0x20824d, 0xbd422e],
  health: [0x096f84, 0x238551, 0x2563a0],
  sweets: [0xc15064, 0x91547c],
  bakery: [0xba5a28, 0x7b462b],
  flowers: [0xa14270, 0x267c49],
  produce: [0x467629, 0x006447],
  bank: [0x245392, 0xbb3036],
  fashion: [0x414664, 0xb85c41],
  laundry: [0x1d78a8],
  hair: [0x974842, 0x314966],
  tech: [0x0c6197, 0xb95213],
  books: [0x35625e, 0x894c25],
  bikes: [0x215789, 0xb93416],
}
const paper = 0xffedcd
const css = (n: number) => '#' + n.toString(16).padStart(6, '0')
const signColour = (name: string, style: string) => {
  const palette = palettes[style] ?? [ink]
  return name === 'Tanamera Coffee' ? 0x9a2a21 : palette[hash(name) % palette.length]
}
const badgeSize = 256
const capacity = 63
const wall = new T.PlaneGeometry(1, 1)
const shopCell = (x: number, z: number) => Math.floor(x / 64) * 1e4 + Math.floor(z / 64)

/** The city shares one dynamic canvas material. Only nearby, visible shops
 * occupy cells. Recycle a cell only after its previous shop leaves. */
export class Shopfronts {
  root = new T.Group()
  private cells = new Map<number, Shop[]>()
  private mesh?: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>
  private tiles = new Map<number, number>()
  private material?: T.MeshLambertMaterial
  private current = ''
  private screens: Screen[] = []
  private indices?: Uint16Array | Uint32Array
  constructor(
    readonly rows: Shop[],
    scene: T.Scene,
  ) {
    for (const shop of rows) {
      const k = shopCell(shop[1], shop[2])
      if (!this.cells.has(k)) this.cells.set(k, [])
      this.cells.get(k)!.push(shop)
    }
    this.root.name = 'Shopfronts'
    scene.add(this.root)
  }
  near(x: number, z: number, r: number) {
    const shops: Shop[] = []
    for (let i = Math.floor((x - r) / 64); i <= Math.floor((x + r) / 64); i++)
      for (let j = Math.floor((z - r) / 64); j <= Math.floor((z + r) / 64); j++) {
        const cell = this.cells.get(i * 1e4 + j)
        if (cell)
          for (const shop of cell) if ((shop[1] - x) ** 2 + (shop[2] - z) ** 2 < r * r) shops.push(shop)
      }
    return shops
  }
  /** A doorway can have a small delivery or a dropped drink on its own
   * pavement. Keep clear of the carriageway, even along a narrow shop row. */
  goods(g: Game) {
    const items: Item[] = []
    if (g.d > 8.5 || g.indoors) return items
    const cafes: Record<string, number> = {
      coffee: 2,
      tea: 24,
      drinks: 27,
      food: 37,
      bakery: 3,
      produce: 5,
      sweets: 25,
      market: 4,
      flowers: 46,
    }
    for (const [id, x, z, yaw, w, , style, num, gap] of this.near(g.x, g.z, 36)) {
      if (g.omitted.has(id) || g.taken.buildings[id] || gap < 2.68) continue
      const xAxis = Math.cos(yaw),
        zAxis = Math.sin(yaw)
      const add = (k: number, along: number, out: number) => {
        const o = makeProp(
          'door/' + num + '/' + k,
          k,
          x + xAxis * along + zAxis * out,
          z - zAxis * along + xAxis * out,
          yaw,
        )
        if (o.s >= 0.02 * g.d) items.push(o)
      }
      if (cafes[style] !== undefined) {
        add(cafes[style], w * (num % 2 ? 0.287 : -0.287), 1.42 + (num % 7) * 0.121)
        if (gap > 3.67 && num % 4 === 0)
          add(style === 'market' || style === 'produce' ? 30 : 8, w * 0.32, 1.25)
      }
      if (gap > 4.6 && num % 7 === 3) add(13, -w * 0.244, 2.4)
    }
    return items
  }
  contact(g: Game, resolve: (t: Item, h: Contact) => void, u = g.x, v = g.z, margin = g.d * 0.5) {
    if (g.d > 4 || g.indoors) return
    for (const [id, x, z, yaw, w, , , , gap] of this.near(u, v, 7)) {
      if (g.omitted.has(id) || g.taken.buildings[id] || gap < 0.73) continue
      const depth = id === 71394 ? 0.51 : 0.38
      const hit = box(u, v, x, z, yaw, w, depth * 2, 3.52)
      // Treat the shop window as part of the host building. The awning
      // has no supports and leaves the pavement clear underneath.
      if (hit.distance < margin && g.sky[id]) resolve(g.building(id), hit)
    }
  }
  private byRamp?: Shop[]
  // Draw the first batch of shop signs during the roll through the
  // market. The live layer still owns all slots after its first build.
  warmExit() {
    if (this.mesh || this.tiles.size >= capacity) return false
    if (!this.byRamp) {
      const { x, z } = aisle(54, 0)
      this.byRamp = this.near(x, z, 105)
      const gap = (a: Shop) => (x - a[1]) ** 2 + (z - a[2]) ** 2
      this.byRamp.sort((a, b) => gap(b) - gap(a))
    }
    if (!this.byRamp.length) return false
    if (!this.material) {
      this.material = this.create()
      return true
    }
    const next = this.byRamp.pop()!
    this.paint(this.tiles.size, next)
    this.tiles.set(next[7], this.tiles.size)
    return true
  }
  private create() {
    const canvas = document.createElement('canvas')
    canvas.width = 2048
    canvas.height = 1024
    const p = canvas.getContext('2d')!
    p.fillStyle = '#fff'
    p.fillRect(0, 0, 2048, 1024)
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 4
    return new T.MeshLambertMaterial({ vertexColors: true, map: texture, side: T.DoubleSide })
  }
  private paint(cell: number, shop: Shop) {
    const [, , , , , title, style, num] = shop
    const p = (this.material!.map!.image as HTMLCanvasElement).getContext('2d')!
    const px = (cell % 8) * badgeSize,
      py = Math.floor(cell / 8) * 128
    const accent = css(signColour(title, style))
    const rng = mulberry(num)
    p.save()
    p.translate(px, py)
    p.beginPath()
    p.rect(0, 0, 256, 128)
    p.clip()
    const rect = (c: string, x: number, y: number, w: number, h: number) => {
      p.fillStyle = c
      p.fillRect(x, y, w, h)
    }
    // A double-line sign, lighted fascia and shop name.
    rect(accent, 0, 0, 256, 52)
    rect('#ffeabe', 4, 3, 248, 1.35)
    rect('#ffeabe', 4, 44, 248, 1.35)
    p.fillStyle = '#fff6d8'
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    p.font =
      '900 ' +
      (title.length > 18 ? '24' : title.length > 11 ? '28' : '32') +
      'px "' +
      (style === 'coffee' || style === 'books' ? 'Georgia' : 'Nunito') +
      '",sans-serif'
    p.fillText(title, 128, 25, 236)
    const cafe = ['coffee', 'drinks', 'tea', 'food', 'sweets', 'bakery'].includes(style)
    const market = ['market', 'health', 'books', 'tech'].includes(style)
    // Warm interior, display shelves, cool reflection and upper transom.
    rect('#31546a', 0, 52, 256, 76)
    rect('#142e3c', 4, 55, 248, 70)
    rect('#406271', 4, 55, 248, 11)
    rect('#fbd37a', 8, 57, 240, 2)
    const colors = ['#f58c39', '#ffd36c', '#cc5346', '#d2edaf', '#b6e7db', '#84c7dd', '#fff2d1']
    for (const x of [12, 171]) {
      rect('#426678', x - 2, 67, 78, 58)
      if (market) {
        for (let row = 0; row < 3; row++) {
          const y = 83 + row * 17
          rect('#dab086', x, y, 74, 3)
          for (let j = 0; j < 10; j++) {
            const h = 5 + rng() * 8
            rect(colors[Math.floor(rng() * colors.length)], x + 1 + j * 7.2, y - h, 5.9, h)
          }
        }
      } else if (cafe) {
        rect('#213e48', x, 66, 74, 24)
        for (let j = 0; j < 4; j++) {
          rect('#fcdfae', x + 3, 69 + j * 4, 19 + rng() * 29, 1.5)
          rect('#ffb062', x + 58, 69 + j * 4, 11, 1.5)
        }
        rect('#ad7147', x - 2, 104, 78, 17)
        rect('#d99658', x - 2, 104, 78, 2)
        for (let j = 0; j < 9; j++) {
          rect(colors[Math.floor(rng() * colors.length)], x + 3 + j * 7.5, 97, 4.55, 7)
          rect('#fff5ed', x + 2 + j * 7.5, 96, 6.55, 1.3)
        }
      } else {
        for (let j = 0; j < 3; j++) {
          const a = x + j * 24
          rect(j % 2 ? '#aad7df' : '#fce8b6', a, 71, 21, 37)
          rect(accent, a + 2, 73, 17, 6)
          rect('#96baba', a + 3, 81, 15, 20)
        }
      }
    }
    for (const x of [91, 128, 163]) rect('#627778', x, 67, 2, 59)
    for (const x of [124, 133]) rect('#f0d899', x, 90, 1.7, 13)
    rect('#fff8de', 99, 71, 21, 12)
    rect(accent, 101, 73, 17, 4)
    p.fillStyle = '#c5ecf52b'
    for (const x of [8, 55, 132, 192]) {
      p.beginPath()
      p.moveTo(x, 120)
      p.lineTo(x + 21, 120)
      p.lineTo(x + 60, 55)
      p.lineTo(x + 39, 55)
      p.fill()
    }
    p.restore()
  }
  private build(shops: Shop[]) {
    this.screens.length = 0
    const a = new Art()
    const uv: number[] = []
    const old = new Set(shops.map((s) => s[7]))
    for (const k of this.tiles.keys()) if (!old.has(k)) this.tiles.delete(k)
    const occupied = new Set(this.tiles.values())
    this.material ??= this.create()
    const tile = (shop: Shop) => {
      const num = shop[7]
      if (this.tiles.has(num)) return this.tiles.get(num)!
      let cell = 0
      while (occupied.has(cell)) cell++
      occupied.add(cell)
      this.paint(cell, shop)
      this.tiles.set(num, cell)
      this.material!.map!.needsUpdate = true
      return cell
    }
    for (const shop of shops) {
      const [id, x, z, yaw, w, title, style, num, gap] = shop
      const slot = tile(shop)
      const p = (slot % 8) * badgeSize,
        q = Math.floor(slot / 8) * 128
      const color = signColour(title, style)
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      const u = (along: number, out: number) => x + c * along + s * out
      const v = (along: number, out: number) => z - s * along + c * out
      const slab = (tint: number, i: number, y: number, j: number, width: number, h: number, depth: number) =>
        a.box(tint, u(i, j), y, v(i, j), width, h, depth, yaw)
      const panel = (y: number, h: number, off: number, top: number, bottom: number) => {
        const index = (a.p.length / 3) * 2
        a.add(wall, 0xffffff, u(0, off), y, v(0, off), w - 0.13, h, 1, yaw)
        for (let j = 0; j < 4; j++) {
          uv[index + j * 2] = (p + (j % 2 ? 253 : 3)) / 2048
          uv[index + j * 2 + 1] = 1 - (q + (j < 2 ? top : bottom)) / 1024
        }
      }
      // All three pavement probes must be clear of a carriageway.
      const paving = Math.min(gap, 4.68)
      if (paving > 1.13) {
        const rows = Math.ceil(paving / 0.76),
          columns = Math.round(w / 0.73)
        const length = (w - 0.06) / columns,
          depth = paving / rows
        const tiles = [0xe5d8bb, 0xdfd1b9, 0xe7d4be, 0xdbcdb4]
        a.ground(0x9b907b, u(0, paving * 0.5), 0.0433, v(0, paving * 0.5), w - 0.02, paving, yaw)
        for (let i = 0; i < rows; i++)
          for (let j = 0; j < columns; j++) {
            const shift = (j + 0.5 - columns * 0.5) * length
            const off = (i + 0.5) * depth
            a.ground(
              i === rows - 1 && rows > 3 ? 0xb0af9f : tiles[(i * 11 + j + num) % 4],
              u(shift, off),
              0.046,
              v(shift, off),
              length - 0.015,
              depth - 0.015,
              yaw,
            )
          }
      }
      const from = a.i.length
      const foot = gap < 0.73 ? 0.125 : id === 71394 ? 0.47 : 0.34
      slab(ink, 0, 1.39, foot * 0.47, w, 2.75, foot)
      panel(1.32, 2.6, foot + 0.039, 54, 126)
      const awning = ['bakery', 'sweets', 'coffee', 'tea', 'drinks', 'produce', 'food'].includes(style)
      for (const sign of [-1, 1]) {
        const e = sign * (w * 0.5 - 0.069)
        slab(paper, e, 1.292, foot + 0.032, 0.136, 2.58, 0.137)
        slab(0x725341, sign * w * 0.137, 1.3, foot + 0.041, 0.095, 2.65, 0.08)
        if (awning) {
          const at = e * 0.77
          a.cyl(0xebbc83, u(at, 1.1), 2.283, v(at, 1.1), 0.232, 0.202)
          if (style === 'food' && num % 3) {
            a.add(gem, 0xef482e, u(at, 1.1), 2.15, v(at, 1.1), 0.37, 0.454, 0.37)
            a.cyl(0xf6bf46, u(at, 1.1), 1.927, v(at, 1.1), 0.153, 0.073)
          }
        }
      }
      slab(cream, 0, 0.073, foot + 0.089, w, 0.138, 0.199)
      if (gap > 1.55 && (style === 'flowers' || num % 3 === 1)) {
        const i = (num % 2 ? 0.39 : -0.39) * w
        slab(style === 'flowers' ? color : 0xbc743f, i, 0.29, 0.63, 0.49, 0.54, 0.51)
        for (let j = 0; j < 4; j++) {
          const off = i + 0.11 * (j - 2)
          a.add(
            gem,
            [0x52943e, 0x317452, 0x83b740, 0x5ba43b][j],
            u(off, 0.64),
            0.64,
            v(off, 0.64),
            0.33,
            0.48 + j * 0.12,
            0.471,
            yaw,
            (1.7 - j) * 0.38,
          )
        }
      }
      const fascia = a.i.length
      slab(color, 0, 2.99, 0.69, w, 0.89, 1.42)
      panel(3, 0.77, 1.412, 1, 48)
      slab(0x88b1b2, 0, 3.465, 0.7, w, 0.11, 1.49)
      const canopy = a.i.length
      if (awning && gap > 2.2) {
        for (let k = 0; k < 13; k++) {
          const x = ((k - 6) * w) / 13
          const tint = k % 2 ? paper : color
          a.add(wall, tint, u(x, 1.688), 2.611, v(x, 1.688), w / 13 + 0.003, 0.817, 1, yaw, 0, -1.24)
          slab(tint, x, 2.398, 2.06, w / 13 + 0.003, 0.19, 0.061)
        }
      } else slab(0xeff3e0, 0, 2.507, 0.85, w, 0.1, 1.72)
      this.screens.push({
        x,
        z,
        c,
        s,
        half: w * 0.5,
        depth: foot + 0.09,
        shade: awning && gap > 2.2 ? 2.1 : 1.72,
        from,
        fascia,
        canopy,
        to: a.i.length,
        hidden: 0,
      })
    }
    const geo = a.geo()
    this.indices = geo.index!.array.slice() as Uint16Array | Uint32Array
    const coords = new Float32Array(geo.attributes.position.count * 2)
    for (let i = 0; i < coords.length; i += 2) {
      coords[i] = uv[i] ?? 0.956
      coords[i + 1] = uv[i + 1] ?? 0.053
    }
    geo.setAttribute('uv', new T.BufferAttribute(coords, 2))
    if (this.mesh) {
      this.mesh.geometry.dispose()
      this.mesh.geometry = geo
    } else {
      this.mesh = new T.Mesh(geo, this.material)
      this.mesh.name = 'Shop windows'
      this.mesh.receiveShadow = true
      this.root.add(this.mesh)
    }
  }
  screen(eye: T.Vector3, fruit: T.Vector3, d: number) {
    if (!this.mesh || !this.root.visible || !this.indices) return
    const index = this.mesh.geometry.index!
    // Some portable renderer sessions never consume WebGL update ranges.
    // In that case one full upload covers all outstanding edits.
    if (index.updateRanges.length > 128) {
      index.clearUpdateRanges()
      index.addUpdateRange(0, index.count)
    }
    for (const face of this.screens) {
      const hide = inFront(face, eye, fruit, d)
      if (hide === face.hidden) continue
      // Degenerate triangles skip rasterisation on both renderers.
      // No new textures, geometry, draw calls or changes to collisions.
      const edge = (state: number) =>
        state === 3 ? face.from : state === 2 ? face.fascia : state === 1 ? face.canopy : face.to
      const from = edge(Math.max(hide, face.hidden))
      const until = edge(hide)
      if (from < until) index.array.set(this.indices.subarray(from, until), from)
      if (until < face.to) index.array.fill(0, until, face.to)
      index.addUpdateRange(from, face.to - from)
      face.hidden = hide
      index.needsUpdate = true
    }
  }
  cover(cut: Sightline) {
    if (this.mesh && this.root.visible) cut.use(this.mesh)
  }
  update(g: Game, part: Map<number, T.Group>) {
    this.root.visible = false
    if (g.indoors || g.visual > 17 || g.sea) return
    const { x, z } = g
    const shops = this.near(x, z, 84).filter(
      (s) => (part.has(s[0]) || cbd.has(s[0])) && !g.taken.buildings[s[0]] && !g.omitted.has(s[0]),
    )
    if (!shops.length) return
    if (shops.length > capacity) {
      shops.sort((a, b) => Math.hypot(x - a[1], z - a[2]) - Math.hypot(x - b[1], z - b[2]))
      shops.length = capacity
    }
    const key = shops.map((s) => s[7]).join(',')
    if (this.current !== key) {
      this.build(shops)
      this.current = key
    }
    this.root.visible = true
  }
}
