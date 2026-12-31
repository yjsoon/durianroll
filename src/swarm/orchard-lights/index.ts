import { BufferGeometry, Color, Float32BufferAttribute, Mesh, type Group } from 'three'
import { inPoly, type Pt } from '../../geo'
import type { Passage } from '../../passages'
import { atlasSize, schemes, tileHeight, tileWidth, windowMaterial } from './windows'

export const orchardLightsName = 'Orchard windows and canopy'

// Banks are clipped to portions of surveyed street-facing walls. Fractions
// run from one survey vertex to the next; don't cover the entire podium.
type Bank = [edge: number, from: number, to: number]
const fronts: [id: number, banks: Bank[]][] = [
  [-1, [[40, .04, .96], [41, .04, .96], [42, .03, .97], [44, .04, .96], [45, .03, .97], [46, .03, .97], [47, .03, .97]]],
  [56854, [[5, .60, .94], [8, .04, .98], [9, .02, .99], [10, .02, .98], [11, .02, .96]]],
  [60539, [[15, .29, .69]]],
  [60537, [[1, .065, .33], [1, .47, .70]]],
  [60540, [[10, .17, .61]]],
  [60677, [[24, .04, .96], [25, .04, .96], [26, .04, .96], [27, .04, .96], [38, .18, .94]]],
  [60538, [[22, .19, .76]]],
  [64267, [[0, .23, .95], [1, .08, .91]]],
  [64279, [[9, .06, .94], [10, .04, .93]]],
  [64396, [[0, .18, .95], [1, .06, .91]]],
  [64260, [[18, .44, .83]]],
  [67276, [[2, .20, .96], [3, .04, .96], [4, .04, .96], [5, .04, .96]]],
]
type Vertex = [x: number, y: number, z: number]

export function addOrchardLights(root: Group, id: number, origin: Pt, ring: Pt[], passage?: Passage) {
  const style = fronts.findIndex(([key]) => key === id)
  if (style < 0) return
  const [, banks] = fronts[style]
  const [dark, wall, accent, light] = schemes[style]
  const positions: number[] = [], uv: number[] = [], colors: number[] = [], indices: number[] = []
  const color = new Color()
  let alternate = false
  const quad = (a: Vertex, b: Vertex, c: Vertex, d: Vertex, tint?: string) => {
    const offset = positions.length / 3
    positions.push(...a, ...b, ...c, ...d)
    indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3)
    if (tint) {
      color.set(tint)
      for (let k = 0; k < 4; k++) uv.push(.5, .125)
    } else {
      color.set(0xffffff)
      const slot = style + (alternate ? schemes.length : 0)
      const x = (slot % 4) * tileWidth, y = Math.floor(slot / 4) * tileHeight
      const u = (x + 4) / atlasSize, s = (x + tileWidth - 4) / atlasSize
      const v = 1 - (y + tileHeight - 2) / atlasSize, t = 1 - (y + 2) / atlasSize
      uv.push(u, v, s, v, s, t, u, t)
      alternate = !alternate
    }
    for (let k = 0; k < 4; k++) colors.push(color.r, color.g, color.b)
  }
  for (const [edge, from, to] of banks) {
    const [x, z] = ring[edge], [u, v] = ring[(edge + 1) % ring.length]
    const width = Math.hypot(u - x, v - z), tx = (u - x) / width, tz = (v - z) / width
    const lo = from * width, hi = to * width, span = hi - lo
    if (span < 2.5) continue
    // A passage may recess its ground wall or omit it entirely. Require
    // solid backing all along the bank, not just at the midpoint.
    if (passage) {
      const n = Math.ceil(span / .8)
      let backed = true
      for (let j = 0; j <= n && backed; j++) {
        const at = lo + j * span / n
        backed = passage.parts.some(({ wall }) => inPoly(x + tx * at + tz * .10, z + tz * at - tx * .10, wall))
      }
      if (!backed) continue
    }
    const p = (at: number, y: number, out: number): Vertex =>
      [x - origin[0] + tx * at - tz * out, y, z - origin[1] + tz * at + tx * out]
    const face = (start: number, end: number, low: number, high: number, out: number, tint?: string) =>
      quad(p(start, low, out), p(end, low, out), p(end, high, out), p(start, high, out), tint)
    const under = (start: number, end: number, y: number, inner: number, outer: number, tint: string) =>
      quad(p(start, y, inner), p(end, y, inner), p(end, y, outer), p(start, y, outer), tint)

    const front = passage ? .14 : id === -1 ? .18 : .32
    const soffit = Math.min(passage?.clearance ?? 4.16, 4.16) - .28
    const tip = .98
    const n = Math.max(1, Math.round(span / 4.1)), pitch = span / n
    // A folded metal fascia with a recessed underside and bounced light
    // on the outer rim. All of it stays opaque and casts no second shadow.
    under(lo, hi, soffit, .01, tip, dark)
    face(lo, hi, soffit, soffit + .25, tip, dark)
    face(lo + .06, hi - .06, soffit + .06, soffit + .105, tip + .005, accent)
    quad(p(lo, soffit + .25, tip), p(hi, soffit + .25, tip), p(hi, soffit + .25, .01), p(lo, soffit + .25, .01), wall)
    for (const [i, dir] of [[lo, -1], [hi, 1]]) {
      const edge = [p(i, soffit, .01), p(i, soffit, tip), p(i, soffit + .25, tip), p(i, soffit + .25, .01)] as const
      if (dir < 0) quad(...edge, dark)
      else quad(edge[3], edge[2], edge[1], edge[0], dark)
    }
    for (let j = 0; j < n; j++) {
      const a = lo + j * pitch + .075, b = a + pitch - .15, mid = (a + b) * .5
      const top = soffit - .16
      if (j % 4 === (style % 2 ? 1 : 2)) {
        // A darker door pair breaks the rhythm of the illuminated displays.
        face(a, b, .12, top, front, dark)
        for (const [l, r] of [[a + .13, mid - .048], [mid + .048, b - .13]]) {
          face(l, r, .23, top - .14, front + .012, wall)
          face(l + .07, r - .07, top - .51, top - .43, front + .02, accent)
        }
        for (const h of [-.19, .12]) face(mid + h, mid + h + .07, .98, 1.45, front + .025, light)
      } else {
        face(a, b, .31, top, front)
        face(a + .10, b - .10, .32, .41, front + .014, dark)
      }
      // Warm lens and a broader bronze housing, visible from below.
      under(mid - .46, mid + .46, soffit - .014, .44, .85, wall)
      under(mid - .37, mid + .37, soffit - .023, .51, .77, light)
    }
  }
  if (!indices.length) return
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  const mesh = new Mesh(geometry, windowMaterial())
  mesh.name = orchardLightsName
  root.add(mesh)
}
