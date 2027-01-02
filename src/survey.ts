import { paintHabitat, type Habitat } from './habitats'
import type { ForestData } from './forest'
import { forestPaint } from './forest-paint'
import { Pollinators } from './forest-wings'
import { groundsPaint, type Grounds } from './grounds'
import { paintUnderpasses } from './covered-roads'
import * as T from 'three'
import { ways } from './wayfinding'
import { lettering } from './road-paint'
import { Art, mat, white } from './art'
import { promenadeFloor, merlionFloor } from './promenade'
import { forecourts } from './layby'
import { lanes, arrows } from './markings'
import adjustments from './kerb-shifts.json'
import paintMask from './paint-mask.json'
import laneGaps from './lane-gaps.json'
import { offsetLine, type Pt } from './geo'
import type { Game } from './game'

// Decimetres in a 2,048 m cell. The first ring is the outside, the
// rest are holes. Only a subset of the road surveys have this layer.
export type Walkway = [3 | 4 | 5 | 8, ...number[][]]
export type SurveyData = {
  walks?: Walkway[]
  grounds?: Grounds
  habitat?: Habitat
  forest?: ForestData
  rd: number[][][]
  foot: number[][]
  kerb: number[][]
  lane: [string, ...number[]][]
  arrow: [number, number, number, string][]
  cross: number[][]
  signals: number[]
  bollard: number[][]
  rail: number[][]
  link: number[][]
  bus: [number, number, number, string][]
  shelter: number[][]
}
const yellow = 0xffc126
const tint = new T.Color()
function strip(a: Art, c: number, x: number, z: number, u: number, v: number, y: number, w: number, off = 0) {
  const dx = u - x,
    dz = v - z,
    len = Math.hypot(dx, dz)
  if (len < 0.002 || w <= 0) return
  const nx = -dz / len,
    nz = dx / len,
    i = a.p.length / 3
  const a0 = off - w * 0.5,
    a1 = off + w * 0.5
  a.p.push(
    x + nx * a0,
    y,
    z + nz * a0,
    x + nx * a1,
    y,
    z + nz * a1,
    u + nx * a0,
    y,
    v + nz * a0,
    u + nx * a1,
    y,
    v + nz * a1,
  )
  tint.setHex(c)
  for (let j = 0; j < 4; j++) {
    a.n.push(0, 1, 0)
    a.c.push(tint.r, tint.g, tint.b)
  }
  a.i.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
}
const corrections: Record<string, number[][]> = adjustments
const clipped: Record<string, { lane: Record<number, number[][]>; arrow: number[] }> = paintMask
const dividers: Record<string, number[][]> = laneGaps

export function kerbStroke(line: number[], cm: number) {
  if (!cm) return line
  const points: Pt[] = []
  for (let j = 0; j < line.length; j += 2) points.push([line[j], line[j + 1]])
  return offsetLine(points, cm * 0.01).flat()
}

// Put both sides of a stripe on a common grid. A turn halfway through a
// zigzag keeps its phase, and double lines stay parallel through bends.
function zigzag(
  a: Art,
  line: number[],
  spacing: number,
  zig: number,
  w: number,
  color: number,
  level: number,
) {
  const axis: Pt[] = []
  for (let k = 0; k < line.length; k += 2) axis.push([line[k], line[k + 1]])
  for (const off of spacing ? [spacing * 0.5, -spacing * 0.5] : [0]) {
    const first = offsetLine(axis, off - zig * 0.5),
      second = offsetLine(axis, off + zig * 0.5)
    let phase = 0
    for (let i = 1; i < axis.length; i++) {
      const j = i - 1
      const len = Math.hypot(axis[i][0] - axis[j][0], axis[i][1] - axis[j][1])
      if (len < 0.008) continue
      const point = (at: number, side: 0 | 1) => {
        const mix = 1 - Math.abs((at % 2) - 1),
          f = (at - phase) / len
        const u = first[j][side] * (1 - f) + first[i][side] * f
        const v = second[j][side] * (1 - f) + second[i][side] * f
        return u * (1 - mix) + v * mix
      }
      let start = phase
      let x = point(start, 0),
        z = point(start, 1)
      while (start < phase + len) {
        const end = Math.min(phase + len, Math.floor(start) + 1)
        const u = point(end, 0),
          v = point(end, 1)
        strip(a, color, x, z, u, v, level, w)
        x = u
        z = v
        start = end
      }
      phase += len
    }
  }
}

