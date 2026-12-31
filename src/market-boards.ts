import * as T from 'three'
import { bayU } from './swarm/wok-hei/service'
import { menus, outerStalls } from './menus'
import { menu } from './swarm/hawker-signs'
import { tileReader } from './relief'
import wings from './market-wings.json'

// A single 2048 square. Aisle panels get twice as many pixels in
// each direction as the stalls on the wings of the cutaway.
export const boardSize = 2048
export const firstWing = menus.length,
  lastWing = firstWing + menu.length
export const boardCount = lastWing + outerStalls.length
export function rectangle(i: number) {
  const inner = i < firstWing,
    slot = inner ? i : i - firstWing
  const w = inner ? 1024 : 512,
    h = inner ? 224 : 112,
    n = inner ? 2 : 4
  return { x: w * (slot % n), y: (inner ? 0 : 1120) + h * Math.floor(slot / n), w, h, gap: inner ? 8 : 4 }
}
export function boardLabel(i: number) {
  if (i < firstWing) return menus[i][0]
  if (i < lastWing) return menu[i - firstWing][0]
  return outerStalls[i - lastWing]
}
export function wingCell(i: number) {
  return i < menu.length ? i + firstWing : lastWing + ((i * 7) % outerStalls.length)
}
function batch(positions: number[], uv: number[], ix: number[], material: T.MeshBasicMaterial) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(ix)
  g.computeBoundingSphere()
  return new T.Mesh(g, material)
}
function strip(aisle: boolean, material: T.MeshBasicMaterial) {
  const positions: number[] = [],
    uv: number[] = [],
    ix: number[] = []
  const rows = aisle ? menus.map((_, i) => [bayU(i), -3.12, 1]) : wings.food
  for (const [i, [x, z, side]] of rows.entries()) {
    const t = rectangle(aisle ? i : wingCell(i))
    const base = positions.length / 3
    const w = aisle ? 1.925 : 1.736,
      h = aisle ? 0.415 : 0.377
    for (const down of [-1, 1])
      for (const sign of [-1, 1]) {
        positions.push(x + sign * w * side, (aisle ? 2.365 : 2.49) - down * h, z + (aisle ? 0 : 1.485 * side))
        uv.push(
          (t.x + (sign < 0 ? t.gap : t.w - t.gap)) / boardSize,
          1 - (t.y + (down < 0 ? t.gap : t.h - t.gap)) / boardSize,
        )
      }
    ix.push(base, base + 2, base + 1, base + 1, base + 2, base + 3)
  }
  const mesh = batch(positions, uv, ix, material)
  mesh.name = aisle ? 'Market aisle menus' : 'Market wing menus'
  return mesh
}

export class MarketBoards {
  private readonly map = new T.CanvasTexture(document.createElement('canvas'))
  private readonly material = new T.MeshBasicMaterial({ map: this.map })
  readonly inner = strip(true, this.material)
  readonly outer = strip(false, this.material)
  private mask = -1
  private loading = false
  private retry = 0
  constructor() {
    const p = this.map.image as HTMLCanvasElement
    p.width = p.height = 512
    const c = p.getContext('2d')!
    c.scale(0.25, 0.25)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let i = 0; i < boardCount; i++) {
      const { x, y, w, h, gap } = rectangle(i)
      c.fillStyle = '#fff2ce'
      c.fillRect(x, y, w, h)
      c.fillStyle =
        i < firstWing
          ? menus[i][2]
          : i < lastWing
            ? menu[i - firstWing][2]
            : ['#026858', '#ae3227', '#316489'][i % 3]
      c.fillRect(x + gap * 2, y + gap * 2, w - 4 * gap, h - 4 * gap)
      c.font = '900 ' + h * 0.46 + 'px Nunito, sans-serif'
      c.fillStyle = '#fff2ce'
      c.fillText(boardLabel(i).toUpperCase(), x + w * 0.5, y + h * 0.53, w * 0.88)
    }
    this.map.colorSpace = T.SRGBColorSpace
    this.map.anisotropy = 4
  }
  // Keep the aisle signs on screen until the artwork arrives. A player
  // starting miles away never downloads the food centre's illustrations.
  prepare() {
    if (this.loading || performance.now() < this.retry) return
    this.loading = true
    void tileReader
      .read('hawker')
      .then((image) => {
        const sheet = document.createElement('canvas')
        sheet.width = sheet.height = boardSize
        sheet.getContext('2d')!.drawImage(image, 0, 0, boardSize, boardSize)
        this.map.dispose()
        this.map.image = sheet
        this.map.needsUpdate = true
      })
      .catch(() => {
        this.loading = false
        this.retry = performance.now() + 7000
      })
  }
  // Cover() cuts away a few stalls to keep the camera clear. Compact the
  // visible quads into one draw instead of binding ten separate maps.
  cover(bays: T.Group[]) {
    let mask = 0
    for (let i = 0; i < bays.length; i++) if (bays[i].visible) mask |= 1 << i
    if (mask === this.mask) return
    this.mask = mask
    const geometry = this.inner.geometry,
      index = geometry.index!
    let count = 0
    for (let i = 0; i < bays.length; i++)
      if (mask & (1 << i)) {
        const b = i * 4
        index.array[count++] = b
        index.array[count++] = b + 2
        index.array[count++] = b + 1
        index.array[count++] = b + 1
        index.array[count++] = b + 2
        index.array[count++] = b + 3
      }
    index.needsUpdate = true
    geometry.setDrawRange(0, count)
    this.inner.visible = count > 0
  }
}
