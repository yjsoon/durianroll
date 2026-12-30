import * as T from 'three'
import { cube } from './art'
import { clamp, mulberry } from './geo'
import type { Sky } from './game'

// Sixteen plates on one sheet keep the whole distant city in one draw.
// Each plate has 21 storeys, 18 bays and its own roof plan. Heights and
// footprint orientation come from the building record, finishes are painted.
const side = 512,
  top = 90,
  nx = 18,
  ny = 21
let sheet: T.CanvasTexture | undefined
const faces = [
  '#e9e4d5',
  '#fff2d7',
  '#fff1df',
  '#fff7df',
  '#faf7e9',
  '#fff7ea',
  '#fcfbf4',
  '#fffcea',
  '#619db5',
  '#8cb7c2',
  '#7796ae',
  '#ecebe1',
  '#fbf6e9',
  '#e7e3d8',
  '#faf1dd',
  '#ffeac7',
]
const bands = [
  '#c5b59e',
  '#bf5841',
  '#606b76',
  '#cd8954',
  '#f18463',
  '#4ca2ac',
  '#e6b452',
  '#49897b',
  '#385d74',
  '#407284',
  '#4d627b',
  '#83a3ac',
  '#8ca8ae',
  '#67a793',
  '#da7758',
  '#307e76',
]
const tiles = [
  0xd8d5ce, 0xd46a41, 0x728391, 0xe5a35f, 0xeee4ce, 0xece6d7, 0xe8e2d6, 0xfcf0d6, 0x95abb3, 0xadc5c7,
  0x9babb8, 0x9fbdc9, 0xe6e0d3, 0xc7c9b7, 0xf2d2ab, 0xd36b41,
]
const css = (color: number) => '#' + color.toString(16).padStart(6, '0')
function facadeAtlas() {
  if (sheet) return sheet
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 4 * side
  const p = canvas.getContext('2d')!,
    random = mulberry(8005)
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    p.fillStyle = color
    p.fillRect(x, y, w, h)
  }
  for (let k = 0; k < 16; k++) {
    p.save()
    p.translate((k % 4) * side, Math.floor(k / 4) * side)
    const base = faces[k],
      accent = bands[k],
      roof = css(tiles[k])
    const landed = k > 0 && k < 4,
      school = k === 14,
      hdb = k >= 4 && k <= 6,
      glass = k >= 8 && k <= 10
    rect(base, 0, 0, side, side)
    const bay = 28,
      height = 20
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const x = 4 + bay * i,
          y = side - 2 - height * (j + 1)
        p.save()
        p.translate(x, y)
        const pane = random() > 0.14 ? '#48697a' : '#87b1b7'
        if (glass) {
          rect(random() > 0.6 ? accent : base, 0, 0, bay, height)
          if (k !== 9 || j % 3 === 0) rect('#c7e3e4', 0, 0, 28, k === 10 ? 1 : 2)
          rect('#37647b', 0, 17, 28, 2)
          rect(k === 9 ? '#d7efec' : accent, 0, 0, k === 9 ? 3 : 1, 20)
          if (random() > 0.78) rect('#afe1ec', 4, 5, 9, 9)
        } else if (k === 13 || k === 11) {
          if (k === 11) {
            if (j % 3 === 0) rect('#819aa5', 0, 5, 27, 6)
            rect('#d0cfc2', 1, 0, 2, 20)
            if (!j && i % 3) rect('#64818c', 2, 8, 24, 12)
          } else {
            rect('#415862', 0, 0, 28, 10)
            rect('#f6ebd6', 0, 0, 3, 12)
            rect('#babad0', 0, 14, 28, 3)
            if (i % 5 === 0) rect(accent, 0, 0, 13, 20)
          }
        } else if (k === 15 && j > 0) {
          const paint = ['#275d5a', '#8d4836', '#4f6990', '#317769'][i % 4]
          rect('#fffbf0', 0, 0, 28, 2)
          rect('#f7af65', 0, 2, 28, 1)
          for (let m = 0; m < 3; m++) {
            const a = 2 + m * 8
            rect('#fffbf0', a - 1, 5, 9, 12)
            rect(paint, a, 5, 7, 10)
            rect(paint, a + 1, 4, 5, 2)
            rect('#35697b', a + 2, 7, 3, 8)
            rect('#ffffff77', a + 2, 8, 3, 3)
          }
          rect('#fffbf0', 0, 16, 28, 2)
          rect(paint, 0, 18, 28, 2)
        } else if (landed || k === 15) {
          if (!j && k === 15) {
            rect(accent, 0, 0, 28, 6)
            rect('#294d54', 2, 6, 24, 14)
            rect('#fff8ce', 5, 1, 15, 2)
          } else {
            for (let m = 0; m < 2; m++) {
              rect(k === 15 ? accent : pane, 3 + m * 13, 2, 9, 12)
              rect('#6ba6a3', 4 + m * 13, 5, 7, 2)
              rect('#435360', 4 + m * 13, 11, 7, 2)
            }
            rect('#ffffff', 0, 15, 28, 2)
            rect(accent, 0, 17, 28, 3)
          }
        } else if (j === 0 && (hdb || k === 12 || school || k === 7)) {
          rect('#3d555c', 0, 3, 28, 17)
          rect('#fff9d9', 0, 2, 4, 18)
          rect(accent, 0, 0, 28, 3)
        } else if (k === 7 || school) {
          rect('#356678', 0, 3, bay, 9)
          for (let u = 0; u < 3; u++) rect('#fff7e4', u * 9, 2, 2, 10)
          rect(accent, 0, 15, bay, k === 7 ? 2 : 4)
          rect('#c0ccbe', 0, 18, bay, 2)
        } else if (hdb && i % 6 === 2) {
          rect(accent, 0, 0, 28, 20)
          rect('#ffefdc', 3, 0, 7, 20)
          if (j % 4 !== 0) rect('#465f69', 11, 3, 12, 5)
        } else {
          rect('#526875', 3, 2, 22, 10)
          rect(pane, 3, 4, 22, 8)
          rect('#95b2ba', 3, 9, 22, 3)
          rect('#fbf9e6', 13, 2, 2, 11)
          if (k === 12) {
            rect('#37586a', 1, 12, 26, 5)
            rect('#96bec4', 2, 13, 24, 3)
            rect('#cfcac0', 0, 19, bay, 1)
          } else {
            rect('#d6cfc4', 3, 13, 22, 1)
            if (hdb && j % 5 === 2) rect(accent, 0, 16, bay, 4)
            if (random() < 0.34) {
              rect('#919a9a', 17, 12, 8, 5)
              rect('#f9f1dd', 16, 12, 7, 4)
            }
          }
        }
        p.restore()
      }
    // Roof details remain legible after the separate street models retire.
    rect(roof, 0, 0, side, top)
    if (landed || k === 15 || k === 11) {
      for (let i = 3; i < 512; i += 14) rect('#51322e36', i, 0, 4, top)
      rect('#452f293f', 0, 4, 512, top * 0.42)
      rect('#ffffff8f', 0, 44, 512, 3)
      rect('#563c3238', 0, 82, 512, 5)
      if (k === 11) for (let i = 0; i < 5; i++) rect('#eaf7fa', 20 + i * 101, 10, 14, 52)
    } else {
      rect('#9a999568', 3, 5, 506, 80)
      rect(roof, 9, 8, 495, 74)
      for (let i = 0; i < 3; i++) {
        const x = i * 164 + 36
        rect('#877d7163', x + 11, 27, 77, 36)
        rect('#fffcdf', x, 22, 76, 35)
        rect('#c3c9b9', x + 5, 24, 64, 29)
        if (hdb || glass || k === 12)
          for (let j = 0; j < 3; j++) {
            rect('#65919c', x + j * 18 + 9, 29, 13, 16)
            rect('#ddeded', x + j * 18 + 9, 31, 13, 2)
          }
      }
    }
    p.restore()
  }
  sheet = new T.CanvasTexture(canvas)
  sheet.colorSpace = T.SRGBColorSpace
  sheet.anisotropy = 2
  return sheet
}

