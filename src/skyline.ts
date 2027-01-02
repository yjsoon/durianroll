import * as T from 'three'
import { cube } from './art'
import { clamp, mulberry } from './geo'
import { Roof } from './roof-data'
import { roofPlan, roofSwatches } from './roof-paint'
import type { Sky } from './game'

// Sixteen plates on one sheet keep the whole distant city in one draw.
// Each plate has 21 storeys, 16 bays and its own roof plan. Heights and
// footprint orientation come from the building record, finishes are painted.
const side = 512,
  nx = 16,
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
  '#558ca8',
  '#5495a6',
  '#466785',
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
  0xbac5c2, 0xc45d40, 0x728391, 0xde8454, 0xd5c8b8, 0xc9d2d2, 0xc9c1b6, 0xefe2cf, 0x95abb3, 0xadc5c7,
  0x9babb8, 0x9fbdc9, 0xe6e0d3, 0xc7c9b7, 0xf2d2ab, 0xd36b41,
]
const css = (color: number) => '#' + color.toString(16).padStart(6, '0')
export function facadeAtlas() {
  if (sheet) return sheet
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 4 * side
  // Paint on the CPU. A GPU canvas puts all of this off until the sheet is
  // first used, and a slow graphics card then held up that frame by a second.
  const p = canvas.getContext('2d', { willReadFrequently: true })!,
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
        const pane = random() > 0.2 ? '#36566a' : random() < 0.6 ? '#80acb6' : '#20374b'
        if (glass) {
          // Glazing follows the slab edges. Each tower gets a different
          // mullion rhythm and broad reflections across several storeys.
          rect(
            (j + (k === 8 ? i : -i) * 0.7 + 17) % 9 < 3
              ? k === 10
                ? '#769fba'
                : '#8dbecb'
              : random() < 0.14
                ? accent
                : base,
            0,
            0,
            bay,
            height,
          )
          rect(k === 10 ? '#233d54' : '#27516c', 0, 0, 28, k === 8 ? 4 : 2)
          rect('#c1e0e4', 0, 17, 28, k === 10 ? 1 : 2)
          rect('#254760', 12, 0, 1.4, 18)
          rect(k === 9 ? '#c2d1cc' : accent, 0, 0, k === 9 ? 4 : 2, 20)
          if (k === 8 && !(i % 4)) rect('#c1d6d9', 0, 0, 3, 20)
          if (k === 10 && !(j % 5)) rect('#cedeec', 0, 0, 28, 3)
          if (random() > 0.72) rect('#cbeee895', 4, 5, 9, 10)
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
        } else if (hdb && i % (k === 6 ? 7 : 6) === 2) {
          rect(k === 5 ? '#536b78' : accent, 0, 0, 28, 20)
          rect(k === 5 ? '#a1c9bf' : '#fff6dd', 3, 0, 6, 20)
          rect('#304758', 12, 4, 13, 6)
          rect('#728e95', 12, 8, 13, 1.6)
          if (k === 6) rect('#eed7ab', 12, 13, 13, 3)
        } else {
          const condo = k === 12
          if (hdb && k === 5 && i % 6 === 1) rect('#9ccfc3', 0, 0, 28, 20)
          if (hdb && k === 6 && i % 7 === 3) rect('#df954b', 0, 0, 6, 20)
          if (condo && !(i % 4)) rect('#43586b', 0, 0, 28, 20)
          rect('#253f53', 2, 1, 24, 11)
          rect(pane, 3, 3, 22, 9)
          rect('#78a7b6', 3, 9, 22, 3)
          if (random() < 0.15) rect(random() < 0.45 ? '#ffe4a4' : '#ccddd4', 4, 4, 8, 8)
          rect('#dfebdf', 13, 2, 1.5, 10)
          rect('#6e8387', 2, 12, 24, 1.5)
          if (condo) {
            rect('#294e66', 1, 12, 26, 6)
            rect('#65a7bb', 2, 14, 24, 4)
            rect('#c9e8e5', 1, 13, 26, 1)
            rect('#c5ced2', 0, 19, bay, 1)
          } else {
            if (hdb && (k === 4 ? j % 4 === 2 : k === 5 ? j % 6 === 3 : j % 5 === 1))
              rect(accent, 0, 16, bay, 4)
            if (random() < 0.29) {
              rect('#5d686e', 17, 13, 8, 5)
              rect('#fcfaea', 16, 12, 7, 4)
              rect('#819398', 19, 13, 3, 2)
            } else if (hdb && random() < 0.07) {
              rect('#f8d339', 3, 12, 5, 6)
              rect('#ec6056', 9, 12, 7, 4)
            }
          }
        }
        p.restore()
      }
    roofPlan(p, rect, k, roof)
    roofSwatches(p, rect, k)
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
// A single vec4 holds both atlas coordinates. The low four bits are
// the wall. The next five select the roof (zero keeps the matching roof);
// the high bit flips asymmetric plans on alternate buildings.
export function paintedStyle(style: number, id: number, flags: number) {
  const n = Math.imul(id, 2654435761) >>> 17
  const k = n % 6
  let top = style
  if (flags & Roof.Green) top = 12
  else if (flags & Roof.Pitch) top = 14
  else if (flags & Roof.Solar) top = 5
  else if (flags & Roof.Metal) top = 11
  else if (flags & Roof.Clay) top = style === 15 ? 15 : k < 4 ? 1 : 3
  else if ((flags & Roof.Shape) === Roof.Flat) top = k < 3 ? 0 : 7
  else if (style >= 4 && style <= 6) top = 4 + (k % 3)
  else if (style >= 8 && style <= 10) top = 8 + (k % 3)
  else if (style === 0 && k < 4) top = k === 3 ? 7 : 4 + k
  else if (style === 12) top = k === 5 ? 12 : k > 2 ? 0 : 4 + k
  else if (style === 14) top = k === 1 ? 14 : k < 4 ? 7 : 0
  return style + 16 * (top + 1) + (n & 128 ? 512 : 0)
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
  const flip = style >= 512
  const plan = ((style >> 4) & 31) - 1
  style &= 15
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i),
      y = uv.getY(i)
    const roof = Math.abs(normal.getY(i)) > 0.5
    const k = roof && plan >= 0 ? plan : style
    const left = (k % 4) * 512,
      upper = Math.floor(k / 4) * 512
    const n = Math.abs(normal.getX(i)) > 0.5 ? along : across
    out[i * 2] = (left + (roof ? 5 + (flip ? 1 - x : x) * 502 : 4 + x * 28 * n)) / 2048
    out[i * 2 + 1] = 1 - (upper + (roof ? 84 - y * 78 : 509 - y * (20 * rows - 1))) / 2048
  }
}
// Footprint boxes rest on opaque ground. Drop the underside rather
// than sending two permanently hidden triangles per building to the GPU.
export function standingBox() {
  const box = cube.clone(),
    idx = box.index!.array,
    normal = box.attributes.normal
  // The first three faces are +X, +Y and +Z. WebGL draws just those
  // for the horizon, turning each wall half a turn if the camera is on
  // its other side. The software renderer and aerial pass draw all five.
  const front: number[] = [],
    back: number[] = []
  for (let i = 0; i < idx.length; i += 3) {
    const j = idx[i]
    if (normal.getY(j) < -0.5) continue
    const target = normal.getX(j) < -0.5 || normal.getZ(j) < -0.5 ? back : front
    target.push(idx[i], idx[i + 1], idx[i + 2])
  }
  box.clearGroups()
  box.setIndex(front.concat(back))
  return box
}
export function skylineBatch() {
  const box = standingBox()
  const attr = new T.InstancedBufferAttribute(new Float32Array(135000 * 4), 4)
  box.setAttribute('panel', attr)
  // No transformed parents or shadow passes use this mesh. Rotate each
  // vertical face around the building centre, preserving UV orientation
  // and winding. The roof always keeps the same orientation.
  const material = new T.MeshLambertMaterial({ map: facadeAtlas() })
  material.userData.windowLights = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windowLights = material.userData.windowLights
    shader.fragmentShader =
      'uniform float windowLights;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight=mix(outgoingLight, diffuseColor.rgb, windowLights);\n#include <opaque_fragment>',
      )
    shader.vertexShader =
      'attribute vec4 panel;\n' +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
        #include <beginnormal_vertex>
        vec3 toEye=cameraPosition-instanceMatrix[3].xyz;
        vec3 axis=normal.x>.5 ? instanceMatrix[0].xyz:instanceMatrix[2].xyz;
        float facing=normal.y<.5 && dot(toEye,axis)<0.? -1.:1.;
        objectNormal.xz*=facing;
      `,
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.xz*=facing;')
        .replace(
          '#include <uv_vertex>',
          `
      #include <uv_vertex>
      bool roof=abs(normal.y)>.5;
      float plan=mod(floor(panel.x/16.),32.)-1.;
      float plate=roof&&plan>=0.?plan:mod(panel.x,16.);
      vec2 origin=vec2(mod(plate,4.),floor(plate/4.))*512.;
      float bays=abs(normal.x)>.5?panel.w:panel.z;
      float u=panel.x>=512.?1.-uv.x:uv.x;
      vec2 patchUv=roof ? vec2(5.+u*502.,84.-uv.y*78.) : vec2(4.+uv.x*28.*bays,509.-uv.y*(20.*panel.y-1.));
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
