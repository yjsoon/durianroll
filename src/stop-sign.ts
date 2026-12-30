import * as T from 'three'
import { defaultPlatform, postLocation } from './platform'
import type { Item } from './items'

type Slice = [number, number, number, number]
const ocean = '#12435d',
  navy = '#132f46',
  enamel = '#006454',
  white = '#fffcf0',
  lemon = '#ffd040',
  aqua = '#00a1c1',
  mist = '#d5ebe2'

// One atlas and one draw per nearby stop. Both sides use the same
// printing plate, with separate normals so letters never appear reversed.
function board(length: number, code: string, name: string, routes: string, primary: string, roof: string) {
  const canvas = document.createElement('canvas')
  canvas.width = length ? 688 : 228
  canvas.height = 576
  const p = canvas.getContext('2d')!
  const positions: number[] = [],
    uv: number[] = [],
    triangles: number[] = []
  function face(
    [u, v, w, h]: Slice,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    angle = 0,
  ) {
    const n = positions.length / 3
    for (const j of [-1, 1])
      for (const i of [-1, 1]) {
        positions.push(
          x + width * 0.5 * i * Math.cos(angle),
          y + height * 0.5 * j,
          z - width * 0.5 * i * Math.sin(angle),
        )
        uv.push((u + (i > 0 ? w - 1 : 1)) / canvas.width, 1 - (v + (j > 0 ? 1 : h - 1)) / canvas.height)
      }
    triangles.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
  }
  function rect(color: string, x: number, y: number, w: number, h: number) {
    p.fillStyle = color
    p.fillRect(x, y, w, h)
  }
  function text(
    t: string,
    x: number,
    y: number,
    w: number,
    h: number,
    fg: string,
    bg?: string,
    size = h * 0.82,
  ) {
    if (bg) rect(bg, x, y, w, h)
    p.font = '900 ' + Math.round(size) + 'px "Nunito",sans-serif'
    p.fillStyle = fg
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    p.fillText(t, x + w * 0.5, y + h * 0.533, w * 0.928)
  }
  const codes = routes.split(/\s+/).filter(Boolean)
  const panel: Slice = [0, 0, 224, 576]
  rect(navy, 0, 0, 224, 576)
  // Original interchange motif, cyan field and white bus pictogram.
  for (const y of [26, 43]) {
    p.lineWidth = 8
    p.strokeStyle = '#ffb430'
    p.beginPath()
    p.moveTo(63, y + 9)
    p.bezierCurveTo(107, y - 29, 117, y + 41, 161, y - 9)
    p.stroke()
  }
  rect(aqua, 3, 67, 218, 102)
  rect(white, 81, 81, 62, 69)
  rect(white, 87, 77, 50, 6)
  rect(aqua, 89, 94, 46, 28)
  rect(aqua, 100, 84, 24, 5)
  for (const u of [83, 128]) {
    rect(white, u, 148, 13, 9)
    rect(aqua, u + 4, 134, 8, 7)
  }
  text(code, 3, 171, 218, 46, white, navy, 43)
  text(name, 3, 219, 218, 32, navy, mist, 26)
  const full = codes.length > 18
  const columns = full ? 5 : codes.length > 8 ? 4 : 3
  const rows = Math.max(5, Math.ceil(codes.length / columns))
  const step = Math.min(52, Math.floor(300 / rows))
  const dx = 218 / columns
  rect('#bbdd85', 3, 260, 218, 311)
  for (let i = 0; i < rows * columns; i++) {
    const col = i % columns,
      row = Math.floor(i / columns),
      service = codes[i] ?? ''
    const focus = service === primary
    text(
      service,
      4 + col * dx,
      261 + row * step,
      dx - 2,
      step - 2,
      focus ? navy : '#164343',
      focus ? lemon : row & 1 ? '#eef7d8' : '#e4f2b0',
      Math.min(34, step * 0.85),
    )
  }
  if (length) {
    rect(enamel, 230, 0, 454, 65)
    if (roof) text(roof, 601, 0, 83, 65, white, enamel, 37)
    // Name strip on the fascia. The green plate belongs to the
    // shelter. The five digits on the blue panel identify the stop.
    text(name, 230, 0, roof ? 364 : 454, 65, white, enamel, 49)
    text(code, 230, 69, 288, 100, white, ocean, 82)
    text(primary, 518, 69, 166, 100, navy, lemon, 76)
    text(name, 230, 175, 454, 71, navy, white, 54)
    text('Bus services', 230, 251, 300, 52, white, enamel, 36)
    text(roof, 530, 251, 154, 52, white, enamel, 35)
    const rows = Math.max(2, Math.ceil(codes.length / 7)),
      n = Math.ceil(codes.length / rows)
    for (let i = 0; i < rows; i++) {
      const value = codes.slice(i * n, (i + 1) * n).join('   ')
      text(
        value,
        230,
        307 + (i * 125) / rows,
        454,
        125 / rows,
        navy,
        i % 2 ? mist : '#d7efa3',
        Math.min(41, 122 / rows),
      )
    }
    text(name, 230, 439, 454, 65, white, enamel, 51)
    text(code + '   /   ' + primary, 230, 507, 454, 67, navy, mist, 54)
    const x = length * 0.5 - 1.53
    face([230, 251, 454, 52], x, 2.614, -0.818, 2.258, 0.266)
    face([230, 175, 454, 71], x, 2.298, -0.818, 2.263, 0.354)
    face([230, 439, 454, 65], x, 2.54, -1.071, 2.267, 0.407, Math.PI)
    face([230, 507, 454, 67], x, 2.142, -1.071, 2.267, 0.381, Math.PI)
    face([230, 307, 454, 125], x, 1.486, -1.071, 2.267, 0.82, Math.PI)
    for (const sign of [-1, 1]) {
      const angle = sign * Math.PI * 0.5
      const side = sign * (length * 0.5 + 0.128)
      face([230, 0, 454, 65], side, 3.18, 0, 2.591, 0.36, angle)
      // Visible when approaching along the pavement. Keep the lower
      // panel at the back so it doesn't cover the front door.
      face([230, 69, 454, 100], sign * (length * 0.5 + 0.065), 2.67, -0.457, 1.538, 0.348, angle)
      if (length >= 9 || sign === 1)
        face([230, 0, 454, 65], sign * (length * 0.5 - 1.85), 3.193, 1.368, 3.051, 0.253)
    }
  }
  for (const sign of [-1, 1])
    face(
      panel,
      postLocation(length) + sign * 0.086,
      2.214,
      length ? 0.955 : 0,
      0.807,
      2.147,
      sign * Math.PI * 0.5,
    )

  const material = new T.CanvasTexture(canvas)
  material.colorSpace = T.SRGBColorSpace
  material.anisotropy = 4
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  return new T.Mesh(geo, new T.MeshBasicMaterial({ map: material }))
}

export class StopSigns {
  root = new T.Group()
  signs = new Map<string, T.Group>()
  private used = new Set<string>()
  begin() {
    this.used.clear()
  }
  show(it: Item, y: number) {
    if (!it.placard || !it.stop) return
    this.used.add(it.id)
    const present = this.signs.get(it.id)
    const [name, lines, primary] = it.placard
    if (present) {
      if (present.userData.route === primary) {
        present.visible = true
        return
      }
      this.release(it.id, present)
    }
    const [length, roof] = it.platform ?? defaultPlatform
    const g = new T.Group()
    g.userData.route = primary
    g.add(board(length, it.stop, name, lines, primary, roof))
    g.position.set(it.x, y, it.z)
    g.rotation.y = it.yaw
    this.root.add(g)
    this.signs.set(it.id, g)
  }
  private release(id: string, g: T.Group) {
    g.removeFromParent()
    this.signs.delete(id)
    for (const m of g.children)
      if (m instanceof T.Mesh) {
        m.geometry.dispose()
        m.material.map?.dispose()
        m.material.dispose()
      }
  }
  finish() {
    for (const [id, g] of this.signs) if (!this.used.has(id)) this.release(id, g)
  }
}
