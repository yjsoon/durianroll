/**
 * A single, original window and lettering atlas. No network, photo textures,
 * or commercial logo artwork. Slots occupy whole power-of-two cells so a
 * far-away frontage samples its own average colour through the mip chain.
 */
import * as T from 'three'
import { mulberry } from './geo'
import { towerLetters } from './swarm/tower-crowns/lettering'

type Pattern = 'square' | 'ribbon' | 'fin' | 'curtain' | 'terrace' | 'mesh' | 'lobby' | 'stripes'
type Glazing = [Pattern, string, string, string, number, number]

// Finish, dark glass, reflected sky, mullions, number of modules, number of levels.
const panels = {
  limestone: ['square', '#243d55', '#54889b', '#f9eedc', 16, 64],
  ivory: ['square', '#2a4353', '#58788c', '#fffcf5', 14, 64],
  concrete: ['ribbon', '#274662', '#6099b0', '#f6e3c2', 15, 48],
  granite: ['ribbon', '#172c51', '#3f6685', '#cc987f', 15, 66],
  blue: ['curtain', '#153a66', '#527fac', '#377aa6', 21, 50],
  electric: ['curtain', '#17396b', '#7eacc9', '#2b4b83', 20, 48],
  marine: ['fin', '#264d63', '#50a7ba', '#5e8d99', 24, 50],
  silver: ['fin', '#3a6079', '#9fc6c8', '#f2f3ec', 24, 57],
  jade: ['curtain', '#1f524d', '#61bdad', '#467674', 23, 50],
  sail: ['terrace', '#3b6477', '#82c4d4', '#d0dfd9', 22, 72],
  reef: ['ribbon', '#1c5279', '#78bdd3', '#ccdcd8', 21, 55],
  amber: ['terrace', '#583921', '#b57b35', '#ffc863', 18, 54],
  citi: ['stripes', '#2c4671', '#568db3', '#d6f0ff', 16, 46],
  lattice: ['mesh', '#a92723', '#df4726', '#ff9966', 26, 42],
  leaves: ['mesh', '#367f45', '#8bc143', '#6f9735', 33, 52],
  garden: ['curtain', '#33594d', '#80b99c', '#a0d6c8', 23, 48],
  ice: ['fin', '#336689', '#92cce2', '#7faeca', 22, 50],
  cobalt: ['ribbon', '#153364', '#416fa1', '#f7f0e2', 16, 43],
  dusk: ['curtain', '#253244', '#4c5c78', '#2d415b', 19, 50],
  copper: ['stripes', '#1c4765', '#4f7f99', '#ebb394', 18, 56],
  marble: ['lobby', '#20364e', '#81aec5', '#e7dbca', 14, 8],
  mall: ['lobby', '#234252', '#6babb5', '#7895a2', 14, 8],
  black: ['fin', '#233344', '#516476', '#71929c', 21, 54],
  steel: ['ribbon', '#2f506a', '#7192b4', '#d2dbe5', 17, 44],
} satisfies Record<string, Glazing>

