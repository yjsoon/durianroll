import { clamp, smooth } from '../geo'
import { at, finish, turns } from './course'
import { gap, sample, type Lap } from './ghost'
import { snackNames, splits, start, stretch, turnAt, turnAngle } from './line'
import { burstTime, type Race, type RaceEvent } from './race'

// Timing tower and track diagram are drawn in logical pixels, independently
// of WebGL scaling. All interactive controls live in accessible HTML.
type Pen = CanvasRenderingContext2D
type Message = { text: string; from: number; until: number; color: string; priority: number }
const ink = '#132139',
  navy = '#122140ed',
  paper = '#fff8de',
  gold = '#ffda3b',
  ice = '#65f6ed',
  coral = '#ff725d'
const cream = '#fffae8',
  white = '#ffffff'
const swatch = ['#53bfff', '#ffe3b3', '#9cdd46', '#ff8abb', '#ff503b']
const map = Array.from({ length: 301 }, (_, i) => at(start + (i * (finish - start)) / 300))
const stripe = at(finish)
const minX = Math.min(...map.map((p) => p.x))
const minZ = Math.min(...map.map((p) => p.z))
const mapScale = 150 / (Math.max(...map.map((p) => p.x)) - minX)
const mapHeight = (Math.max(...map.map((p) => p.z)) - minZ) * mapScale
const two = (n: number) => String(n).padStart(2, '0')
export function clock(seconds: number, precise = false) {
  const q = Math.max(0, Math.round(seconds * (precise ? 1000 : 100)))
  const t = Math.floor(q / (precise ? 1000 : 100))
  return (
    Math.floor(t / 60) +
    ':' +
    two(t % 60) +
    '.' +
    String(q % (precise ? 1000 : 100)).padStart(precise ? 3 : 2, '0')
  )
}
export function delta(dt: number) {
  return (dt > 0 ? '+' : '−') + Math.abs(dt).toFixed(2)
}
function text(
  ctx: Pen,
  x: number,
  y: number,
  size: number,
  label: string,
  fill: string,
  align: CanvasTextAlign = 'center',
  stroke = 0,
  title = false,
) {
  ctx.font = title
    ? '700 ' + size + 'px Fredoka, Nunito, sans-serif'
    : '900 ' + size + 'px Nunito, sans-serif'
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  if (stroke) {
    ctx.lineWidth = stroke
    ctx.strokeStyle = ink
    ctx.strokeText(label, x, y)
  }
  ctx.fillStyle = fill
  ctx.fillText(label, x, y)
}
function poly(ctx: Pen, points: number[], fill: string, stroke = 0, color = ink) {
  ctx.beginPath()
  ctx.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = color
    ctx.lineWidth = stroke
    ctx.stroke()
  }
}
function rect(
  ctx: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke = 0,
  border = ink,
) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = border
    ctx.lineWidth = stroke
    ctx.stroke()
  }
}
function dot(ctx: Pen, x: number, y: number, r: number, fill: string, stroke = 0, border = ink) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 2 * Math.PI)
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = border
    ctx.lineWidth = stroke
    ctx.stroke()
  }
}
function bolt(c: Pen, x: number, y: number, s = 1) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  poly(c, [-1, -11, 7, -11, 1, -2, 8, -2, -5, 12, -2, 3, -8, 3], gold, 2)
  c.restore()
}
function miniMap(c: Pen, r: Race, record: Lap | undefined) {
  c.beginPath()
  for (const p of map) c.lineTo((p.x - minX) * mapScale, (p.z - minZ) * mapScale)
  c.closePath()
  c.lineWidth = 8
  c.strokeStyle = '#101c35d9'
  c.stroke()
  c.lineWidth = 3.2
  c.strokeStyle = '#7391b9'
  c.stroke()
  c.beginPath()
  const progress = clamp((r.player.s - start) / (finish - start), 0, 1)
  for (let i = 0; i <= Math.floor(300 * progress); i++) {
    const p = map[i]
    c.lineTo((p.x - minX) * mapScale, (p.z - minZ) * mapScale)
  }
  c.lineWidth = 3.2
  c.strokeStyle = gold
  c.stroke()
  c.save()
  c.translate((stripe.x - minX) * mapScale, (stripe.z - minZ) * mapScale)
  c.rotate(stripe.yaw)
  c.fillStyle = ink
  c.fillRect(-9, -5, 18, 10)
  c.fillStyle = white
  for (let y = 0; y < 2; y++) for (let x = y; x < 4; x += 2) c.fillRect(x * 4 - 8, y * 4 - 4, 4, 4)
  c.restore()
  if (record && r.time < record.time) {
    const p = at(sample(record, r.time).s)
    dot(c, (p.x - minX) * mapScale, (p.z - minZ) * mapScale, 4.6, ice, 1.4)
  }
  for (const a of r.racers) {
    if (a === r.player || a.finish) continue
    const p = at(a.s)
    dot(c, (p.x - minX) * mapScale, (p.z - minZ) * mapScale, 3.75, swatch[a.id], 1.8)
  }
  const p = at(r.player.s)
  c.save()
  c.translate((p.x - minX) * mapScale, (p.z - minZ) * mapScale)
  c.rotate(p.yaw)
  poly(c, [0, -10, 7.2, 7, 0, 4.7, -7.2, 7], gold, 3)
  c.restore()
  text(c, 75, mapHeight + 20, 15.5, stretch(r.player.s), cream, 'center', 4.75)
}
function tower(c: Pen, r: Race, record?: Lap) {
  rect(c, 2, 4, 184, 58, 18, '#090e23b3')
  rect(c, 0, 0, 183, 58, 16, navy, 2.35, cream)
  // Two chequered corners and a sunflower-yellow place tab.
  c.save()
  c.beginPath()
  c.roundRect(0, 0, 183, 58, 16)
  c.clip()
  poly(c, [-1, -1, 74, -1, 61, 59, -1, 59], gold)
  for (let y = 0; y < 2; y++)
    for (let x = 0; x < 6; x++) {
      if ((x + y) % 2 === 0) continue
      c.fillStyle = ink
      c.fillRect(-1 + x * 6, y * 6, 6, 6)
    }
  c.restore()
  text(c, 21, 32, 38, String(r.rank), ink, 'center', 0, true)
  text(c, 48, 38, 16, '/ 6', ink)
  text(c, 125, 22.5, 23, clock(r.elapsed), white)
  // Cumulative sector progress with two fixed gaps.
  let prev = start
  for (let i = 0; i < 3; i++) {
    const x = 79 + i * 31
    rect(c, x, 41, 27, 6, 3, '#465772')
    const progress = clamp((r.player.s - prev) / (splits[i] - prev), 0, 1)
    if (progress > 0) rect(c, x, 41, Math.max(2, 27 * progress), 6, 3, progress >= 1 ? ice : gold)
    if (progress >= 1) poly(c, [x + 9, 43, x + 12, 44.5, x + 16, 41, x + 19, 41, x + 12, 47, x + 8, 44], ink)
    prev = splits[i]
  }
  if (record && r.time > 0.75) {
    const diff = gap(record, r.player.s, r.elapsed)
    rect(c, 66, 62, 115, 25, 10, ink)
    text(c, 78, 75, 12.5, 'BEST', paper, 'left')
    text(c, 171, 75, 15, delta(diff), diff > 0 ? coral : ice, 'right')
  }
}

