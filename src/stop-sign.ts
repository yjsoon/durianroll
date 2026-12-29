import * as T from 'three'
import type { Item } from './items'

// All text on one shelter shares a single small texture and draw call.
// Reuse a strip for both directions of approach.
function board() {
  const canvas = document.createElement('canvas')
  const width = 576,
    row = 84
  canvas.width = width
  canvas.height = row * 12
  const paint = canvas.getContext('2d')!
  const slots = new Map<string, number>()
  const positions: number[] = [],
    uv: number[] = [],
    triangles: number[] = []
  function label(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    bg: string,
    fg: string,
    angle = 0,
  ) {
    const id = text + '|' + bg
    if (!slots.has(id)) {
      const start = slots.size * row
      slots.set(id, start)
      const scale = Math.min(1, (w * row) / h / width)
      paint.fillStyle = bg
      paint.fillRect(0, start, width, row)
      paint.font = '900 60px "Nunito", sans-serif'
      paint.fillStyle = fg
      paint.textAlign = 'center'
      paint.textBaseline = 'middle'
      paint.fillText(text, width * scale * 0.5, start + row * 0.53, width * scale * 0.914)
    }
    const start = slots.get(id)!
    const span = Math.min(width, (w * row) / h),
      index = positions.length / 3
    for (const j of [-1, 1])
      for (const i of [-1, 1]) {
        positions.push(
          x + 0.5 * i * w * Math.cos(angle),
          y + 0.5 * j * h,
          z - 0.5 * i * w * Math.sin(angle),
        )
        uv.push((i > 0 ? span - 1 : 1) / width, 1 - (start + (j > 0 ? 2 : row - 2)) / canvas.height)
      }
    triangles.push(index, index + 1, index + 2, index + 2, index + 1, index + 3)
  }
  return {
    label,
    mesh() {
      const material = new T.CanvasTexture(canvas)
      material.colorSpace = T.SRGBColorSpace
      material.anisotropy = 4
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geo.setIndex(triangles)
      geo.computeVertexNormals()
      return new T.Mesh(geo, new T.MeshBasicMaterial({ map: material }))
    },
  }
}

// Text faces the bus, in the stop's road coordinate frame. Each name and
// code is sourced from the matched stop, not assigned by district.
export class StopSigns {
  root = new T.Group()
  signs = new Map<string, T.Group>()
  used = new Set<string>()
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
    const codes = lines.split(/\s+/)
    const g = new T.Group()
    const signs = board(),
      label = signs.label
    label(it.stop + '   ' + name, 2.432, 2.508, -0.897, 2.711, 0.36, '#f7f4e7', '#184b65')
    // Put the featured service on the pole. Two rows on the shelter
    // keep the type readable even at the busiest city stops.
    if (codes.length <= 5) label(codes.join('  '), 2.432, 2.096, -0.897, 2.72, 0.433, '#134e63', '#ffdf59')
    else {
      const board = [primary, ...codes.filter((c) => c !== primary)]
      if (board.length > 12) board.splice(11, board.length - 11, '…')
      const w = Math.ceil(board.length / 2)
      label(board.slice(0, w).join(' '), 2.432, 2.207, -0.897, 2.72, 0.221, '#134e63', '#ffdf59')
      label(board.slice(w).join(' '), 2.432, 1.99, -0.897, 2.72, 0.221, '#134e63', '#ffdf59')
    }
    label(it.stop, -3.916, 2.218, 1.031, 0.878, 0.29, '#f7fbf7', '#23425c')
    label('BUS', -3.916, 2.629, 1.031, 0.87, 0.391, '#2875a8', '#fff')
    label(primary, -3.916, 1.886, 1.031, 0.87, 0.298, '#f7cb4b', '#24394a')
    // An arriving rider sees the end of the canopy first. Make both
    // approaches legible, including the actual stop code and service.
    for (const sign of [-1, 1]) {
      const side = (Math.PI / 2) * sign,
        x = sign * 4.573
      label(name, x, 2.908, 0, 2.407, 0.338, '#fffcef', '#123b50', side)
      label(it.stop, x, 2.426, -sign * 0.483, 1.441, 0.58, '#105b69', '#ffffff', side)
      label(primary, x, 2.426, sign * 0.721, 0.966, 0.58, '#ffd243', '#113a51', side)
    }
    label(it.stop + '    ' + name, 2.432, 2.482, -1.154, 2.703, 0.392, '#105b69', '#fffcef', Math.PI)
    label(
      primary +
        '   ·   ' +
        codes
          .filter((v) => v !== primary)
          .slice(0, 5)
          .join('  ') +
        (codes.length > 6 ? '  …' : ''),
      2.432,
      2.038,
      -1.154,
      2.703,
      0.431,
      '#fffcef',
      '#143e54',
      Math.PI,
    )
    g.userData.route = primary
    g.add(signs.mesh())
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