export function dimensions(a: Sky, style = a[8] ?? 0) {
  const [, , , , height, w, d] = a
  const loft = style === 15 ? 4.22 : style >= 8 && style <= 10 ? 3.86 : 3.21
  return [
    style,
    clamp(Math.round(height / loft), 1, ny),
    clamp(Math.round(w / 3.8), 1, nx),
    clamp(Math.round(d / 3.8), 1, nx),
  ]
}
export function paintBox(
  box: T.BufferGeometry,
  style: number,
  rows: number,
  across: number,
  along: number,
  out: Float32Array,
) {
  const { normal, uv } = box.attributes
  const left = (style % 4) * 512,
    upper = Math.floor(style / 4) * 512
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i),
      y = uv.getY(i)
    const roof = Math.abs(normal.getY(i)) > 0.5
    const n = Math.abs(normal.getX(i)) > 0.5 ? along : across
    out[i * 2] = (left + (roof ? 5 + x * 502 : 4 + x * 28 * n)) / 2048
    out[i * 2 + 1] = 1 - (upper + (roof ? 84 - y * 78 : 509 - y * (20 * rows - 1))) / 2048
  }
}
// Footprint boxes rest on opaque ground. Drop the underside rather
// than sending two permanently hidden triangles per building to the GPU.
export function standingBox() {
  const box = cube.clone(),
    idx = box.index!.array,
    normal = box.attributes.normal
  const triangles: number[] = []
  for (let i = 0; i < idx.length; i += 3)
    if (normal.getY(idx[i]) > -0.5) triangles.push(idx[i], idx[i + 1], idx[i + 2])
  box.clearGroups()
  box.setIndex(triangles)
  return box
}
export function skylineBatch() {
  const box = standingBox()
  const attr = new T.InstancedBufferAttribute(new Float32Array(135000 * 4), 4)
  box.setAttribute('panel', attr)
  const material = new T.MeshLambertMaterial({ map: facadeAtlas() })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec4 panel;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
      #include <uv_vertex>
      vec2 origin=vec2(mod(panel.x,4.),floor(panel.x/4.))*512.;
      float bays=abs(normal.x)>.5?panel.w:panel.z;
      vec2 patchUv=abs(normal.y)>.5 ? vec2(5.+uv.x*502.,84.-uv.y*78.) : vec2(4.+uv.x*28.*bays,509.-uv.y*(20.*panel.y-1.));
      vMapUv=(origin+patchUv)/2048.;
      vMapUv.y=1.-vMapUv.y;
    `,
      )
  }
  return new T.InstancedMesh(box, material, 135000)
}
let blockMat: T.MeshLambertMaterial | undefined
const models = new Map<number, T.BufferGeometry>()
export function stickyTower(a: Sky) {
  const [k, n, x, z] = dimensions(a)
  const key = k * 1e6 + n * 10000 + x * 100 + z
  if (!models.has(key)) {
    const box = cube.clone()
    paintBox(cube, k, n, x, z, box.attributes.uv.array as Float32Array)
    models.set(key, box)
  }
  blockMat ??= new T.MeshLambertMaterial({ map: facadeAtlas() })
  return new T.Mesh(models.get(key), blockMat)
}