function charge(c: Pen, r: Race, hint: string, small: boolean) {
  const ready = r.canBoost,
    running = r.surge > 0,
    pull = r.drafting > 0.35
  const fill = running ? r.surge / burstTime : r.charge
  const tint = running ? ice : ready ? gold : pull ? ice : paper
  const w = 155
  const shownSpeed = Math.round(r.player.speed * 3.6)
  text(c, -40, -54, 40, String(shownSpeed), cream, 'right', 6, true)
  text(c, -2, -47, 13.5, 'km/h', white, 'right', 4.5)
  rect(c, -w, -32, w, 33, 16, navy, 2.2, cream)
  for (let i = 0; i < 10; i++) {
    const x = -125 + i * 11.3,
      y = -24
    const on = clamp(fill * 10 - i, 0, 1)
    poly(c, [x, y + 17, x + 3, y, x + 11, y, x + 8, y + 17], '#44516d')
    if (on > 0) {
      poly(
        c,
        [x, y + 17, x + 3 * on, y + 17 - 17 * on, x + 8 + 3 * on, y + 17 - 17 * on, x + 8, y + 17],
        running ? ice : on > 0.1 ? gold : tint,
      )
    }
  }
  bolt(c, -139, -16, 1.04)
  const prompt = running
    ? 'BOOST'
    : ready
      ? hint
      : pull
        ? small
          ? 'DRAFT'
          : 'SLIPSTREAM'
        : small
          ? '× ' + r.food
          : 'SNACKS  ' + r.food
  text(c, -118, -50, small ? 13.5 : 15, prompt, tint, 'right', 4.5)
}

function direction(c: Pen, r: Race, compact: boolean) {
  const s = r.player.s
  const i = turnAt(s)
  const meters = Math.max(0, Math.round((turns[i] ?? finish) - s))
  if (meters > 141 || i === turns.length) return
  const color = meters < 45 ? gold : cream
  const left = turnAngle[i] < 0
  rect(c, -49, -16, 98, 32, 15, navy, 1.8, color)
  c.save()
  c.translate(-30, 0)
  c.scale(left ? -1 : 1, 1)
  poly(c, [-11, -3, 0, -3, 0, -9, 11, 0, 0, 9, 0, 3, -11, 3], color)
  c.restore()
  text(c, 14, 1, 15.5, 'T' + (i + 1) + (compact ? '' : ' / 19'), color)
}

