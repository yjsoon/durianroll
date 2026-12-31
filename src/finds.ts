import { treeName } from './heritage'
import { malls } from './malls'
import { cbd } from './cbd'
import ids from './finds.json'
import { isSite, shortName } from './districts'
import { railCode } from './mrt-data'
import { format, type Item, type Game } from './game'
import { bounds } from './game'
import { inPoly } from './geo'
import { landingRadius, type Island } from './islands'

const cells: Record<string, number> = ids
const sheetRows = Math.ceil((1 + Math.max(...Object.values(cells))) / 20)
export const badge = (name: string) => cells[name] ?? 0
export function badgeStyle(name: string) {
  const n = badge(name)
  return (
    'background-size:2000% ' +
    sheetRows * 100 +
    '%;background-position:' +
    ((n % 20) / 19) * 100 +
    '% ' +
    (Math.floor(n / 20) / (sheetRows - 1)) * 100 +
    '%'
  )
}
export const badgeTint = (t: Item) =>
  t.k === -3 ? '#a2edfd' : isSite(t) ? '#ffe399' : t.k <= -5 ? '#a0e4cf' : '#fffbe9'
export const badgeTitle = (t: Item) =>
  shortName(t).replace(' MRT station', '').replace(' MRT', '').replace('Singapore ', 'SG ')

export const badgeInfo = (t: Item) => {
  if (t.k === -9) return (t.lift || 0) > 5 ? 'Caught in flight' : 'Changi Airport'
  if (t.k === -8 || t.k === -7)
    return t.name.replace(' carriage', '').replace(' viaduct', '').replace(' train car', '')
  if (t.k === -5 || t.k === -6) return railCode(t) + ' · ' + format(t.s)
  if (t.k === -3) return distanceLabel(t.s) + ' across'
  if (t.k === 19 && t.dest) return t.dest
  if (t.k === 63 || t.k === 64 || t.k === 68) return t.stop ?? format(t.s)
  if (t.k === 62) return treeName(t) ?? 'NParks'
  if (t.k === -1)
    return (
      format(t.s) +
      ((cbd.get(t.idx!)?.height ?? malls.get(t.idx!)?.height ?? t.s) < t.s ? ' across' : ' tall')
    )
  if (isSite(t)) return 'Landmark'
  return format(t.s)
}

// Large buildings and rail lines can arrive dozens at a time. Reserve a
// place for the newest landmark and carriage through the next few blocks.
export function recent(g: Game): Item[] {
  const finds = g.finds
  if (finds.length < 2) return finds
  const top: Item[] = []
  const add = (item?: Item) => {
    if (item && top.length < 4 && !top.includes(item)) top.push(item)
  }
  if (finds[0]?.k === -9) add(finds[0])
  if (g.sea) {
    for (const t of finds) if (t.k === -3 && top.length < 3) add(t)
    add(finds.find((t) => t.id === 'LMarina Bay Sands'))
  }
  if (!g.sea) add(finds.find((t) => t.id === 'LMarina Bay Sands'))
  add(finds[0])
  add(finds.find((t) => t.k === -2))
  add(finds.find((t) => t.k === -9))
  add(finds.find((t) => t.k === -8))
  for (const item of finds) {
    if (top.length >= 4) break
    if (top.some((i) => item.k < -4 && item.k === i.k)) continue
    add(item)
  }
  return top
}

export function distanceLabel(m: number) {
  if (m < 1000) return Math.ceil(m) + ' m'
  return (Math.ceil(m) / 1000).toFixed(3).replace(/\.?0+$/, '') + ' km'
}
// The route points to an island we can take. If we roll up to a larger
// one, briefly compare that island instead, without retargeting the arrow.
export function compareIsland(g: Game, target: Island, previous: string) {
  const d = g.visual
  const range = (it: Island) => Math.hypot(g.x - it.x, g.z - it.z)
  if (g.eligible(target) && range(target) <= landingRadius(target, d)) return target
  let closest = target
  let best = Infinity
  for (const it of g.islands) {
    // Crossing Singapore en route to another island is ordinary play.
    // Keep its final requirement for when it is the last island left.
    const held = it.id === previous
    if (!it.idx || it === target || g.taken.has(it.id) || (!held && g.eligible(it))) continue
    const distance = range(it)
    // Reclaimed coastlines can extend far beyond the landing point.
    if (
      distance > landingRadius(it, d) * (held ? 1.9 : 1.5) &&
      (distance > it.s || !inPoly(g.x, g.z, it.points))
    )
      continue
    const score = distance * (held ? 0.8 : 1)
    if (score < best) {
      closest = it
      best = score
    }
  }
  return closest
}

