import { marketWings, sengPoh } from './market-wings'
import * as T from 'three'
import { Art, cream, gold, red, teal, ink, mat, gem, white, label } from './art'
import { aisle, deck, hallYaw, hallLocal, hallFloor } from './market'
import { tables, diners as settings } from './stock'
import { eating } from './diners'
import { model, specs } from './props'
import { mulberry, clamp } from './geo'
import type { Game } from './game'

const sage = 0x81cdb7,
  steel = 0x97acb1,
  slate = 0x284349,
  yellow = 0xffbf46
type Menu = [string, string, string, string, number]
const menus: Menu[] = [
  ['Chwee Kueh', '水粿', '#b73822', '$3.00', 42],
  ['Kopi & Teh', '咖啡茶室', '#04796f', '$1.50', 2],
  ['Chicken Rice', '海南鸡饭', '#ba3328', '$4.50', 22],
  ['Fresh Juice', '鲜果汁', '#188952', '$2.50', 27],
  ['Laksa', '叻沙', '#cc4525', '$4.00', 23],
  ['Nasi Lemak', '椰浆饭', '#156e68', '$4.50', 43],
  ['Dim Sum', '点心', '#be383a', '$3.00', 26],
  ['Kaya Toast', '咖椰烤面包', '#2a628b', '$2.00', 25],
  ['Bandung', '玫瑰奶水', '#cc4a60', '$1.80', 24],
  ['Prawn Mee', '虾面', '#bd4523', '$4.50', 44],
]
function poster(
  g: T.Object3D,
  w: number,
  h: number,
  u: number,
  y: number,
  v: number,
  yaw: number,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = Math.round((1024 * h) / w)
  paint(c.getContext('2d')!, c.width, c.height)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
  m.position.set(u, y, v)
  m.rotation.y = yaw
  g.add(m)
  return m
}
function menuBoard(group: T.Group, i: number) {
  const [name, chinese, bg, price] = menus[i]
  poster(group, 3.85, 0.83, 0, 2.365, 0.14, 0, (p, w, h) => {
    p.fillStyle = '#fff2ce'
    p.fillRect(0, 0, w, h)
    p.fillStyle = bg
    p.fillRect(6, 6, w - 12, h - 12)
    p.strokeStyle = '#ffdd94'
    p.lineWidth = 3
    p.strokeRect(15, 15, w - 30, h - 30)
    p.textBaseline = 'middle'
    p.textAlign = 'center'
    p.fillStyle = '#fff5d1'
    p.font = '900 69px "Noto Sans CJK SC",sans-serif'
    p.fillText(chinese.split('').join(' '), w * 0.493, h * 0.327, w * 0.56)
    p.fillStyle = '#fffdf1'
    p.font = '900 87px "Nunito",sans-serif'
    p.fillText(name.toUpperCase(), w * 0.493, h * 0.739, w * 0.59)
    p.fillStyle = '#fff2cc'
    p.fillRect(34, 34, 152, h - 68)
    p.fillStyle = bg
    p.font = '900 35px "Nunito",sans-serif'
    p.fillText('STALL', 110, h * 0.331, 138)
    p.font = '900 49px "Nunito",sans-serif'
    p.fillText('#02-' + (i + 12), 110, h * 0.64, 138)
    p.fillStyle = '#ffdf70'
    p.beginPath()
    p.arc(w - 109, h * 0.5, 75, 0, 2 * Math.PI)
    p.fill()
    p.fillStyle = '#653f28'
    p.font = '900 51px "Nunito",sans-serif'
    p.fillText(price, w - 109, h * 0.53, 129)
  })
}
function displayFood(a: Art, k: number, x: number, y: number, z: number, scale = 1) {
  const s = specs[k][1] * scale
  a.add(model(k), 0xffffff, x, y, z, s, s, s)
}
const palette = [
  0x23967b, 0x238d87, 0xde6244, 0x16945d, 0xd25339, 0x409b87, 0xc53c3d, 0x307aa0, 0xe45b7e, 0xe07935,
]
function stall(i: number, servers: T.BufferGeometry[]) {
  // Local +Z faces the aisle. Separate sign textures are legible up close
  // and all the fixtures in one bay share a single vertex-colour batch.
  const g = new T.Group(),
    a = new Art(),
    c = palette[i]
  const drink = i === 1 || i === 3 || i === 8
  a.box(0x355a59, 0, 1.64, -2.53, 4.02, 3.29, 0.21)
  a.box(0xd9dfce, 0, 1.12, -2.39, 3.83, 2.12, 0.085)
  for (let j = 0; j < 8; j++) a.box(0x9ebdb3, 0, 0.26 + j * 0.26, -2.34, 3.82, 0.015, 0.013)
  for (let j = 0; j < 15; j++) a.box(0x9ebdb3, -1.87 + j * 0.262, 1.14, -2.33, 0.012, 2.09, 0.015)
  for (const side of [-1, 1]) {
    a.box(cream, 1.97 * side, 1.85, -1.22, 0.165, 3.72, 2.77)
    a.box(0x7cb39f, 1.96 * side, 1.39, 0.126, 0.11, 2.78, 0.1)
    a.box(steel, 1.79 * side, 1.43, -0.278, 0.061, 1.14, 0.063)
    a.box(ink, 1.861 * side, 1.146, 0.029, 0.069, 1.44, 0.067)
  }
  a.box(0x315953, 0, 0.44, -0.353, 3.89, 0.874, 0.75)
  for (let j = 0; j < 15; j++) {
    const x = -1.78 + j * 0.254
    for (let h = 0; h < 3; h++)
      a.box(j % 3 === 2 ? 0xcde5d6 : 0xd5ecde, x, 0.217 + h * 0.241, 0.048, 0.245, 0.234, 0.039)
  }
  a.box(steel, 0, 0.076, 0.093, 3.89, 0.15, 0.076)
  a.box(c, 0, 0.823, 0.085, 3.89, 0.094, 0.091)
  a.box(0xd7e3e0, 0, 0.913, -0.34, 3.926, 0.064, 1)
  a.box(white, 0, 0.947, -0.326, 3.95, 0.017, 1)
  // Shutter track, commercial hood and steel workbench.
  a.box(slate, 0, 0.412, -2, 3.7, 0.821, 0.64)
  a.box(steel, 0, 0.871, -2, 3.75, 0.098, 0.709)
  a.box(0x698286, 0.25, 1.925, -1.97, 2.82, 0.36, 0.774)
  for (let j = 0; j < 18; j++) a.box(0x4b6166, -1.01 + j * 0.143, 1.928, -1.576, 0.07, 0.21, 0.039, 0, 0.22)
  a.box(c, 0, 2.36, -0.56, 3.894, 0.891, 1.36)
  a.box(0x283334, 0, 2.841, -0.22, 3.88, 0.112, 0.72)
  for (let j = 0; j < 5; j++) a.box(steel, 0, 2.978 + j * 0.104, -0.056, 3.88, 0.052, 0.19)
  a.box(0xfff7d7, 0, 1.926, -0.175, 3.734, 0.059, 0.098)
  menuBoard(g, i)
  // Working side of the stall.
  const cook = new T.Mesh(servers[i % 4], mat)
  cook.name = 'cook'
  cook.rotation.y = -Math.PI * 0.5
  cook.position.set(-0.426, 0, -1.118)
  g.add(cook)
  for (let j = 0; j < 3; j++) {
    const x = -1.584 + j * 0.215
    for (let k = 0; k < 5; k++) a.cyl(j % 2 ? red : white, x, 0.963 + k * 0.052, -0.16, 0.187, 0.041)
  }
  for (let n = 0; n < 4; n++) {
    const x = -0.968 + n * 0.147
    a.cyl([0xd03526, 0x59261c, 0x148b73, cream][n], x, 1.041, -0.042, 0.096, 0.167)
    a.cyl(gold, x, 1.142, -0.042, 0.068, 0.051)
  }
  // Display case on the right with a trim of bright stainless steel.
  a.box(0x395459, 1.132, 0.99, -0.286, 1.376, 0.08, 0.672)
  for (let j = 0; j < 2; j++) {
    a.box(steel, 1.13, 1.292 + 0.375 * j, -0.308, 1.382, 0.037, 0.66)
    a.box(cream, 1.13, 1.29 + 0.375 * j, 0.026, 1.384, 0.027, 0.036)
  }
  for (const x of [0.46, 1.79])
    for (const z of [-0.613, 0.035]) a.box(0xc5d5d6, x, 1.34, z, 0.036, 0.747, 0.041)
  const k = menus[i][4]
  if (drink) {
    for (let j = 0; j < 3; j++) {
      const x = 0.696 + 0.415 * j
      a.cyl([0xffa327, 0xff6388, 0x97c52a][j], x, 1.43, -0.222, 0.341, 0.35)
      a.cyl(white, x, 1.61, -0.222, 0.37, 0.035)
      a.cyl(ink, x, 1.322, -0.038, 0.047, 0.084)
      a.cyl(cream, x, 1.639, -0.222, 0.08, 0.033)
    }
    for (let j = 0; j < 5; j++) displayFood(a, [2, 27, 24][j % 3], 0.608 + j * 0.251, 1.032, -0.126, 1.25)
  } else if (i === 2) {
    for (let j = 0; j < 3; j++) {
      const x = 0.685 + 0.404 * j
      a.cyl(ink, x, 1.569, -0.248, 0.018, 0.187)
      a.add(gem, j === 1 ? 0xd76828 : 0xffbb5f, x, 1.379, -0.242, 0.284, 0.386, 0.248, 0.14, -0.06)
      for (const s of [-1, 1])
        a.add(gem, 0xd6783c, x + s * 0.118, 1.352, -0.122, 0.097, 0.184, 0.147, 0, s * -0.23)
    }
    a.cyl(0xbd7e40, 1.16, 1.104, -0.223, 0.46, 0.145)
  } else if (i === 0 || i === 5 || i === 9) {
    for (let j = 0; j < 3; j++) displayFood(a, k, 0.683 + 0.42 * j, 1.034, -0.218, 1.22)
    for (let j = 0; j < 2; j++) {
      a.cyl(i === 0 ? 0xb88658 : steel, 0.829 + 0.58 * j, 1.424, -0.276, 0.489, 0.224)
      a.cyl(i === 0 ? 0xe2ad78 : cream, 0.829 + 0.58 * j, 1.552, -0.276, 0.505, 0.052)
      a.cyl(ink, 0.829 + 0.58 * j, 1.601, -0.276, 0.114, 0.071)
    }
  } else {
    for (let j = 0; j < 2; j++)
      for (let q = 0; q < 4; q++) {
        a.cyl(j ? white : 0xbb3029, 0.684 + q * 0.296, 1.07 + j * 0.286, -0.218, 0.251, 0.071)
        for (let b = 0; b < 3; b++)
          a.add(
            gem,
            [0xf0b658, white, 0x83bf4b][(b + q) % 3],
            0.684 + q * 0.296 + 0.065 * Math.sin(b * 2.1),
            1.15 + j * 0.286,
            -0.218 + 0.065 * Math.cos(b * 2.1),
            0.127,
            0.111,
            0.128,
          )
      }
  }
  displayFood(a, k, 0.183, 0.963, -0.053, 1.12)
  for (let j = 0; j < 4; j++) {
    a.cyl(0x92a7a7, 0.296 + j * 0.4, 1.047, -2, 0.343, 0.277)
    a.cyl(0xdce0d0, 0.296 + j * 0.4, 1.197, -2, 0.362, 0.049)
    a.cyl(ink, 0.296 + j * 0.4, 1.24, -2, 0.076, 0.046)
  }
  a.box(0x226853, -1.386, 1.568, 0.045, 0.383, 0.451, 0.045)
  label(g, 'A', -1.386, 1.568, 0.071, 0.341, 0.411, '#2a8961', '#ffffff')
  const fine = a.mesh(false)
  fine.name = 'fine'
  const b = new Art()
  b.box(0x345456, 0, 1.84, -1.51, 3.984, 3.68, 2.77)
  b.box(0xc1e0d4, 0, 0.479, -0.32, 3.912, 0.935, 0.94)
  b.box(c, 0, 0.892, 0.09, 3.91, 0.128, 0.106)
  b.box(cream, 0, 0.985, -0.26, 3.946, 0.088, 0.953)
  b.box(cream, 1.968, 1.72, 0.04, 0.194, 3.48, 0.211)
  b.box(c, 0, 2.36, -0.56, 3.894, 0.891, 1.36)
  b.box(0x859398, 0, 3.106, -0.341, 3.88, 0.53, 0.631)
  for (let z = 0; z < 5; z++)
    b.box([cream, red, yellow, white, cream][z], z * 0.511 - 0.127, 1.164, -0.06, 0.347, 0.302, 0.249)
  const far = b.mesh(false)
  far.name = 'far'
  g.add(fine, far)
  return g
}
function canopy() {
  const g = new T.Group(),
    a = new Art()
  a.box(0xd5dfcf, 12.5, 4.887, -0.45, 43, 0.154, 15)
  for (let i = 0; i < 6; i++) {
    const z = -5.35 + i * 2.18
    a.box(0xc2d6c7, 12.5, 4.756, z, 43, 0.147, 0.203)
    if (i !== 4) a.box(0x5c726e, 13, 4.635, z + 0.238, 42, 0.067, 0.062)
  }
  for (let i = 0; i < 10; i++) {
    const x = i * 4.05 - 5.61
    a.box(cream, x, 4.468, 0.345, 0.279, 0.48, 12.425)
    a.box(0xc8cabb, x, 4.246, 0.345, 0.34, 0.043, 12.47)
    for (const side of [-1, 1]) {
      const z = side === 1 ? 4.02 : -1.41
      for (const u of [-1, 1]) a.box(slate, x + u * 0.708, 3.974, z, 0.018, 0.83, 0.018)
      a.box(slate, x, 3.717, z, 1.84, 0.072, 0.267)
      a.box(0xfffef0, x, 3.64, z, 1.786, 0.104, 0.191)
    }
  }
  g.add(a.mesh(false))
  // Fly the signs on the cross beams. These are scene objects, not a HUD.
  const sign = new T.Group()
  sign.position.set(5.78, 2.984, -0.096)
  sign.rotation.y = -Math.PI / 2
  const b = new Art().box(0x26655d, 0, 0, 0, 5.841, 0.979, 0.156)
  for (const j of [-1, 1]) b.box(ink, 2.351 * j, 0.889, 0, 0.029, 1.23, 0.032)
  poster(sign, 5.76, 0.917, 0, 0, 0.084, 0, (p, w, h) => {
    p.fillStyle = '#fff6db'
    p.fillRect(0, 0, w, h)
    p.fillStyle = '#c33c2d'
    p.fillRect(4, 4, w - 8, h - 8)
    p.strokeStyle = '#ffc864'
    p.lineWidth = 3
    p.strokeRect(11, 11, w - 22, h - 22)
    p.fillStyle = '#fff3c6'
    p.textBaseline = 'middle'
    p.textAlign = 'center'
    p.font = '900 38px "Noto Sans CJK SC", sans-serif'
    p.fillText('中  峇  鲁  熟  食  中  心', w * 0.5, 46, w * 0.67)
    p.font = '900 65px "Nunito",sans-serif'
    p.fillStyle = '#fffaf0'
    p.fillText('TIONG BAHRU FOOD CENTRE', w * 0.5, 108, w * 0.92)
    for (const x of [88, w - 88]) {
      p.strokeStyle = '#ffdb78'
      p.beginPath()
      p.moveTo(x - 32, 46)
      p.lineTo(x + 32, 46)
      p.stroke()
    }
  })
  sign.add(b.mesh(false))
  sign.name = 'hawker-sign'
  g.add(sign)
  for (const u of [19.15, 31.4]) {
    aMarker(g, u, 3.73)
  }
  return g
}
function aMarker(g: T.Group, u: number, y: number) {
  const a = new Art()
  for (const s of [-1, 1]) a.cyl(slate, u, y + 0.444, 1.271 * s, 0.021, 0.739)
  a.box(cream, u, y, 0, 0.153, 0.617, 3.782)
  label(g, '↑   EXIT   •   Seng Poh Rd', u - 0.081, y, 0, 3.696, 0.548, '#14786a', '#fffae2', -Math.PI / 2)
  g.add(a.mesh(false))
}
function floor() {
  const g = new T.Group(),
    a = new Art(),
    r = mulberry(82954)
  a.box(0xb8ada1, 13.5, -0.095, 1.385, 43, 0.18, 12.91)
  // One plane for a tiled terrazzo field. The grout, chips and small floral
  // motifs repeat every 12 tiles. Use the same texture on the CPU path.
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 1024
  const p = c.getContext('2d')!
  p.fillStyle = '#ae9f8e'
  p.fillRect(0, 0, 1024, 1024)
  for (let x = 0; x < 16; x++)
    for (let z = 0; z < 16; z++) {
      p.fillStyle = ['#ebdfc4', '#f3e4c9', '#ecddc1', '#ebe1cd', '#f5e9d0', '#efe4cf'][Math.floor(r() * 6)]
      p.fillRect(x * 64 + 0.72, z * 64 + 0.72, 62.58, 62.58)
      if (x % 4 === 2 && z % 4 === 1) {
        p.save()
        p.translate(x * 64 + 32, z * 64 + 32)
        p.rotate(Math.PI / 4)
        p.fillStyle = '#baae96'
        p.fillRect(-12, -12, 24, 24)
        p.fillStyle = '#e7ceb1'
        p.fillRect(-8, -8, 16, 16)
        p.restore()
      }
    }
  for (let n = 0; n < 11100; n++) {
    p.fillStyle = ['#725e4f22', '#ffffff70', '#c8713f24', '#33786728'][n % 4]
    p.fillRect(r() * 1024, r() * 1024, 1.1 + r() * 2.2, 1 + r())
  }
  const map = new T.CanvasTexture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const tile = new T.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2)
  const surface = new T.MeshLambertMaterial({ map })
  const squares = new T.InstancedMesh(tile, surface, 14),
    m = new T.Matrix4()
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 2; j++)
      squares.setMatrixAt(2 * i + j, m.makeTranslation(-5.57 + 6.4 * i, 0, -1.83 + j * 6.4))
  squares.receiveShadow = true
  g.add(squares)
  for (const z of [-2.976, 0.999, 3.35, 6.6]) {
    a.box(0x298c80, 13, 0.004, z, 43, 0.006, 0.049)
    a.box(0xb3653e, 13, 0.004, z + 0.171, 43, 0.006, 0.032)
    for (let i = 0; i < 106; i++) {
      const x = i * 0.4 - 8
      a.box(i % 2 ? 0x489887 : 0xf2b255, x, 0.005, z + 0.089, 0.073, 0.008, 0.073, Math.PI * 0.25)
    }
  }
  for (const u of [3.24, 12.76, 20.46, 29.8]) {
    a.box(steel, u, 0.006, -2.49, 0.348, 0.012, 0.343)
    for (let n = 0; n < 8; n++) a.box(slate, u - 0.139 + n * 0.039, 0.014, -2.49, 0.014, 0.003, 0.269)
  }
  // The exterior arcade overlooks the open courtyard.
  g.add(a.mesh(false))
  const bays = new T.Group()
  bays.name = 'colonnade'
  g.add(bays)
  const pillars = new Art()
  for (let i = 0; i < 7; i++) {
    const x = i * 6.41 - 5.12
    pillars.box(cream, x, 2.34, 6.95, 0.463, 4.72, 0.412)
    for (let j = 0; j < 9; j++)
      pillars.box(j % 2 === 0 ? sage : 0x61b89b, x, 0.124 + j * 0.224, 6.95, 0.492, 0.212, 0.439)
    pillars.box(teal, x, 2.163, 6.95, 0.52, 0.076, 0.451)
    pillars.box(teal, x, 4.313, 6.95, 0.698, 0.486, 0.764)
    pillars.box(cream, x + 3.22, 0.391, 7, 0.254 + 6.361, 0.758, 0.236)
    pillars.box(0x649984, x + 3.22, 0.784, 7, 6.472, 0.131, 0.283)
    for (let j = 0; j < 26; j++) pillars.box(slate, x + j * 0.252, 0.984, 7, 0.018, 0.439, 0.033)
    pillars.box(steel, x + 3.22, 1.194, 7, 6.452, 0.076, 0.096)
    for (let j = 0; j < 9; j++)
      pillars.add(
        gem,
        [0x339c5c, 0x8acb45, 0x479546, 0x62b139][j % 4],
        x + r() * 6,
        0.49 + r() * 2.28,
        8.47 + r() * 2.47,
        1.02 + r() * 1.4,
        1.39 + r() * 0.74,
        1.84,
      )
  }
  for (let i = 0; i < 3; i++) {
    const x = i * 10.45 - 1.01
    pillars.box(0xb44935, x, 0.648, 7.12, 1.728, 0.376, 0.437)
    for (let j = 0; j < 11; j++) {
      pillars.add(gem, 0x328358, x - 0.69 + j * 0.131, 0.918, 7.12, 0.309, 0.413, 0.33)
      pillars.add(gem, j % 3 === 0 ? gold : 0xfa7785, x - 0.69 + j * 0.131, 1.12, 7.1, 0.124)
    }
  }
  bays.add(pillars.mesh(false))
  const back = new T.Group()
  back.name = 'back'
  g.add(back)
  const rear = new Art()
  rear.box(0xb7d8c4, -7.46, 1.896, 0.54, 0.198, 3.79, 13.51)
  rear.box(teal, -7.312, 0.54, 0.54, 0.133, 1.09, 13.55)
  label(
    back,
    'TRAY RETURN   •   归还碗碟',
    -7.294,
    2.05,
    0.41,
    4.172,
    0.619,
    '#127976',
    '#fff4da',
    Math.PI / 2,
  )
  back.add(rear.mesh(false))
  return g
}
function ramp() {
  const g = new T.Group(),
    a = new Art()
  const slope = Math.atan(deck / 11),
    len = Math.hypot(deck, 11)
  a.box(0x637884, 40.5, -deck * 0.5 - 0.083, 0, len, 0.16, 5.25, 0, -slope)
  a.box(0xcbd7d6, 40.5, -deck * 0.5 - 0.015, 0, len, 0.039, 4.846, 0, -slope)
  for (let i = 0; i < 53; i++) {
    const u = 35.089 + i * 0.207
    a.box(0x8c9da4, u, hallFloor(u) - deck + 0.021, 0, 0.033, 0.021, 4.57, 0, -slope)
  }
  for (const s of [-1, 1]) {
    const rails = new Art()
    rails.box(0x297a76, 40.5, 0.398 - deck * 0.5, 2.45 * s, len, 0.81, 0.138, 0, -slope)
    rails.box(slate, 40.5, 0.91 - deck * 0.5, 2.45 * s, len, 0.116, 0.163, 0, -slope)
    rails.box(yellow, 40.5, 0.023 - deck * 0.5, 2.14 * s, len, 0.027, 0.104, 0, -slope)
    for (let j = 0; j < 9; j++) {
      const u = 35.625 + j * 1.216
      rails.box(steel, u, hallFloor(u) - deck + 0.527, 2.44 * s, 0.083, 0.923, 0.172)
    }
    const side = rails.mesh(false)
    side.name = s > 0 ? 'right' : 'left'
    g.add(side)
  }
  // Apron under the moving walk, visible from the side cutaway.
  a.box(0x3a5a60, 40.5, -deck - 0.074, 0, 11.08, 0.132, 5.21)
  for (let i = 0; i < 22; i++) {
    const x = 35.25 + i * 0.5,
      h = hallFloor(x)
    a.box(0x426565, x, -deck + h * 0.5 - 0.126, 0, 0.5, h + 0.087, 4.94)
    if (i % 3 === 0)
      for (const s of [-1, 1]) a.box(0x8c9c98, x, -deck + h * 0.5 - 0.109, 2.479 * s, 0.091, h + 0.061, 0.059)
  }
  a.box(cream, 46.766, -deck - 0.04, 0, 1.564, 0.084, 4.935)
  for (let i = 0; i < 2; i++) {
    const u = i ? 46.18 : 34.72
    const y = i ? -deck : 0
    for (let j = 0; j < 5; j++)
      for (let n = -9; n <= 9; n++) a.cyl(gold, u + j * 0.058, y + 0.016, n * 0.241, 0.049, 0.032)
  }
  g.add(a.mesh(false))
  return g
}
export class Hall {
  root = new T.Group()
  roof = canopy()
  fans: T.Mesh[] = []
  meals: { group: T.Group; seat: string; id: string; which: number; person: T.Mesh }[] = []
  vapour = new T.InstancedMesh(
    gem,
    new T.MeshBasicMaterial({ color: 0xfffae4, transparent: true, opacity: 0.23, depthWrite: false }),
    60,
  )
  puff = new T.Object3D()
  bays: T.Group[] = []
  interior = floor()
  wall = ramp()
  wings = marketWings(deck)
  approach = sengPoh(deck)
  constructor() {
    const origin = aisle(0, 0)
    this.root.position.set(origin.x, deck + 0.063, origin.z)
    this.root.rotation.y = hallYaw
    this.root.add(this.roof, this.interior, this.wall, this.wings, this.approach)
    this.vapour.frustumCulled = false
    this.root.add(this.vapour)
    const servers = Array.from({ length: 4 }, (_, i) => eating(4 + i, 0))
    for (let i = 0; i < 10; i++) {
      const bay = stall(i, servers)
      bay.position.set(i * 4.05 - 3.62, 0, -3.26)
      this.bays.push(bay)
      this.root.add(bay)
    }
    const fan = new Art()
    for (let i = 0; i < 5; i++) {
      const t = i * Math.PI * 0.4
      fan.box(0x377d76, 0.664 * Math.cos(t), 0, -0.664 * Math.sin(t), 1.101, 0.039, 0.17, t, 0, 0.091)
      fan.box(0x94e0c9, 1.13 * Math.cos(t), 0, -1.13 * Math.sin(t), 0.114, 0.044, 0.17, t)
    }
    fan.cyl(0x315b58, 0, 0.396, 0, 0.053, 0.796)
    fan.cyl(teal, 0, -0.015, 0, 0.36, 0.156)
    fan.cyl(cream, 0, -0.117, 0, 0.258, 0.076)
    const geom = fan.geo()
    for (let i = 0; i < 6; i++) {
      const m = new T.Mesh(geom, mat)
      m.position.set(i * 6.648 - 2.61, 3.548, 1.46)
      this.roof.add(m)
      this.fans.push(m)
    }
    const diners = Array.from({ length: 4 }, (_, i) => eating(i, 0))
    for (const [i, t] of tables.entries()) {
      for (const { j, which, chair, angle } of settings(i, t)) {
        const a = new Art(),
          g = new T.Group(),
          b = new T.Mesh(diners[which], mat)
        g.position.set(t.u + 0.77 * Math.cos(angle), 0, t.v + 0.77 * Math.sin(angle))
        g.rotation.y = Math.PI - angle
        b.castShadow = true
        if (j === 0) {
          a.cyl(0xbd3e2b, 0.76, 0.826, 0.038, 0.119, 0.146)
          for (let k = 0; k < 8; k++)
            a.box(
              0x854f33,
              0.736 + (k % 3) * 0.022,
              0.941,
              0.016 + Math.floor(k / 3) * 0.025,
              0.013,
              0.228,
              0.013,
              0,
              0.13 * Math.sin(k),
            )
          a.box(cream, 0.826, 0.788, 0.146, 0.183, 0.066, 0.117)
        }
        g.add(b, a.mesh(false))
        this.root.add(g)
        this.meals.push({ group: g, id: t.id, seat: t.id + 's' + chair, which, person: b })
      }
    }
  }
  cover(g: Game, cam: T.Vector3) {
    if (!this.root.visible) return
    const eye = hallLocal(cam.x, cam.z),
      p = hallLocal(g.x, g.z)
    const h = cam.y - deck,
      y = hallFloor(p.u) - deck + g.d * 0.52
    const du = eye.u - p.u,
      dv = eye.v - p.v,
      dist = Math.hypot(du, dv)
    const line = (v: number) => clamp((v - p.v) / (dv || 0.00001), 0, 1)
    const wings = this.wings
    const side = (s: number) => {
      if (s * eye.v < 2.17 || p.u < 30.4) return true
      const f = line(2.47 * s)
      if (p.u + f * du > 48.9 + g.d * 0.55) return true
      return y + (h - y) * f > 1.43 + g.d * 0.45 && (p.u < 43 || y + (h - y) * line(8 * s) > 4.1)
    }
    wings.left.visible = side(-1)
    wings.right.visible = side(1)
    wings.canopy.visible = eye.v < 8 || y + (h - y) * line(8) > 4.25 + g.d * 0.4
    this.roof.visible = !this.cutaway && g.d < 1.89 && h < 3.62
    this.roof.getObjectByName('hawker-sign')!.visible =
      p.u < 7.35 && !(Math.abs(eye.u - 5.78) < 1.2 && Math.abs(eye.v) < 4.1)
    this.interior.getObjectByName('back')!.visible = eye.u > -7.04
    this.interior.getObjectByName('colonnade')!.visible = eye.v < 6.48 || y + (h - y) * line(6.7) > 5.04
    this.wall.getObjectByName('left')!.visible = eye.v > -2.21 || p.u < 32
    this.wall.getObjectByName('right')!.visible = eye.v < 2.21 || p.u < 32
    if (eye.v < -2.97 && y + (h - y) * line(-3.2) < 4.2) {
      const start = p.u + line(-2.93) * du,
        end = p.u + line(-6.21) * du
      for (const b of this.bays)
        if (b.position.x > Math.min(start, end) - 3.11 && b.position.x < Math.max(start, end) + 3.11)
          b.visible = false
    }
    for (const { group } of this.meals) {
      if (!group.visible) continue
      const x = group.position.x - p.u,
        z = group.position.z - p.v,
        f = (x * du + z * dv) / (dist || 0.01)
      if (f <= 0 || f >= dist + 0.43 || y + ((h - y) * f) / dist > 1.94 + g.d * 0.24) continue
      if (Math.abs(x * dv - z * du) / dist < 0.44 + g.d * 0.3) group.visible = false
    }
  }
  private cutaway = false
  showRamp() {
    this.root.visible = true
    this.cutaway = true
    for (const c of this.root.children) c.visible = c === this.wall
  }
  update(g: Game) {
    if (this.cutaway) {
      for (const c of this.root.children) c.visible = true
      this.cutaway = false
    }
    this.root.visible = g.indoors
    if (!this.root.visible) return
    const { u } = hallLocal(g.x, g.z)
    this.approach.visible = u < 19
    this.roof.visible = g.d < 1.89
    this.roof.getObjectByName('hawker-sign')!.visible = u < 7.35
    for (const [j, fan] of this.fans.entries()) fan.rotation.y = g.streetTime * (j % 2 ? 3.7 : 4.1)
    const steam = this.vapour,
      ob = this.puff
    const t = g.streetTime
    steam.count = 0
    for (const [i, b] of this.bays.entries()) {
      const d = Math.abs(b.position.x - u)
      b.visible = d < 29
      if (!b.visible) continue
      const close = d < 12
      b.getObjectByName('fine')!.visible = close
      b.getObjectByName('far')!.visible = !close
      const person = b.getObjectByName('cook') as T.Mesh
      person.visible = close
      if (!close) continue
      person.geometry = eating(4 + (i % 4), t * (1.73 + (i % 3) * 0.73) + i * 2.18)
      if ([1, 3, 8].includes(i)) continue
      for (let j = 0; j < 5; j++) {
        const f = (t * 0.75 + j * 0.2 + i * 0.1847) % 1
        const m = Math.sin(f * Math.PI) * 0.149
        ob.position.set(
          b.position.x + 0.167 + 0.063 * Math.sin(7 * f + i),
          1.08 + f * 0.65,
          -3.32 + 0.074 * Math.cos(f * 6.1),
        )
        ob.scale.set(m, m * 0.92, m * 0.73)
        ob.rotation.y = f * 3.7
        ob.updateMatrix()
        steam.setMatrixAt(steam.count++, ob.matrix)
      }
    }
    steam.instanceMatrix.needsUpdate = true
    for (const [i, { group, id, seat, person, which }] of this.meals.entries()) {
      group.visible = !g.taken.has(id) && !g.taken.has(seat) && Math.abs(group.position.x - u) < 16
      if (group.visible) person.geometry = eating(which, t * (1.26 + (i % 5) * 0.286) + i * 2.666)
    }
  }
}
