// What the lens can see of the durian, read back from the software
// renderer's depth buffer. Imports nothing from src/swarm/corner-sight, so
// the same file runs on an unpatched checkout for the "before" numbers.
import * as T from 'three'
import { cbdBase } from '../../../src/cbd'
import { malls } from '../../../src/malls'
import { deckLimit } from '../../../src/void-deck'
import { inPoly } from '../../../src/geo'
import { LiteRenderer } from '../../../src/lite'
import type { Game } from '../../../src/game'
import type { View } from '../../../src/view'
import type { IslandMap } from '../../../src/map'

export type Sample = {
  /** Share of 13 points on the near face of the fruit with nothing drawn in front. */
  seen: number
  centre: boolean
  /** Share of the pavement points 1.5 and 3 diameters ahead that are in view. */
  ahead: number
  /** Lens inside a building outline, below its roof. */
  buried: boolean
  /** Lens to centre, metres. */
  boom: number
  /** Elevation of the lens above the centre, radians. */
  elevation: number
}

// Unit disc: centre, an inner ring of four and an outer ring of eight.
const disc: [number, number][] = [[0, 0]]
for (let i = 0; i < 4; i++) disc.push([0.45 * Math.cos(i * 1.5708 + 0.785), 0.45 * Math.sin(i * 1.5708 + 0.785)])
for (let i = 0; i < 8; i++) disc.push([0.85 * Math.cos(i * 0.7854), 0.85 * Math.sin(i * 0.7854)])

const matrix = new T.Matrix4()

/** Is the lens inside a solid outline? Void decks and open passages the
 * player currently fits under do not count. */
export function buried(g: Game, x: number, z: number, height: number) {
  let inside = false
  g.nearby(x, z, 190, (i) => {
    if (inside || g.taken.buildings[i]) return
    const [u, v, w, b, top] = g.sky[i]
    if (Math.abs(x - u) > w * 0.5 + 2 || Math.abs(z - v) > b * 0.5 + 2) return
    const mall = malls.get(i)
    const points = cbdBase(i) ?? mall?.points ?? g.footprints.get(i)
    if (!points || height > (mall?.podium ?? top)) return
    if (g.d <= deckLimit && g.deck(i)) return
    const plan = g.opening(i)
    if (plan && g.d + g.roof <= plan.limit + 1e-7) return
    inside = inPoly(x, z, points)
  })
  return inside
}

/** Draw the frame once more without the fruit and with every building the
 * view hid for the sightline put back, then compare depths. Call after
 * View.draw and after any capture of the same frame. */
export function sample(g: Game, view: View, map: IslandMap): Sample {
  const renderer = view.renderer as LiteRenderer
  const cam = view.camera,
    c = view.shell.position,
    d = view.d
  const hidden: T.Object3D[] = []
  for (const b of map.details.values())
    if (!b.visible) {
      b.visible = true
      hidden.push(b)
    }
  view.shell.visible = false
  LiteRenderer.prototype.render.call(renderer, view.scene, cam)
  view.shell.visible = true
  for (const b of hidden) b.visible = false
  const { width: w, height: h } = renderer.domElement
  const e = matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements
  /** 1 clear, 0 covered, -1 off screen. */
  const clear = (x: number, y: number, z: number, slack: number) => {
    const depth = e[3] * x + e[7] * y + e[11] * z + e[15]
    if (depth <= cam.near) return -1
    const px = Math.floor((w / 2) * (1 + (e[0] * x + e[4] * y + e[8] * z + e[12]) / depth))
    const py = Math.floor((h / 2) * (1 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / depth))
    if (px < 0 || py < 0 || px >= w || py >= h) return -1
    return renderer.depth[py * w + px] > 1 / Math.max(cam.near, depth - slack) ? 0 : 1
  }
  const dx = cam.position.x - c.x,
    dy = cam.position.y - c.y,
    dz = cam.position.z - c.z
  const flat = Math.hypot(dx, dz) || 1e-6,
    boom = Math.hypot(flat, dy)
  const nx = dx / boom,
    ny = dy / boom,
    nz = dz / boom
  const rx = -dz / flat,
    rz = dx / flat
  const ux = -rz * ny,
    uy = rz * nx - rx * nz,
    uz = rx * ny
  const r = 0.46 * d
  let seen = 0,
    centre = false
  disc.forEach(([a, b], i) => {
    const out = Math.sqrt(1 - a * a - b * b) * r
    // Off-screen counts as covered: the player cannot see it either.
    const ok =
      clear(
        c.x + (rx * a + ux * b) * r + nx * out,
        c.y + uy * b * r + ny * out,
        c.z + (rz * a + uz * b) * r + nz * out,
        0.1 * d,
      ) === 1
    seen += +ok
    if (!i) centre = ok
  })
  const s = Math.sin(g.yaw),
    co = Math.cos(g.yaw)
  let ahead = 0
  for (const reach of [1.5, 3]) {
    const state = clear(c.x + s * reach * d, view.crest + 0.03, c.z - co * reach * d, 0.3 * d)
    // A wall across the path is in view by definition.
    if (state === 1 || buried(g, c.x + s * reach * d, c.z - co * reach * d, 0.1)) ahead += 0.5
  }
  return {
    seen: seen / disc.length,
    centre,
    ahead,
    buried: buried(g, cam.position.x, cam.position.z, cam.position.y - view.crest),
    boom,
    elevation: Math.atan2(dy, flat),
  }
}