type Sign = [string, string, string]
const signs = {
  sgx: ['SGX', '#064682', '#fafffe'],
  shouse: ['SHENTON HOUSE', '#a34a25', '#fffbdd'],
  vfive: ['V  ON SHENTON', '#134149', '#f0fbec'],
  robin: ['ROBINSON', '#254762', '#fffefa'],
  afro: ['AFRO ASIA', '#132e31', '#f2e7c6'],
  uob: ['UOB', '#fdf7ed', '#d32935'],
  ocbc: ['OCBC Bank', '#fff4e2', '#d82128'],
  one: ['ONE RAFFLES PLACE', '#163348', '#fff2cf'],
  republic: ['REPUBLIC PLAZA', '#5e4336', '#fff1da'],
  jp: ['J.P. Morgan', '#31485f', '#fffbee'],
  spring: ['CapitaSpring', '#172e41', '#e4f8be'],
  green: ['CapitaGreen', '#245943', '#fff6da'],
  cap: ['CapitaLand', '#4c403f', '#fff6da'],
  citi: ['citi', '#eaf5fe', '#133767'],
  westin: ['WESTIN', '#3b5864', '#fffbed'],
  mizuho: ['MIZUHO', '#203978', '#ffffff'],
  may: ['Maybank', '#ffc00a', '#322812'],
  boc: ['BANK OF CHINA', '#faf5e3', '#c5202f'],
  myp: ['MYP', '#135451', '#fff5db'],
  land: ['SINGAPORE LAND', '#255873', '#ffffff'],
  db: ['Deutsche Bank', '#0e3f57', '#fcfbff'],
  ofc: ['OCEAN FINANCIAL CENTRE', '#143e52', '#ecf5f9'],
  ntuc: ['NTUC', '#eff3e4', '#de2326'],
  collyer: ['16 COLLYER QUAY', '#14314d', '#f8f7f8'],
  oue: ['OUE', '#2a3850', '#f8f7ef'],
  sc: ['Standard Chartered', '#103d65', '#fffefa'],
  dbs: ['DBS', '#bd1322', '#ffffff'],
  hsbc: ['HSBC', '#ffffff', '#b8202b'],
  ioi: ['IOI', '#246795', '#fffefa'],
  guoco: ['Guoco Tower', '#132f48', '#ffffff'],
  sofitel: ['SOFITEL', '#5a4d3a', '#ffefd6'],
  oasia: ['oasia hotel', '#bc4326', '#ffffff'],
  fraser: ['Frasers Tower', '#295970', '#fffdfa'],
  sail: ['THE SAIL', '#15475e', '#fffdeb'],
  mbfc: ['MARINA BAY FINANCIAL CENTRE', '#193964', '#f4faff'],
  marina: ['MARINA ONE', '#143637', '#f7e3b0'],
  shenton: ['ONE SHENTON', '#12304f', '#ffc862'],
  site: ['8 SHENTON WAY', '#193c46', '#ffffff'],
  quay: ['ONE RAFFLES QUAY', '#183a52', '#ffffff'],
  capital: ['CAPITAL TOWER', '#7b4d35', '#fff7ea'],
  six: ['SIX BATTERY ROAD', '#442e28', '#fff7ea'],
  square: ['ASIA SQUARE', '#1e3e5c', '#ffffff'],
  beds: ['MARINA BAY RESIDENCES', '#1e5571', '#fff6e5'],
  suites: ['MARINA BAY SUITES', '#232546', '#fff3db'],
  ab: ['ONE MARINA BOULEVARD', '#183648', '#fff8e2'],
  keppel: ['Keppel', '#284972', '#fff4ef'],
  newport: ['NEWPORT', '#14373f', '#ffeece'],
  brewery: ['LeVeL33', '#263850', '#fff4df'],
  uic: ['UIC BUILDING', '#123e45', '#fff5cf'],
} satisfies Record<string, Sign>

export type Skin = keyof typeof panels
export type Lettering = keyof typeof signs
export type Patch = [number, number, number, number]
const slot = (k: number) => [(k % 8) * 256, Math.floor(k / 8) * 512]
const plate = (k: number) => [(k % 8) * 256, 1536 + Math.floor(k / 8) * 64]
// Four compact detailing sheets for overhead views. Leave the lower
// right corner white so vertex-coloured solids have a clean texel.
const roofStarts = { service: 0, solar: 128, planted: 256, silver: 384 }
export type Roof = keyof typeof roofStarts
export const roofUv = (key: Roof, u: number, v: number) => [roofStarts[key] + 4 + 120 * u, 1924 + 120 * v]
export const flat: Patch = [1840, 1940, 1840, 1940]
export function entrance(variant: number): Patch {
  const x = 512 + variant * 256
  return [x + 2, 2046, x + 254, 1922]
}

const frames = Object.keys(panels) as Skin[]
// Share the exact pane layout with the window lights. The rest of the
// sheet belongs to lettering, roof finishes and flat vertex colours.
export function officePanels(
  draw: (x: number, y: number, type: Pattern, cols: number, levels: number, index: number) => void,
) {
  frames.forEach((key, index) => {
    const [x, y] = slot(index)
    const [type, , , , cols, levels] = panels[key]
    draw(x, y, type, cols, levels, index)
  })
}
const labels = Object.keys(signs) as Lettering[]
const rows = new Map(frames.map((name, i) => [name, slot(i)]))
// The six sign rows are full. Use the spare cell after the four doors.
const plaques = new Map(labels.map((name, i) => [name, name === 'uic' ? [1536, 1920] : plate(i)]))

