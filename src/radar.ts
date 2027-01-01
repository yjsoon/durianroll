import { canTake, type Item, type Game, type Chunk } from './game'
import type { Expressways } from './expressways'
import type { IslandMap } from './map'

type Bounds = { left: number; right: number; top: number; bottom: number; path?: Path2D }
// Cache line bounds so the radar catches a long road even when its first
// point is far away. The weak keys let a discarded chunk be collected.
const bounds = new WeakMap<number[], Bounds>()
function extent(line: number[]) {
  let b = bounds.get(line)
  if (!b) {
    b = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity }
    for (let i = 0; i < line.length; i += 2) {
      b.left = Math.min(b.left, line[i])
      b.right = Math.max(b.right, line[i])
      b.top = Math.min(b.top, line[i + 1])
      b.bottom = Math.max(b.bottom, line[i + 1])
    }
    bounds.set(line, b)
  }
  return b
}
function trace(into: CanvasRenderingContext2D | Path2D, a: number[]) {
  into.moveTo(a[0], a[1])
  for (let i = 2; i < a.length; i += 2) into.lineTo(a[i], a[i + 1])
}
export function drawPaths(ctx: CanvasRenderingContext2D, x: number, z: number, radius: number) {
  const limit = radius * Math.SQRT2
  return (line: number[], color: string, width = 0) => {
    const b = extent(line)
    const r = limit + width * 0.5
    if (b.right < x - r || b.left > x + r || b.top > z + r || b.bottom < z - r) return
    if (!b.path && line.length > 20 && typeof Path2D !== 'undefined') {
      b.path = new Path2D()
      trace(b.path, line)
    }
    if (!b.path) {
      ctx.beginPath()
      trace(ctx, line)
    }
    if (width) {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      if (b.path) ctx.stroke(b.path)
      else ctx.stroke()
    } else {
      ctx.fillStyle = color
      if (b.path) ctx.fill(b.path)
      else ctx.fill()
    }
    return true
  }
}

export function drawExpressways(
  p: CanvasRenderingContext2D,
  path: ReturnType<typeof drawPaths>,
  express: Expressways,
  k: number,
  target?: number,
  mini = false,
  ramp?: number,
) {
  p.save()
  p.lineJoin = 'round'
  // Leave both directions visible. Draw the chosen carriageway over
  // crossings, then its off-ramp, even when the latter goes underground.
  const paint = (id?: number) => {
    const picked = id !== undefined
    for (const underground of [true, false]) {
      p.lineCap = underground ? 'butt' : 'round'
      p.setLineDash(underground ? [12 / k, 9 / k] : [])
      for (const border of [true, false]) {
        for (const { line, road, tunnel, width } of express.paints) {
          if (underground !== tunnel) continue
          if (picked) {
            if (id !== road.id) continue
          } else {
            if (road.id === target || road.id === ramp) continue
            if (road.arterial && !mini && k < 0.057) continue
            if (tunnel && !road.arterial && (mini || k < 0.6) && road.id % 2 && !road.link) continue
            if (road.link && !mini && k < 0.3) continue
          }
          const edge = border ? (mini ? 1.3 : picked ? 3.4 : 2.6) / k : 0
          const color = picked
            ? border
              ? '#fffef3'
              : id === ramp
                ? '#da4b33'
                : '#058062'
            : tunnel
              ? border
                ? '#fffde9'
                : '#5a7894'
              : border
                ? '#ac7843'
                : '#ffd45c'
          const weight = picked ? 7 : road.link ? 1.6 : mini ? 2.65 : road.arterial ? 3.6 : 4.8
          path(line, color, Math.max(width, weight / k) + edge)
        }
      }
    }
  }
  paint()
  if (target !== undefined) paint(target)
  if (ramp !== undefined && ramp !== target) paint(ramp)
  p.restore()
}

