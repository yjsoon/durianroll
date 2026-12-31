import * as T from 'three'
import { Art, mat } from '../../art'
import boards from './boards.json'

// A navy pedestrian panel with a reflective yellow arrow. The reverse
// uses attraction brown and reads from its own right-hand axis.
function panel(p: CanvasRenderingContext2D, face: (typeof boards)[number]['front'], back: boolean) {
  const fork = face.arrows.length === 2
  p.fillStyle = '#162e40'
  p.fillRect(0, 0, 256, 112)
  p.fillStyle = '#fff8dd'
  p.beginPath()
  p.roundRect(4, 4, 248, 104, 7)
  p.fill()
  p.fillStyle = back ? '#824023' : '#003552'
  p.beginPath()
  p.roundRect(7, 7, 242, 98, 5)
  p.fill()
  const text = (word: string, x: number, y: number, size: number, width: number) => {
    p.fillStyle = '#fffef2'
    p.font = `bold ${size}px Arial, sans-serif`
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    p.fillText(word, x, y, width)
  }
  const arrow = (x: number, y: number, i: number, scale: number) => {
    p.save()
    p.translate(x, y)
    p.rotate((face.arrows[i] * Math.PI) / 4)
    p.scale(scale, scale)
    p.fillStyle = '#ffdb46'
    p.beginPath()
    for (const [u, v] of [
      [0, -27],
      [27, 0],
      [19, 8],
      [6, -5],
      [6, 25],
      [-6, 25],
      [-6, -5],
      [-19, 8],
      [-27, 0],
    ])
      p.lineTo(u, v)
    p.fill()
    p.restore()
  }
  if (fork) {
    text(face.title, 128, 27, 32, 218)
    for (let i = 0; i < 2; i++) {
      const y = 57 + i * 31
      arrow(33, y, i, 0.52)
      text(i ? 'Cross' : 'Link', 109, y, 28, 96)
      text(face.metres[i] + ' m', 198, y, 26, 83)
    }
  } else {
    const right = face.arrows[0] > 0
    const x = right ? 101 : 155
    arrow(right ? 211 : 45, 56, 0, 1.17)
    text(face.title, x, 37, 36, 167)
    text(face.metres[0] + ' m', x, 79, 34, 160)
  }
}

// A short folded-metal rain hood, cantilevered from the sign post.
function hood(side: number) {
  const a = new Art()
  a.box(0x536570, 0, 3.61, 0, 0.14, 1.08, 0.14)
  for (let i = 0; i < 10; i++)
    a.box(i % 2 ? 0x389e99 : 0x5ebeb3, -side * 2.08, 4.18, i * 0.66 - 2.97, 4.58, 0.12, 0.662)
  for (const sign of [-1, 1]) {
    a.box(0xffedb9, -side * 2.08, 4.08, sign * 3.3, 4.61, 0.22, 0.12)
    a.box(0x21495c, -side * 2.08 + sign * 2.25, 4.08, 0, 0.13, 0.2, 6.6)
  }
  a.box(0x52677a, -side * 2, 3.99, 0, 4.4, 0.23, 0.19)
  const mesh = new T.Mesh(a.geo().scale(1 / 3.16, 1 / 3.16, 1 / 3.16), mat)
  mesh.matrixAutoUpdate = false
  return mesh
}

export class WalkingPanels {
  private positions = new T.Float32BufferAttribute(new Float32Array(boards.length * 24), 3)
  private v = new T.Vector3()
  private panels: T.Mesh
  private shades = new Map<number, T.Mesh>()
  constructor(root: T.Group) {
    const sheet = document.createElement('canvas')
    sheet.width = 2048
    sheet.height = 1024
    const p = sheet.getContext('2d')!
    const geo = new T.BufferGeometry(),
      uv: number[] = [],
      indices: number[] = []
    for (const [i, b] of boards.entries()) {
      if (b.shade) {
        const mesh = hood(b.shade)
        mesh.visible = false
        this.shades.set(i, mesh)
        root.add(mesh)
      }
      for (const k of [0, 1]) {
        const slot = i * 2 + k,
          x = (slot % 8) * 256,
          y = Math.floor(slot / 8) * 128
        p.save()
        p.translate(x, y)
        panel(p, k ? b.back : b.front, !!k)
        p.restore()
        for (const v of [110, 2])
          for (const u of [2, 254]) uv.push((x + u) / sheet.width, 1 - (y + v) / sheet.height)
        const j = slot * 4
        indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
      }
    }
    geo.setAttribute('position', this.positions)
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(indices)
    const map = new T.CanvasTexture(sheet)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    this.panels = new T.Mesh(geo, new T.MeshBasicMaterial({ map }))
    this.panels.name = 'Walking directions'
    this.panels.frustumCulled = false
    root.add(this.panels)
  }
  begin() {
    this.positions.array.fill(0)
    this.panels.visible = false
    for (const mesh of this.shades.values()) mesh.visible = false
  }
  place(i: number, m: T.Matrix4 | undefined, diameter: number) {
    if (m) this.panels.visible = true
    let j = i * 8
    for (const side of [1, -1])
      for (const h of [1.58, 2.76])
        for (const x of [-1.56, 1.56]) {
          if (m)
            this.v
              .set(side * x, h, side * 0.07)
              .divideScalar(3.16)
              .applyMatrix4(m)
          else this.v.setScalar(0)
          this.positions.setXYZ(j++, this.v.x, this.v.y, this.v.z)
        }
    this.panels.geometry.boundingSphere = null
    this.positions.needsUpdate = true
    const cover = this.shades.get(i)
    if (cover) {
      // Fold the lightweight hood away before a loaded shell reaches it.
      cover.visible = !!m && diameter < 2.9
      if (!m) return
      cover.matrix.copy(m)
      cover.matrixWorldNeedsUpdate = true
    }
  }
}
