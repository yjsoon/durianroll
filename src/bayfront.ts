import * as T from 'three'
import { Art, gem, cream, mat } from './art'
import { mulberry } from './geo'
import type { Relief } from './relief'

// At kilometre scale street furniture is culled. When the camera dives back
// down for the close-up, draw the promenade, verges and lane markings as
// one temporary mesh over the corresponding part of the height field.
// Centre lines sampled from the local OSM-derived chunks (metres east/south).
const sheares = [
  [611, -91],
  [602, -14],
  [591, 72],
  [586, 130],
  [577, 171],
  [564, 215],
  [547, 268],
  [536, 300],
  [510, 361],
  [486, 417],
]
const avenue = [
  [554, -65],
  [530, -8],
  [510, 56],
  [492, 87],
  [478, 113],
  [451, 153],
  [414, 217],
  [380, 280],
  [348, 333],
  [329, 369],
]
const waterfront = [
  [358, -191],
  [329, -174],
  [307, -138],
  [312, -99],
  [336, -50],
  [324, 19],
  [301, 45],
  [263, 78],
  [247, 111],
  [239, 156],
  [194, 222],
]
const lawn = [
  [739, 5],
  [715, 58],
  [697, 128],
  [680, 190],
  [656, 242],
  [635, 264],
  [618, 298],
  [581, 364],
]
export function bayfront(relief?: Relief) {
  const a = new Art(),
    rand = mulberry(556)
  const floor = (x: number, z: number) => relief?.at(x, z) || 0
  // Instance foliage rather than re-transforming tens of thousands of
  // vertices on the exact frame of the hotel pickup.
  const leaf = gem.clone()
  leaf.setAttribute(
    'color',
    new T.BufferAttribute(new Float32Array(leaf.attributes.position.count * 3).fill(1), 3),
  )
  const trees = new T.InstancedMesh(leaf, mat, 1800)
  trees.count = 0
  const dummy = new T.Object3D(),
    tint = new T.Color()
  function crown(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
  ) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.y = angle
    dummy.updateMatrix()
    trees.setMatrixAt(trees.count, dummy.matrix)
    trees.setColorAt(trees.count++, tint.setHex(color))
  }
  function tree(x: number, z: number, size: number) {
    const y = floor(x, z)
    a.box(0x725440, x, y + size * 0.31, z, 0.7, size * 0.75, 0.7)
    crown(0x436f45, x + size * 0.19, y + 0.49, z + size * 0.095, size, 0.09, size * 0.78)
    crown(
      [0x52a958, 0x66b052, 0x468e58, 0x5fa357][Math.floor(rand() * 4)],
      x,
      y + size * 0.61,
      z,
      size * 0.95,
      size * 0.74,
      size * 0.86,
      rand() * 6,
    )
    crown(
      rand() > 0.5 ? 0x99c952 : 0x7fc654,
      x - size * 0.1,
      y + size * 0.79,
      z,
      size * 0.7,
      size * 0.54,
      size * 0.57,
      rand() * 6,
    )
  }
  function way(line: number[][], type: 'shore' | 'dual' | 'park' | 'path') {
    for (let i = 1; i < line.length; i++) {
      const [px, pz] = line[i - 1],
        [nx, nz] = line[i]
      const len = Math.hypot(nx - px, nz - pz),
        dx = (nx - px) / len,
        dz = (nz - pz) / len,
        angle = -Math.atan2(dz, dx)
      const point = (u: number, r: number) => [px + dx * u + dz * r, pz + dz * u - dx * r] as const
      function strip(u: number, l: number, r: number, w: number, h: number, color: number) {
        const [x, z] = point(u, r)
        const slope = (floor(...point(u + l * 0.5, r)) - floor(...point(u - l * 0.5, r))) / l
        a.ground(color, x, floor(x, z) + h + 0.135, z, l + 0.27, w, angle, slope)
      }
      const n = Math.ceil(len / 12)
      for (let j = 0; j < n; j++) {
        const u = ((j + 0.5) * len) / n,
          l = len / n
        if (type === 'dual') {
          strip(u, l, 0, 36, 0.36, 0x779956)
          strip(u, l, 0, 31, 0.57, 0x6a7782)
          strip(u, l, 0, 1.98, 0.84, 0xb3c963)
          for (const side of [-1, 1]) {
            strip(u, l, 15.2 * side, 0.46, 0.84, cream)
            for (const offset of [6, 10.6]) strip(u, l * 0.55, offset * side, 0.33, 0.86, 0xfffae0)
            if (rand() < 0.9) tree(...point(u, (17.8 + rand() * 1.6) * side), 7 + rand() * 6)
          }
        } else if (type === 'shore') {
          strip(u, l, 0, 16, 0.43, 0xe4c69d)
          strip(u, l, -7, 1.45, 0.65, cream)
          strip(u, l, 7, 3.9, 0.66, 0x99c463)
          tree(...point(u, 7.3), 7.4 + rand() * 3.5)
        } else if (type === 'park') {
          strip(u, l, 0, 29, 0.24, 0x89bc66)
          strip(u, l, 0, 4, 0.55, 0xffd79f)
          for (const sign of [-1, 1]) tree(...point(u, (5 + rand() * 8) * sign), 7 + rand() * 9)
        } else strip(u, l, 0, 5, 0.61, 0xffdbab)
      }
    }
  }
  way(avenue, 'dual')
  way(sheares, 'dual')
  way(waterfront, 'shore')
  way(lawn, 'park')
  way(
    [
      [615, 9],
      [672, 73],
      [667, 141],
      [657, 179],
      [635, 222],
      [607, 242],
      [585, 288],
      [544, 359],
    ],
    'park',
  )
  way(
    [
      [238, 172],
      [296, 193],
      [338, 188],
      [389, 187],
      [420, 175],
    ],
    'path',
  )
  way(
    [
      [328, -37],
      [420, -9],
      [484, 26],
      [510, 56],
    ],
    'path',
  )
  way(
    [
      [286, 55],
      [327, 96],
      [381, 125],
      [445, 165],
    ],
    'path',
  )
  for (let i = 0; i < 54; i++) {
    const z = rand() * 339 - 8,
      x = 618 - 0.22 * z + rand() * 27
    if (z > 177 || z < 20 || x > 630) tree(x, z, 6 + rand() * 7)
  }
  const base = a.mesh(false)
  base.add(trees)
  return base
}
