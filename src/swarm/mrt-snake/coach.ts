import * as T from 'three'
import { Art } from '../../art'
import type { RailItem } from '../../mrt-data'

// Flexible concertina between the two rigid coach ends. Local +X points
// toward car zero except on the last cab, which faces outwards.
let folds: T.BufferGeometry | undefined
export function gangway(o: T.Object3D, a: RailItem, b: RailItem, n: number) {
  const u = (a.s / 2 - 0.65) * (n === 5 ? -1 : 1), v = b.s / 2 - 0.65
  const x = a.x + Math.cos(a.yaw) * u, z = a.z - Math.sin(a.yaw) * u
  const y = a.lift! + Math.tan(a.tilt) * u
  const dx = b.x - Math.cos(b.yaw) * v - x, dz = b.z + Math.sin(b.yaw) * v - z
  const dy = b.lift! - Math.tan(b.tilt) * v - y
  o.position.set(x + dx / 2, o.position.y + y - a.lift! + dy / 2, z + dz / 2)
  o.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), 'YXZ')
  o.scale.set(Math.hypot(dx, dy, dz), 1, 1)
  if (!folds) {
    const art = new Art()
    art.box(0x142637, 0, 1.96, 0, 1, 2.58, 2.42)
    for (let i = -2; i <= 2; i++) art.box(0x516273, i * 0.116, 1.96, 0, 0.046, 2.72, 2.57)
    folds = art.geo()
    folds.name = 'MRT bellows'
  }
  return folds
}

// A faceted gold pin above the currently catchable end. Large enough to
// follow from the high chase camera; no sprite, timer or additional texture.
let pin: T.BufferGeometry | undefined
export function tailPin(o: T.Object3D, d: number, time: number) {
  if (!pin) {
    const art = new Art()
    art.cyl(0x143e48, 0, 0, 0, 0.96, 0.22, 0.96)
    art.cyl(0xffc329, 0, 0.14, 0, 0.9, 0.13, 0.9)
    for (const s of [-1, 1]) {
      art.box(0x143e48, 0, 0.23, s * 0.119, 0.43, 0.061, 0.18, s * 0.49)
      art.box(0xfff9cd, 0, 0.27, s * 0.119, 0.32, 0.04, 0.087, s * 0.49)
    }
    art.cyl(0xffcf33, 0, -0.42, 0, 0.11, 0.72, 0.11)
    pin = art.geo()
  }
  o.position.y += 4.5 + d * (1.38 + 0.026 * Math.sin(time * 4))
  o.rotation.z = 0.37
  o.scale.setScalar(d * 0.33)
  return pin
}

// The code in the ID denotes the original path, not necessarily the
// current direction. Turn the boards with the driving lights at a terminus.
export function destination(car: RailItem) {
  const code = car.id.split(':')[1]
  const inbound = (code[2] === '1') !== car.reversed
  if (code.startsWith('CG')) return inbound ? 'Tanah Merah' : 'Changi Airport'
  if (code.startsWith('NS')) return inbound ? 'Jurong East' : 'Marina South Pier'
  return inbound ? 'Pasir Ris' : 'Tuas Link'
}

export function display(title: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 48
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#101a29'
  ctx.fillRect(0, 0, 256, 48)
  ctx.font = '900 36px Nunito, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffcf58'
  ctx.fillText(title, 128, 36, 244)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const art = new Art(), plane = new T.PlaneGeometry()
  art.add(plane, 0xffffff, 11.86, 3.055, 0, 2.34, 0.398, 1, Math.PI / 2)
  for (const side of [-1, 1])
    art.add(plane, 0xffffff, 4.9, 2.77, side * 1.605, 2.94, 0.55, 1, side === 1 ? 0 : Math.PI)
  const geo = art.geo()
  const uv = Array.from(plane.attributes.uv.array)
  geo.setAttribute('uv', new T.Float32BufferAttribute([...uv, ...uv, ...uv], 2))
  const panel = new T.Mesh(geo, new T.MeshBasicMaterial({ map: texture }))
  panel.name = title
  return panel
}
