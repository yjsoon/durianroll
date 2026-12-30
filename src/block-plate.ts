import * as T from 'three'
import type { Flat } from './housing'

// A compact, original address panel sits above the covered walkway. Its
// position, lettering and finish are illustrative. The address comes from HDB.
export function addBlockPlate(group: T.Group, flat: Flat, walkUp: boolean) {
  const [, no, street, postal, , year, x, z] = flat
  const a = flat[10],
    c = Math.cos(a),
    s = Math.sin(a)
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 192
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
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mesh = new T.Mesh(new T.PlaneGeometry(4.32, 1.62), new T.MeshBasicMaterial({ map }))
  const out = walkUp ? 1.21 : 1.11
  mesh.position.set(x - group.position.x + s * out, 4.26, z - group.position.z + c * out)
  mesh.rotation.y = a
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
