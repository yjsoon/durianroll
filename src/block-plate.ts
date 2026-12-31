import * as T from 'three'
import type { Flat } from './housing'
import { neighbourPlate } from './swarm/block-stories'

// A compact, original address panel sits above the covered walkway. Its
// position, lettering and finish are illustrative. The address comes from HDB.
export type GableNumber = { x: number; y: number; z: number; yaw: number; width: number; accent: number }
export function addBlockPlate(group: T.Group, flat: Flat, walkUp: boolean, end?: GableNumber) {
  const [, no, street, postal, , year, x, z] = flat
  const a = flat[10],
    c = Math.cos(a),
    s = Math.sin(a)
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = end ? 400 : 192
  const p = canvas.getContext('2d')!
  const color = walkUp ? '#156359' : year < 1985 ? '#245591' : year < 2000 ? '#175b72' : '#1a475f'
  const ink = walkUp ? '#fef6d9' : '#fffefa'
  p.fillStyle = ink
  p.fillRect(0, 0, 512, 192)
  p.fillStyle = color
  p.fillRect(5, 5, 502, 182)
  p.fillStyle = ink
  p.fillRect(10, 10, 492, 172)
  const left = no.length <= 2 ? 158 : 208
  p.fillStyle = color
  p.fillRect(left, 14, 498 - left, 164)
  p.fillRect(16, 16, left - 33, 23)
  p.textBaseline = 'middle'
  p.textAlign = 'center'
  p.fillStyle = ink
  p.font = '900 19px Nunito, sans-serif'
  p.fillText('B L O C K', left / 2 + 4, 29)
  p.fillStyle = color
  p.font = '900 105px Nunito, sans-serif'
  p.fillText(no, left / 2 + 4, 111, left - 18)
  const width = 476 - left
  const mid = (left + 498) / 2
  const name = street.toUpperCase()
  const lines = name.length > 13 ? breakStreet(name) : [name]
  p.fillStyle = ink
  p.font = '900 43px Nunito, sans-serif'
  for (let i = 0; i < lines.length; i++)
    p.fillText(lines[i], mid, 77 + 44 * (i - (lines.length - 1) * 0.5), width)
  p.fillStyle = walkUp ? '#b4e3c0' : '#fce19c'
  p.font = '800 27px Nunito, sans-serif'
  p.fillText(postal.split('').join(' '), mid, 147, width)
  neighbourPlate(p, flat)
  if (end) {
    p.fillStyle = '#fff7dd'
    p.fillRect(0, 192, 512, 208)
    p.fillStyle = '#' + end.accent.toString(16).padStart(6, '0')
    p.fillRect(0, 198, 512, 11)
    p.fillRect(0, 383, 512, 11)
    p.fillStyle = '#194158'
    p.font = '900 195px Nunito, sans-serif'
    p.fillText(no, 256, 303, 470)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  // Both panels share the same draw and lifetime. Build in block space to
  // avoid putting a second address panel on every little return wall.
  const geo = new T.BufferGeometry()
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  function sign(
    cx: number,
    y: number,
    cz: number,
    yaw: number,
    w: number,
    h: number,
    top: number,
    bottom: number,
  ) {
    const k = vertices.length / 3
    for (const v of [1, -1])
      for (const u of [-1, 1]) {
        vertices.push(cx + Math.cos(yaw) * u * w * 0.5, y + v * h * 0.5, cz - Math.sin(yaw) * u * w * 0.5)
        uv.push((u + 1) * 0.5, 1 - (v > 0 ? top : bottom) / canvas.height)
      }
    indices.push(k, k + 2, k + 1, k + 2, k + 3, k + 1)
  }
  const out = walkUp ? 1.21 : 1.11
  sign(x - group.position.x + s * out, 4.26, z - group.position.z + c * out, a, 4.32, 1.62, 0, 192)
  if (end) sign(end.x, end.y, end.z, end.yaw, end.width, end.width * 0.396, 196, 396)
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ map }))
  mesh.name = 'Blk ' + no + ' ' + street
  mesh.userData.blockPlate = true
  group.add(mesh)
}

function breakStreet(name: string) {
  const words = name.split(' ')
  let cut = 1
  for (let i = 2; i < words.length; i++) {
    if (
      Math.abs(words.slice(0, i).join(' ').length - name.length / 2) <
      Math.abs(words.slice(0, cut).join(' ').length - name.length / 2)
    )
      cut = i
  }
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')]
}