export class LapHud {
  private cue?: Message
  event(e: RaceEvent, r: Race) {
    const tell = (text: string, color: string, span: number, priority: number) => {
      if (this.cue && this.cue.until > r.time && this.cue.priority > priority) return
      this.cue = { text, color, from: r.time, until: r.time + span, priority }
    }
    if (e.event === 'pass') tell(e.rank === 1 ? 'You’re leading!' : 'Up to P' + e.rank, gold, 1.3, 3)
    if (e.event === 'treat')
      tell(
        e.set ? 'Snack trio!' : snackNames[e.snack.kind],
        e.set ? gold : cream,
        e.set ? 1.18 : 0.76,
        e.set ? 1 : 0,
      )
    if (e.event === 'burst') tell('Full pelt!', ice, 1.07, 4)
    if (e.event === 'full' && r.surge <= 0) tell('Boost ready', gold, 1, 2)
    if (e.event === 'split' && e.sector < 2)
      tell('Sector ' + (e.sector + 1) + '   ' + clock(e.clock, true), ice, 1.65, 5)
    if (e.event === 'bump' && e.wall) tell('Mind the wall!', coral, 0.93, 2)
  }
  draw(c: Pen, r: Race, w: number, h: number, record?: Lap, touch = false, steady = false, hint = 'SPACE') {
    const compact = w < 670 || h < 435
    const portrait = h > w * 1.26
    const scale = clamp(Math.min(w / 852, h / 518), 0.76, 1.45)
    const pad = compact ? 10 : Math.round(18 * scale)
    c.save()
    c.lineJoin = c.lineCap = 'round'
    c.translate(pad, pad)
    c.scale(scale, scale)
    tower(c, r, record)
    c.restore()

    if (r.phase === 'grid') return
    if (r.phase === 'race' && r.time > 1) {
      const aside = portrait || w < 490
      c.save()
      c.lineJoin = c.lineCap = 'round'
      c.translate(aside ? pad + 54 * scale : w / 2, aside ? pad + 110 * scale : pad + 21 * scale)
      c.scale(scale, scale)
      direction(c, r, compact)
      c.restore()
    }
    const showMap = (!touch && w >= 630 && h >= 400) || (w >= 860 && h >= 525) || portrait
    if (showMap && (r.phase === 'race' || r.phase === 'parade')) {
      const factor = scale * (portrait ? 0.81 : 0.95)
      c.save()
      c.lineJoin = c.lineCap = 'round'
      c.translate(
        pad + 9 * scale,
        portrait ? pad + 136 * scale : h - (touch ? 122 : 33) - factor * (mapHeight + 28),
      )
      c.scale(factor, factor)
      miniMap(c, r, record)
      c.restore()
    }
    c.save()
    c.lineJoin = c.lineCap = 'round'
    const top = touch || compact
    c.translate(w - pad - 2, top ? pad + 54 + 76 * scale : h - pad - 7)
    c.scale(scale, scale)
    charge(c, r, hint, compact)
    c.restore()
    const live = r.phase === 'race'
    const cue = this.cue
    const go = live && r.time < 1.15
    if (r.phase === 'lights' || go) {
      c.save()
      c.lineJoin = c.lineCap = 'round'
      c.translate(w / 2, portrait || w < 490 ? Math.max(145, h * 0.275) : h * 0.226)
      c.scale(scale, scale)
      if (go) text(c, 0, 0, 49, 'GO!', gold, 'center', 8, true)
      else {
        rect(c, -80, -20, 160, 40, 19, ink, 2.5, cream)
        for (let j = 0; j < 5; j++)
          dot(
            c,
            -58 + j * 29,
            0,
            10.2,
            j < r.lights ? '#ff453b' : '#495573',
            j < r.lights ? 2.5 : 0,
            '#ffba6b',
          )
      }
      c.restore()
    } else if (live && cue && cue.until > r.time && h > 310) {
      const dt = r.time - cue.from,
        wait = cue.until - r.time
      c.save()
      const k = scale * (1 + (!steady && dt < 0.19 ? 0.08 * Math.sin((dt / 0.19) * Math.PI) : 0))
      c.translate(
        w / 2,
        portrait
          ? Math.max(186 + pad, h * 0.324)
          : w < 490
            ? Math.max(141, h * 0.32)
            : compact || touch
              ? h * 0.29
              : h - 45 * k,
      )
      c.scale(k, k)
      c.globalAlpha = steady ? 1 : smooth(0, 0.16, wait)
      c.lineJoin = 'round'
      text(c, 0, 0, compact ? 17 : 21, cue.text, cue.color, 'center', 5.5, true)
      c.restore()
    }
  }
}