const cream = '#fffbea',
  ink = '#153649',
  gold = '#ffda46',
  water = '#84d8e6'
const ranges = new WeakMap<Island, number[]>()
const chartBox = (
  p: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
) => {
  p.fillStyle = fill
  p.beginPath()
  p.roundRect(x, y, w, h, r)
  p.fill()
}
// A constant-scale comparison inset. In the main scene the player's
// diameter compresses logarithmically over 1.9 km so the chart fits.
// Here the circle and the island always use the exact same metres/pixel.
export function comparison(p: CanvasRenderingContext2D, g: Game, target: Island) {
  p.save()
  p.lineJoin = 'round'
  chartBox(p, 0, 0, 219, 78, 20, '#123449ec')
  chartBox(p, 10, 3, 58, 58, 29, '#24556c')
  const ready = g.eligible(target)
  const ratio = 50 / Math.max(g.d, target.s)
  const r = g.d * 0.5 * ratio
  if (!ranges.has(target)) {
    const { x, z } = bounds(target.points.flat())
    ranges.set(target, [x, z])
  }
  const [cx, cz] = ranges.get(target)!
  p.beginPath()
  for (const [x, z] of target.points) p.lineTo(39 + (x - cx) * ratio, 32 + (z - cz) * ratio)
  p.closePath()
  p.fillStyle = ready ? '#95ec77' : water
  p.fill()
  p.strokeStyle = cream
  p.lineWidth = 1.1
  p.stroke()
  p.beginPath()
  p.arc(39, 32, r, 0, Math.PI * 2)
  p.strokeStyle = ink
  p.lineWidth = 3
  p.stroke()
  p.strokeStyle = ready ? gold : cream
  p.lineWidth = 1.5
  p.stroke()
  // The gold bar marks the maximum pickup span at this diameter.
  p.beginPath()
  p.moveTo(39 - r * 0.25, 16)
  p.lineTo(39 + r * 0.25, 16)
  p.moveTo(39 - r * 0.25, 14)
  p.lineTo(39 - r * 0.25, 18)
  p.moveTo(39 + r * 0.25, 14)
  p.lineTo(39 + r * 0.25, 18)
  p.strokeStyle = gold
  p.stroke()
  p.textBaseline = 'middle'
  p.textAlign = 'center'
  p.fillStyle = cream
  p.font = '900 12px Nunito'
  p.fillText('To scale', 39, 67, 60)
  p.textAlign = 'left'
  p.font = '700 16px Fredoka'
  p.fillText(target.name, 79, 17, 130)
  p.fillStyle = ready ? gold : water
  p.font = '900 15px Nunito'
  const needed = distanceLabel(4 * target.s)
  p.fillText((ready ? 'Ready · ' : 'Needs ') + needed, 79, 39, 133)
  p.fillStyle = '#d3eeef'
  p.font = '900 13px Nunito'
  p.fillText(distanceLabel(target.s) + ' across', 79, 59, 131)
  p.restore()
}

// The offline capture has no DOM controls. Use the same badge catalogue,
// colours, ordering and labels as the interactive buttons.
export function filmRail(p: CanvasRenderingContext2D, g: Game, sheet: CanvasImageSource) {
  const rows = recent(g)
  if (!rows.length) return
  p.save()
  p.lineJoin = 'round'
  p.textBaseline = 'middle'
  p.textAlign = 'right'
  const title = 'Finds  ' + g.finds.length
  p.font = '700 15px Fredoka'
  const w = p.measureText(title).width + 38
  chartBox(p, 164 - w, 0, w, 25, 14, ink)
  p.fillStyle = cream
  p.fillText(title, 153, 12)
  p.fillStyle = gold
  p.beginPath()
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 3.1 : 8
    p.lineTo(178 - w + Math.sin((i * Math.PI) / 4) * r, 12 - Math.cos((i * Math.PI) / 4) * r)
  }
  p.closePath()
  p.fill()
  p.textAlign = 'left'
  rows.forEach((t, i) => {
    const y = 31 + 49 * i
    chartBox(p, 0, y, 164, 44, 24, '#103146eb')
    chartBox(p, 3, y + 3, 38, 38, 20, badgeTint(t))
    const n = badge(t.name)
    p.drawImage(sheet, (n % 20) * 96, Math.floor(n / 20) * 96, 96, 96, 2, y + 2, 40, 40)
    p.fillStyle = i === 0 ? gold : cream
    p.font = '900 14px Nunito'
    p.fillText(badgeTitle(t), 48, y + 14, 106)
    p.fillStyle = '#cfeef3'
    p.font = '900 11px Nunito'
    p.fillText(badgeInfo(t), 48, y + 30, 103)
  })
  p.restore()
}