function paint(a: Art, line: number[], code: string, level = 0.031) {
  const [c, w, dash = 0, gap = 0, spacing = 0, zig = 0] = lanes[code] || ['W', 0.12]
  const color = c === 'Y' ? yellow : c === 'R' ? 0xe34431 : white
  if (zig) return zigzag(a, line, spacing, zig, w, color, level)
  const cycle = dash + gap
  let phase = 0
  for (let j = 2; j < line.length; j += 2) {
    const x = line[j - 2],
      z = line[j - 1],
      dx = line[j] - x,
      dz = line[j + 1] - z,
      len = Math.hypot(dx, dz)
    if (len < 0.008) continue
    for (const off of spacing ? [spacing / 2, -spacing / 2] : [0]) {
      if (!cycle) {
        strip(a, color, x, z, x + dx, z + dz, level, w, off)
        continue
      }
      const period = cycle
      for (let start = -(phase % period); start < len; start += period) {
        const i = Math.max(0, start) / len,
          k = Math.min(len, start + dash) / len
        if (i >= k) continue
        strip(a, color, x + dx * i, z + dz * i, x + dx * k, z + dz * k, level, w, off)
      }
    }
    phase += len
  }
}
function arrow(a: Art, x: number, z: number, bearing: number, code: string) {
  const t = (bearing * Math.PI) / 180,
    dx = Math.sin(t),
    dz = -Math.cos(t)
  const line = (f: number, r: number, p: number, q: number, width = 0.21) => {
    strip(
      a,
      code === 'J' ? yellow : white,
      x + f * dx - r * dz,
      z + f * dz + r * dx,
      x + p * dx - q * dz,
      z + p * dz + q * dx,
      0.035,
      width,
    )
  }
  line(-1.8, 0, 0.52, 0, 0.26)
  for (const branch of arrows[code] || 'S') {
    const side = branch.toUpperCase() === 'L' ? -1 : 1
    if (branch === 'S') {
      line(0, 0, 1.66, 0, 0.247)
      for (const s of [-1, 1]) line(0.71, s * 0.442, 1.632, 0, 0.237)
    } else if (branch === 'U') {
      line(0.44, 0, 0.84, side * 0.55)
      line(0.84, side * 0.55, 0.51, side * 1.02)
      line(0.55, side * 1.02, -0.67, side * 1.02)
      for (const s of [-1, 1]) line(-0.72, side * 1.02, -0.11, side * 1.02 + s * 0.31)
    } else {
      const slight = branch === branch.toLowerCase()
      const tip = slight ? 1.31 : 0.51
      line(-0.396, 0, 0.51, 0.424 * side)
      line(0.489, 0.346 * side, tip, 1.25 * side)
      line(tip, 1.26 * side, tip - (slight ? 0.7 : 0.34), 0.56 * side)
      line(tip, 1.26 * side, tip + (slight ? -0.15 : 0.34), 0.56 * side)
    }
  }
}
function fill(a: Art, rings: number[][], color: number, y: number) {
  const paths = rings.map((r) => {
    const p: T.Vector2[] = []
    for (let i = 0; i < r.length; i += 2) p.push(new T.Vector2(r[i], -r[i + 1]))
    return p
  })
  if (paths[0].length < 3) return
  const faces = T.ShapeUtils.triangulateShape(paths[0], paths.slice(1))
  const start = a.p.length / 3
  tint.setHex(color)
  for (const line of paths)
    for (const { x, y: z } of line) {
      a.p.push(x, y, -z)
      a.n.push(0, 1, 0)
      a.c.push(tint.r, tint.g, tint.b)
    }
  for (const [p, q, r] of faces) a.i.push(start + p, start + q, start + r)
}
// Keep every sampled surface below vector asphalt (-.002) and the
// kerb aprons (-.0305). Even a coarsely sampled edge cannot cover a lane.
// Distinct heights also break ties where two smoothed outlines meet.
export const paving = {
  3: [0xe9d5b8, -0.049],
  4: [0xb86453, -0.042],
  5: [0xd7cfbd, -0.056],
  8: [0xb27d55, -0.035],
} as const
const paved = mat.clone()
paved.onBeforeCompile = (shader) => {
  // Metre-scale scored slabs and timber boards. Let joints fade away
  // continuously once a pixel covers multiple paving stones.
  shader.vertexShader =
    'varying vec3 walkVertex;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwalkVertex=position;')
  shader.fragmentShader =
    'varying vec3 walkVertex;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    if(walkVertex.y<-.033 && walkVertex.y>-.060) {
      vec2 world=walkVertex.xz;
      vec2 grid=mat2(.52567466,.85068569,-.85068569,.52567466)*world;
      bool board=walkVertex.y>-.038;
      bool cycle=!board && walkVertex.y>-.045;
      vec2 units=board?vec2(2.6,.24):cycle?vec2(2.4,8.):walkVertex.y<-.052?vec2(1.3,.81):vec2(1.44,1.44);
      vec2 at=grid/units;
      vec2 aa=clamp(fwidth(at),.0002,1.);
      vec2 edge=abs(fract(at+.5)-.5);
      vec2 seams=(1.-smoothstep(vec2(0.),vec2(.013)/units+aa*.5,edge))*min(vec2(1.),vec2(.02)/units/aa);
      float grain=fract(52.982*fract(dot(floor(at),vec2(.06711,.00583))))-.5;
      diffuseColor.rgb*=1.+grain*(board ? .15 : cycle ? .025 : .048)*(1.-smoothstep(.05,.34,max(aa.x,aa.y))) - (board ? .38 : cycle ? .09 : .26)*max(seams.x,seams.y);
    }
  `,
    )
}

type Bake = (a: Art) => void
type Cell = { x: number; z: number; parts: Bake[]; mesh?: T.Mesh; w?: number; h?: number }
const size = 128
class SurveyTile {
  root = new T.Group()
  cells = new Map<number, Cell>()
  active = new Set<Cell>()
  ahead: Cell[] = []
  cursor = 0
  warmX = Infinity
  warmZ = Infinity
  warmRange = 0
  // Bake sign paint, footways and kerbs off-screen before crossing a
  // grid boundary. Never make road availability depend on frame rate.
  anticipate() {
    const { x, z, d } = this.g
    const range = Math.max(226, 6 * d) + 72
    if (Math.abs(this.warmX - x) < 38 && Math.abs(this.warmZ - z) < 38 && range < this.warmRange + 26) return
    this.warmX = x
    this.warmZ = z
    this.warmRange = range
    this.ahead = []
    this.cursor = 0
    for (let i = Math.floor((x - range) / size); i <= Math.floor((x + range) / size); i++) {
      for (let j = Math.floor((z - range) / size); j <= Math.floor((z + range) / size); j++) {
        const c = this.cells.get(i * 1000 + j)
        if (c && !c.mesh) this.ahead.push(c)
      }
    }
    for (const cell of this.broad) {
      if (!cell.mesh && Math.abs(cell.x - x) < range + cell.w! && Math.abs(cell.z - z) < range + cell.h!)
        this.ahead.push(cell)
    }
  }
  bake(cell: Cell) {
    const a = new Art()
    for (const f of cell.parts) f(a)
    cell.mesh = a.mesh(false)
    if (this.paved) cell.mesh.material = paved
    cell.mesh.visible = false
    this.root.add(cell.mesh)
    return cell.mesh
  }
  warmOne() {
    while (this.cursor < this.ahead.length) {
      const cell = this.ahead[this.cursor++]
      if (cell.mesh) continue
      this.bake(cell)
      return true
    }
    return false
  }
  broad: Cell[] = []
  private paved = false
  constructor(public g: Game) {}
  add(key: string, data: SurveyData) {
    const group = (x: number, z: number, f: Bake) => {
      const i = Math.floor(x / size),
        j = Math.floor(z / size)
      const k = i * 1000 + j
      let cell = this.cells.get(k)
      if (!cell) {
        cell = { x: (i + 0.5) * size, z: (j + 0.5) * size, parts: [] }
        this.cells.set(k, cell)
      }
      if (cell.mesh) {
        cell.mesh.removeFromParent()
        cell.mesh.geometry.dispose()
        cell.mesh = undefined
      }
      cell.parts.push(f)
    }
    // A kerb or asphalt island can span an entire 512 m source tile.
    // Test the full bounds of long features rather than a single vertex.
    const span = (p: number[], f: Bake, compact = false) => {
      let left = Infinity,
        right = -Infinity,
        top = Infinity,
        bottom = -Infinity
      for (let i = 0; i < p.length; i += 2) {
        left = Math.min(left, p[i])
        right = Math.max(right, p[i])
        top = Math.min(top, p[i + 1])
        bottom = Math.max(bottom, p[i + 1])
      }
      const x = (left + right) * 0.5,
        z = (top + bottom) * 0.5,
        w = (right - left) * 0.5,
        h = (bottom - top) * 0.5
      if (compact || (w < 70 && h < 70)) group(x, z, f)
      else this.broad.push({ x, z, w, h, parts: [f] })
    }
    if (data.grounds) {
      this.paved = true
      // Where the hiking layer follows a mapped footpath, draw the
      // surveyed trail once instead of a second parallel dirt track.
      const hidden = data.forest?.parallel && new Set(data.forest.parallel)
      const grounds = hidden
        ? { ...data.grounds, w: data.grounds.w?.filter((_, i) => !hidden.has(i)) }
        : data.grounds
      groundsPaint(key, grounds, group, span, fill)
    }
    if (data.habitat?.p.length) {
      this.paved = true
      paintHabitat(key, data.habitat, span)
    }
    if (data.walks?.length) {
      this.paved = true
      const [i, j] = key.split('_').map(Number)
      for (const [kind, ...rings] of data.walks) {
        const [colour, y] = paving[kind]
        const world = rings.map((r) => r.map((p, k) => p * 0.1 + 2048 * (k % 2 ? j : i)))
        // Each input patch is at most 256 m across. Its midpoint can
        // share the same 128 m draw cell as nearby kerbs and lane paint.
        span(world[0], (a) => fill(a, world, colour, y), true)
      }
    }
    if (data.forest) forestPaint(this.g.pavements.forest, key, data.forest, group)
    if (key === '0_-1') group(389, -193, (a) => promenadeFloor(a, fill))
    if (key === '-1_-1') group(-170, -197, (a) => merlionFloor(a, fill))
    forecourts(key, group)
    paintUnderpasses(key, group)
    for (const [x, z, h, word] of ways.words[key] ?? [])
      group(x, z, (a) => lettering(a, x, z, (h * 128) / 180, word))
    if (key === '-2_-1') {
      // The survey has two separate kerb rings around Blk 18. The
      // centreline-derived asphalt stops at the long island's north edge.
      const pocket = [
        -2595.8, -101.5, -2598.6, -101, -2601.3, -100.3, -2605.3, -98.7, -2610.8, -95.8, -2613.4, -94.6,
        -2614.9, -94.4, -2639.5, -93.5, -2643.3, -93.8, -2645.9, -94.9, -2654.2, -99, -2657.1, -100.2,
        -2660.5, -100.5, -2660.5, -101.47, -2645.8, -101, -2646, -100.4, -2645.2, -99.3, -2642.6, -97.9,
        -2641.1, -97.7, -2616, -98.6, -2613.9, -100, -2613.2, -101, -2613.3, -101.7, -2595.8, -102.6,
      ]
      const median = [
        -2616, -98.6, -2613.9, -100, -2613.2, -101, -2613.3, -101.7, -2613.7, -102, -2645.8, -101, -2646,
        -100.4, -2645.2, -99.3, -2642.6, -97.9, -2641.1, -97.7,
      ]
      span(pocket, (a) => {
        fill(a, [pocket], 0x8c959d, 0.023)
        fill(a, [median], 0x94c458, 0.037)
        strip(a, 0xead7b5, -2643.67, -92.2, -2612.2, -93.2, 0.051, 2.4)
        strip(a, yellow, -2641, -94.01, -2614, -94.88, 0.032, 0.145)
      })
    }
    for (const rings of data.rd) span(rings[0], (a) => fill(a, rings, 0x949aa1, 0.016))
    for (const p of data.link) span(p, (a) => fill(a, [p], 0xe6dbc8, 0.042))
    const shifts = new Map<number, number>()
    for (const [i, cm] of corrections[key] ?? []) shifts.set(i, cm)
    // Some surveys have paint but no visible roadway, e.g. a yellow
    // turning loop in Outram. Keep the source indices and traffic intact.
    const mask = clipped[key]
    for (const [i, [c, ...p]] of data.lane.entries()) {
      const parts = mask?.lane[i]
      if (parts) {
        for (const line of parts) span(line, (a) => paint(a, line, c))
      } else {
        const cm = shifts.get(i) ?? 0
        span(p, (a) => paint(a, kerbStroke(p, cm), c))
      }
    }
    for (const [i, [x, z, heading, c]] of data.arrow.entries())
      if (!mask?.arrow.includes(i)) group(x, z, (a) => arrow(a, x, z, heading, c))
    // Only ordinary white dashes on otherwise unmarked divided roads.
    // Keep them in the same cached pavement cells as the measured lines.
    for (const p of dividers[key] ?? []) span(p, (a) => paint(a, p, 'B'))
    for (const p of data.foot)
      span(p, (a) => {
        for (let j = 2; j < p.length; j += 2)
          strip(a, 0xe9d5b8, p[j - 2], p[j - 1], p[j], p[j + 1], 0.039, 1.92)
      })
    // Kerbs are painted black and white where they meet a signalised
    // crossing. A small traffic island there is striped all the way round.
    const lights = new Map<number, number[]>()
    for (const i of data.signals) {
      const line = data.cross[i]
      for (let j = 0; j < line.length; j += 2) {
        const k = Math.floor(line[j] / 16) * 4096 + Math.floor(line[j + 1] / 16)
        lights.set(k, [...(lights.get(k) ?? []), line[j], line[j + 1]])
      }
    }
    const signalled = (x: number, z: number) => {
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const near = lights.get((Math.floor(x / 16) + i) * 4096 + Math.floor(z / 16) + j)
          if (near)
            for (let k = 0; k < near.length; k += 2)
              if (Math.hypot(near[k] - x, near[k + 1] - z) < 13) return true
        }
      return false
    }
    for (const p of data.kerb)
      span(p, (a) => {
        let island = false
        if (lights.size && Math.hypot(p[0] - p.at(-2)!, p[1] - p.at(-1)!) < 0.5) {
          let round = 0
          for (let j = 2; j < p.length; j += 2) {
            round += Math.hypot(p[j] - p[j - 2], p[j + 1] - p[j - 1])
            island ||= signalled(p[j], p[j + 1])
          }
          island &&= round < 70
        }
        let at = 0
        for (let j = 2; j < p.length; j += 2) {
          const dx = p[j] - p[j - 2],
            dz = p[j + 1] - p[j - 1],
            len = Math.hypot(dx, dz)
          if (len <= 0.035) continue
          const yaw = Math.atan2(-dz, dx)
          a.box(0xe7e0cb, p[j - 2] + dx / 2, 0.044, p[j - 1] + dz / 2, len + 0.026, 0.102, 0.187, yaw)
          if (island || (lights.size && signalled(p[j - 2] + dx / 2, p[j - 1] + dz / 2)))
            for (let from = Math.floor(at / 2) * 2; from < at + len; from += 2) {
              const lo = Math.max(from, at),
                m = Math.min(from + 1, at + len) - lo
              if (m < 0.05) continue
              const t = (lo - at + m / 2) / len
              a.box(0x2d363c, p[j - 2] + dx * t, 0.046, p[j - 1] + dz * t, m, 0.106, 0.195, yaw)
            }
          at += len
        }
      })
    // Crossings own the paint only. A static copy of a pole at the first
    // point of each line would survive collection or sit out in traffic.
    data.cross.forEach((line, i) => {
      const signal = data.signals.includes(i)
      group(line[0], line[1], (a) => {
        for (let j = 2; j < line.length; j += 2) {
          const x = line[j - 2],
            z = line[j - 1],
            dx = line[j] - x,
            dz = line[j + 1] - z,
            len = Math.hypot(dx, dz)
          if (len < 0.3) continue
          if (!signal) {
            for (let n = 0.34; n < len; n += 1.1) {
              const u = x + (dx * n) / len,
                v = z + (dz * n) / len
              strip(
                a,
                white,
                u - (dz * 1.5) / len,
                v + (dx * 1.5) / len,
                u + (dz * 1.5) / len,
                v - (dx * 1.5) / len,
                0.032,
                0.56,
              )
            }
          }
        }
      })
    })
  }
  update() {
    const { x, z, d } = this.g
    this.root.visible = d < 68
    if (!this.root.visible) return
    const active = new Set<Cell>()
    const range = Math.max(226, 6 * d)
    const show = (cell: Cell) => {
      const mesh = cell.mesh ?? this.bake(cell)
      mesh.visible = true
      active.add(cell)
    }
    for (let i = Math.floor((x - range) / size); i <= Math.floor((x + range) / size); i++)
      for (let j = Math.floor((z - range) / size); j <= Math.floor((z + range) / size); j++) {
        const cell = this.cells.get(i * 1000 + j)
        if (cell) show(cell)
      }
    for (const cell of this.broad) {
      if (Math.abs(cell.x - x) < range + cell.w! && Math.abs(cell.z - z) < range + cell.h!) show(cell)
    }
    for (const cell of this.active) {
      if (!active.has(cell) && cell.mesh) cell.mesh.visible = false
    }
    if (this.root.children.length > 240)
      for (const cell of [...this.cells.values(), ...this.broad]) {
        if (cell.mesh && Math.hypot(cell.x - x, cell.z - z) > 1200) {
          cell.mesh.geometry.dispose()
          cell.mesh.removeFromParent()
          cell.mesh = undefined
        }
      }
    this.active = active
    this.anticipate()
  }
}

// Keep just the local survey in memory even after many map jumps. Each
// square owns all its cells, including features that cross the square's edge.
export class Survey {
  root = new T.Group()
  loaded = new Map<string, SurveyTile>()
  butterflies?: Pollinators
  constructor(public g: Game) {}
  add(key: string, data: SurveyData) {
    if (this.loaded.has(key)) return
    this.g.pavements.add(key, data)
    if (data.forest?.blooms) {
      this.butterflies ??= new Pollinators(this.root)
      this.butterflies.add(key, data.forest.blooms)
    }
    const tile = new SurveyTile(this.g)
    tile.add(key, data)
    tile.anticipate()
    this.root.add(tile.root)
    this.loaded.set(key, tile)
  }
  warmOne() {
    if (this.g.d >= 68) return
    for (const tile of this.loaded.values()) if (tile.warmOne()) break
  }
  trim() {
    for (const [key, tile] of this.loaded) {
      const [i, j] = key.split('_').map(Number)
      const distance = Math.max(Math.abs((i + 0.5) * 2048 - this.g.x), Math.abs((j + 0.5) * 2048 - this.g.z))
      if (distance < 3450 && this.g.d < 85) continue
      for (const m of tile.root.children) if (m instanceof T.Mesh) m.geometry.dispose()
      tile.root.removeFromParent()
      this.loaded.delete(key)
      this.butterflies?.remove(key)
      this.g.pavements.remove(key)
    }
  }
  update() {
    this.trim()
    this.root.visible = this.g.d < 68
    if (this.root.visible) for (const tile of this.loaded.values()) tile.update()
  }
}