/** Coordinates in sheet pixels, measured from the top left. */
export function pane(name: Skin, span: number, height: number, levels?: number): Patch {
  const [x, y] = rows.get(name)!
  const [type, , , , cols, count] = panels[name]
  const length = type === 'square' ? 2.45 : type === 'lobby' ? 3.35 : type === 'terrace' ? 2.85 : 2.1
  const w = Math.max(1, Math.min(cols, Math.round(span / length)))
  const h = Math.max(1, Math.min(count, levels ?? Math.round(height / (type === 'terrace' ? 3.35 : 4.35))))
  return [x + 4, y + 508, x + 4 + (248 * w) / cols, y + 508 - (504 * h) / count]
}

export function letters(name: Lettering): Patch {
  const [x, y] = plaques.get(name)!
  return [x + 3, y + 61, x + 253, y + 3]
}

let shared: T.MeshLambertMaterial | undefined
let untextured: T.MeshLambertMaterial | undefined
// During the market opening, paint one strip at a time. A jump into the
// CBD can finish the very same canvas synchronously. Only a completed
// atlas can be uploaded or shared between tower models.
let atlas: Generator<void, T.MeshLambertMaterial> | undefined
export function warmCbdAtlas() {
  if (shared || typeof document === 'undefined') return false
  const part = (atlas ??= paintAtlas()).next()
  if (part.done) {
    shared = part.value
    atlas = undefined
  }
  return true
}
export function cbdMaterial() {
  if (shared) return shared
  // The physics suite imports the catalogue without creating a canvas.
  if (typeof document === 'undefined')
    return (untextured ??= new T.MeshLambertMaterial({ vertexColors: true }))
  while (!shared) warmCbdAtlas()
  return shared as T.MeshLambertMaterial
}
function* paintAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  // Paint on the CPU. A GPU canvas puts all of this off until the sheet is
  // first used, and a slow graphics card then held up that frame by a second.
  const p = canvas.getContext('2d', { willReadFrequently: true })!
  const rand = mulberry(56201)
  function rect(ink: string, x: number, y: number, w: number, h: number) {
    p.fillStyle = ink
    p.fillRect(x, y, w, h)
  }
  rect('#ffffff', 0, 0, 2048, 2048)
  yield
  for (const key of frames) {
    const [type, shadow, sky, wall, cols, levels] = panels[key]
    const [x, y] = rows.get(key)!
    const w = 248 / cols,
      h = 504 / levels
    p.save()
    p.translate(x, y)
    rect(shadow, 0, 0, 256, 512)
    const glaze = p.createLinearGradient(0, 480, 0, -40)
    glaze.addColorStop(0, shadow)
    glaze.addColorStop(0.68, sky)
    glaze.addColorStop(1, shadow)
    p.fillStyle = glaze
    p.fillRect(2, 2, 252, 508)
    if (type === 'square') rect(wall, 3, 3, 250, 506)
    for (let i = 0; i < cols; i++) {
      const u = 4 + w * i
      const tint = rand() < 0.5 ? '#f2ffff10' : '#14275318'
      rect(tint, u, 3, w, 506)
      for (let j = 0; j < levels; j++) {
        const v = 4 + h * j
        const r = rand()
        if (type === 'mesh') {
          if (key === 'leaves') {
            rect(r > 0.85 ? '#b5d83b' : r > 0.5 ? '#38873b' : '#67af36', u, v, w + 1, h + 1)
            rect(r < 0.25 ? '#14662f' : '#8eca4b', u + w * 0.18, v, w * 0.74, h * 0.64)
          } else {
            rect(r < 0.38 ? '#b0211388' : '#ed4d32aa', u, v, w, h)
          }
          continue
        }
        if (type === 'square') {
          rect('#192f45', u + 3.5, v + 1.36, w - 7, h - 2.7)
          rect(r < 0.2 ? sky : shadow, u + 3.5, v + 2.15, w - 7, h - 3.52)
          if (r > 0.91) rect('#97c0c4', u + 3.6, v + 1.5, w - 7.2, 1.8)
        } else if (type === 'lobby') {
          rect(wall, u, v, 2.9, h)
          rect('#131f31', u, v, w, 8)
          rect('#ffeca3', u + 4, v + 9, w - 7, 1.8)
          rect(r < 0.6 ? '#305c75' : '#54808b', u + 3, v + h * 0.61, w - 4, h * 0.38)
          rect('#1c3853', u + 3, v + h * 0.61, w - 3, 2.2)
          rect('#b7cfcb', u + 3, v + 14, w - 4, 1.6)
          // Warm interior lights, brise-soleil, stone plinth and low
          // planters. They vary from bay to bay on the retail podiums.
          if (r < 0.21) {
            rect('#e4cb8c', u + 4, v + 23, w - 5, 1.4)
            rect('#d8bb7f', u + 4, v + 28, w - 5, 1.4)
            rect('#9f9278', u + 4, v + 33, w - 5, 1.4)
          }
          if (r > 0.61) {
            rect('#2a4140', u + 5, v + h - 11, w - 8, 7)
            rect('#478147', u + 5, v + h - 14, w - 9, 5)
            rect('#84b05a', u + 7, v + h - 17, w - 12, 5)
          } else {
            rect('#143249', u + 4, v + h - 9, w - 5, 5)
            if (r > 0.49) rect('#f0bc73', u + 5, v + h - 9, w - 7, 1)
          }
          rect(wall, u, v + h - 3, w, 3)
        } else {
          if (r < 0.12) rect('#bad6dc69', u, v, w, h)
          if (r > 0.81) rect('#112f4557', u, v, w, h)
          if (r < 0.042) rect('#ffe2a772', u, v, w - 1, h * 0.58)
          if (type === 'terrace' && i % 5 === 0) rect('#1529419f', u, v + 1.4, w * 0.55, h - 1.4)
          else if (type === 'stripes' && r < 0.14) rect(wall, u, v + h * 0.4, w + 0.3, h * 0.42)
        }
      }
    }
    // Paint continuous mullions and spandrels in one pass per row or
    // column. This avoids tens of thousands of small repeated fills.
    for (let i = 0; i < cols; i++) {
      const u = 4 + i * w
      if (type === 'fin') {
        rect('#0e203c85', u, 4, 3.2, 504)
        rect(wall, u, 4, key === 'silver' ? 3.9 : 1.68, 504)
      } else if (type === 'terrace' && i % 5 === 4) rect(wall, u, 4, 1.65, 504)
      else if (type === 'curtain' || type === 'stripes') rect(wall, u, 4, 1.05, 504)
      else if (type === 'ribbon') rect('#a8c7d97f', u, 4, 0.95, 504)
      else if (key === 'lattice') rect('#f98540', u, 4, 1, 504)
    }
    for (let j = 0; j < levels; j++) {
      const v = 4 + j * h
      if (type === 'ribbon') {
        rect(wall, 4, v, 248, key === 'concrete' ? h * 0.35 : h * 0.42)
        rect('#10223591', 4, v + h * 0.43, 248, 1)
      } else if (type === 'fin') rect('#18354d77', 4, v, 248, 1.12)
      else if (type === 'terrace') rect(wall, 4, v, 248, 1.43)
      else if (type === 'curtain' || type === 'stripes') rect('#0c234981', 4, v, 248, 1.14)
      else if (key === 'lattice') rect('#a12924', 4, v, 248, 1)
    }
    // The sky and nearby buildings are reflected in a few panes.
    // Paint these highlights once, independent of the camera.
    if (type === 'curtain' || type === 'fin' || type === 'ribbon') {
      p.fillStyle = '#b3f5ff20'
      p.beginPath()
      p.moveTo(3, 102)
      p.lineTo(253, 37)
      p.lineTo(253, 118)
      p.lineTo(3, 166)
      p.fill()
      rect('#bbeded1c', 29, 2, 13, 507)
      rect('#14294423', 170, 281, 28, 229)
      rect('#14294423', 198, 328, 20, 182)
    }
    p.restore()
    yield
  }
  let batch = 0
  for (const key of labels) {
    const [x, y] = plaques.get(key)!
    const [title, bg, fg] = signs[key]
    rect(bg, x, y, 256, 64)
    const font =
      key === 'jp' || key === 'db' || key === 'westin' || key === 'sofitel' ? 'serif' : '"Nunito", sans-serif'
    p.font = '900 50px ' + font
    p.textBaseline = 'middle'
    p.textAlign = 'center'
    p.fillStyle = fg
    if (!towerLetters(p, key, title, x, y)) p.fillText(title, x + 128, y + 34, 234)
    if (++batch % 4 === 0) yield
  }
  for (const key of Object.keys(roofStarts) as Roof[]) {
    p.save()
    p.translate(roofStarts[key], 1920)
    const green = key === 'planted',
      solar = key === 'solar',
      silver = key === 'silver'
    rect(green ? '#529341' : silver ? '#edf2ed' : '#a4bbc4', 0, 0, 128, 128)
    rect(green ? '#88bc52' : '#758e9b', 10, 10, 108, 108)
    rect(green ? '#86b847' : silver ? '#d5e2e3' : '#afc1c8', 12, 12, 104, 104)
    if (solar) {
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 7; j++) {
          rect('#153349', 15 + i * 20, 15 + j * 14, 17, 12)
          rect((i + j) % 4 ? '#295274' : '#45698b', 15 + i * 20, 15 + j * 14, 16, 9)
          rect('#7890a9', 22 + i * 20, 15 + j * 14, 1, 9)
        }
    } else if (green) {
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 9; j++) {
          const t = rand()
          rect(t < 0.3 ? '#6daa36' : t < 0.5 ? '#4c9747' : '#8fbe48', 13 + i * 11, 13 + j * 11, 11, 11)
        }
      rect('#d7d3a2', 24, 59, 76, 7)
      for (let i = 0; i < 3; i++) rect('#e6ccaa', 26 + i * 33, 36, 7, 53)
    } else {
      rect('#627580', 24, 22, 16, 61)
      rect('#c7d4d8', 24, 22, 14, 58)
      for (let i = 0; i < 3; i++) {
        const x = 31,
          y = 32 + i * 19
        p.fillStyle = '#425c68'
        p.beginPath()
        p.arc(x, y, 6, 0, Math.PI * 2)
        p.fill()
        p.fillStyle = '#a6b4b6'
        p.beginPath()
        p.arc(x, y, 2, 0, Math.PI * 2)
        p.fill()
      }
      rect('#647888', 52, 24, 50, 30)
      rect('#eff2e8', 52, 24, 48, 28)
      rect('#81919b', 60, 32, 32, 11)
      rect('#f9eedc', 67, 37, 19, 4)
      rect('#748392', 57, 67, 46, 35)
      rect('#daecec', 57, 67, 44, 32)
      for (let i = 0; i < 6; i++) rect('#91a0a5', 61 + i * 6, 72, 3, 22)
    }
    p.restore()
  }
  // Sliding doors, interior pendants, and the little safety bands
  // across the glass. Four finishes fit beside the roof plates.
  const framesByDoor = [
    ['#fff0d3', '#4f798e', '#153644', '#81cacc'],
    ['#f3c679', '#655544', '#282c35', '#f8c465'],
    ['#ceede8', '#537d72', '#0d3e44', '#76cea7'],
    ['#adbdd2', '#32598f', '#172c55', '#86b4d3'],
  ]
  for (let k = 0; k < 4; k++) {
    p.save()
    p.translate(512 + k * 256, 1920)
    const [bar, glass, shade, strip] = framesByDoor[k]
    rect(shade, 0, 0, 256, 128)
    rect(bar, 0, 2, 256, 5)
    for (let i = 0; i < 6; i++) {
      const x = 3 + i * 42
      rect(glass, x, 12, 40, 105)
      rect(shade, x, 74, 40, 43)
      rect('#ffffff1e', x + 5, 12, 4, 103)
      rect('#ffffff13', x + 10, 12, 12, 103)
      rect('#ffdb94', x + 5, 16, 29, 1)
      rect('#d8ffff', x + 1, 41, 38, 1.5)
      rect(strip, x, 76, 40, 3)
      rect(strip, x, 81, 40, 1)
      rect(bar, x, 117, 40, 2)
    }
    rect(bar, 83, 28, 90, 1)
    rect(shade, 82, 30, 92, 9)
    rect(strip, 112, 32, 30, 3)
    for (const x of [82, 127, 173]) rect(bar, x, 39, 2, 80)
    for (const x of [121, 133]) rect('#e8f0e4', x, 65, 2, 26)
    rect(bar, 0, 121, 256, 7)
    for (const x of [31, 212]) {
      rect(shade, x - 4, 62, 20, 45)
      rect('#f4f7e9', x - 2, 64, 16, 23)
      rect(strip, x, 65, 12, 6)
      rect('#45617a', x, 75, 12, 2)
      rect('#45617a', x, 80, 8, 2)
    }
    p.restore()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 3
  return new T.MeshLambertMaterial({ vertexColors: true, map })
}