// The physical pickups stay where they are. Use one visible dot for a
// cluster and favour larger finds as the player outgrows small objects.
export function radarPickups(g: Game, range: number) {
  const inside = g.indoors
  const ranked: { item: Item; score: number }[] = []
  const selected: Item[] = []
  if (g.sea || g.d >= 70) return selected
  const highway = g.highwayOnly
  for (const it of g.items) {
    if (it.k < 0 || it.toss?.airborne || !!it.indoor !== inside || g.taken.has(it.id) || !canTake(g.d, it.s))
      continue
    if (it.s < g.d * 0.033 || (it.lift && it.lift > g.d + 0.042) || (it.table && g.taken.has(it.table)))
      continue
    if (it.motion && it.motion.fade < 0.52) continue
    if (!g.reachable(it, highway)) continue
    const ds = (it.x - g.x) ** 2 + (it.z - g.z) ** 2
    if (ds > (range * 0.96) ** 2) continue
    // Mark the original destination first. A trail can fill gaps on the
    // radar without replacing the larger finds at either end.
    const trail = it.pavingY !== undefined
    ranked.push({ item: it, score: ds / (1 + (it.s / g.d) * 6) ** 2 + (trail ? range * range : 0) })
  }
  ranked.sort((a, b) => a.score - b.score)
  const gap = (range * (inside ? 0.101 : 0.135)) ** 2
  for (const { item } of ranked) {
    if (selected.some((a) => (item.x - a.x) ** 2 + (item.z - a.z) ** 2 < gap)) continue
    selected.push(item)
    if (selected.length === 24) break
  }
  return selected
}

// Keep a north-up patch larger than the circular minimap. A turn, a pickup
// or one step down the street normally needs just one textured rectangle.
// The outline of a building is invalidated as soon as it is collected.
export class RadarBase {
  private canvas?: HTMLCanvasElement
  private cx = 0
  private cz = 0
  private reach = 0
  private detailed = false
  private chunks: Chunk[] = []
  private buildings: number[] = []
  private islands = -1
  private market = false
  private count = -1
  paint(ctx: CanvasRenderingContext2D, map: IslandMap, range: number) {
    const g = map.game,
      x = g.x,
      z = g.z
    const detailed = range < 1400
    const market = detailed && !g.taken.has('market')
    const fromCentre = Math.max(Math.abs(this.cx - x), Math.abs(this.cz - z))
    const invalidate =
      fromCentre + 1.435 * range > this.reach ||
      this.reach > range * 2.9 ||
      this.detailed !== detailed ||
      g.collectedIslands !== this.islands ||
      market !== this.market ||
      (detailed &&
        (this.chunks.length !== map.chunks.size ||
          Array.from(map.chunks.values()).some((chunk, i) => chunk !== this.chunks[i]) ||
          (g.count !== this.count && this.buildings.some((i) => g.taken.buildings[i]))))
    if (!this.canvas) {
      this.canvas = document.createElement('canvas')
      this.canvas.height = this.canvas.width = 576
    }
    const p = this.canvas.getContext('2d', { alpha: false })!
    if (invalidate) {
      this.cx = x
      this.cz = z
      const r = (this.reach = range * 2.3),
        w = this.canvas.width
      this.market = market
      this.detailed = detailed
      this.islands = g.collectedIslands
      this.buildings.length = 0
      this.chunks = detailed ? Array.from(map.chunks.values()) : []
      p.setTransform(1, 0, 0, 1, 0, 0)
      p.fillStyle = '#6ad2e7'
      p.fillRect(0, 0, w, w)
      p.translate(w / 2, w / 2)
      p.scale(w / (2 * r), w / (2 * r))
      p.translate(-x, -z)
      const path = drawPaths(p, x, z, r / Math.SQRT2)
      map.data.land.forEach((a, i) => {
        if (!g.taken.has('i' + i)) path(a, '#b6df89')
      })
      for (const a of map.data.water) path(a, '#65c7de')
      for (const chunk of this.chunks) {
        for (const [, , , line, i] of chunk.b) {
          if (!g.taken.buildings[i] && !g.omitted.has(i) && path(line, '#eed9b3')) this.buildings.push(i)
        }
        for (const road of chunk.r) path(road[2], road.foot ? '#f0ce9e' : '#fffbea', Math.max(road[0], 2))
      }
      if (g.express && !g.sea) drawExpressways(p, path, g.express, w / (2 * r), undefined, true)
      const outline = market && g.special.find((site) => site.id === 'market')?.points
      if (outline) path(outline.flat(), '#fcaf72')
    }
    this.count = g.count
    ctx.drawImage(p.canvas, this.cx - this.reach, this.cz - this.reach, 2 * this.reach, 2 * this.reach)
  }
}
