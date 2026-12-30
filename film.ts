/** Offline counterpart of the DOM scoreboard. It uses the same size,
 * traffic, neighbourhood and pickup rules as Hud. The MP4 has no controls. */
import { freePass, passTone } from './src/erp'
import { meter } from './src/combo'
import { GlobalFonts, loadImage, type SKRSContext2D } from '@napi-rs/canvas'
import { readFileSync, writeFileSync } from 'node:fs'
import { format, type Game, type Item } from './src/game'
import {
  notice,
  knockTone,
  cruiseCue,
  place,
  nearbyBus,
  Ticker,
  progress,
  label,
  caption,
  pickupTone,
} from './src/guide'
import { filmRail, comparison } from './src/finds'
import { Cues, levels, rolling } from './src/ambience'
const navy = '#153649',
  paper = '#fffbea',
  gold = '#ffcf36',
  pill = '#102f43ed'
export async function filmHud() {
  for (const [family, weight] of [
    ['Fredoka', 700],
    ['Nunito', 900],
  ] as const) {
    const f = family.toLowerCase()
    GlobalFonts.registerFromPath(
      'node_modules/@fontsource/' + f + '/files/' + f + '-latin-' + weight + '-normal.woff',
      family,
    )
  }
  const icon = await loadImage(readFileSync('public/durian.svg'))
  const sheet = await loadImage(readFileSync('public/finds.webp'))
  const ticker = new Ticker()
  const beds: number[][] = [],
    roll: number[][] = [],
    sounds: [number, string, number][] = [],
    cues = new Cues()
  const pulses: [number, number][] = []
  const count = new Intl.NumberFormat('en-SG')
  let lastToll = -100
  let titleAt = 0,
    lastKnock = -10
  return {
    toll(t: number) {
      lastToll = t
      pulses.push([t, passTone])
    },
    pickup(it: Item, g: Game, t: number) {
      const announce = ticker.add(it, g)
      if (announce) titleAt = t
      if (announce || it === g.streak.item) {
        if (!pulses.length || t - pulses.at(-1)![0] > 0.048) pulses.push([t, pickupTone(it, g)])
      }
    },
    writeSound(file: string, start: number, seconds: number) {
      // Render the little Web Audio sine pops in Hud.beep to a 48 kHz mono
      // track. Generate one continuous track even for a split capture.
      const rate = 48000
      const track = new Int16Array(Math.round(rate * seconds))
      for (const [t, hz] of pulses) {
        const at = Math.round((t - start) * rate)
        if (at > track.length || at < -rate * 0.17) continue
        let phase = 0
        for (let i = 0; i < rate * 0.16; i++) {
          const dt = i / rate
          const gain =
            dt < 0.012 ? 0.0001 * 920 ** (dt / 0.012) : 0.092 * (1 / 920) ** Math.min(1, (dt - 0.012) / 0.143)
          if (i + at >= 0 && i + at < track.length)
            track[i + at] += Math.round(32767 * Math.sin(phase) * gain)
          phase += (Math.PI * 2 * hz * 0.65 * (1 / 0.65) ** Math.min(1, dt / 0.064)) / rate
        }
      }
      writeFileSync(file, Buffer.from(track.buffer))
      writeFileSync(file + '.json', JSON.stringify({ beds, sounds, roll, start }))
    },
    draw(p: SKRSContext2D, g: Game, time: number) {
      const { market, street, waves } = levels(g)
      beds.push([time, market, street, waves])
      const floor = rolling(g)
      roll.push([time, floor.gain, floor.rate])
      cues.sample(g, time, (id, gain) => sounds.push([time, id, gain]))
      p.save()
      const scale = p.canvas.width / 1024,
        h = p.canvas.height / scale
      p.scale(scale, scale)
      p.lineJoin = 'round'
      p.textBaseline = 'middle'
      const font = (n: number, display = true) => {
        p.font = display ? '700 ' + n + 'px Fredoka' : '900 ' + n + 'px Nunito'
      }
      const len = (s: string) => p.measureText(s).width
      const box = (x: number, y: number, w: number, h: number, r: number, color: string) => {
        p.fillStyle = color
        p.beginPath()
        p.roundRect(x, y, w, h, r)
        p.fill()
      }
      const plate = (x: number, y: number, w: number, h: number) => {
        box(x - 2.6, y - 2.6, w + 5.2, h + 8.2, h, navy)
        box(x, y, w, h, h, paper)
      }
      const star = (x: number, y: number, size: number, n = 4) => {
        p.fillStyle = gold
        p.strokeStyle = navy
        p.lineWidth = 2.1
        p.beginPath()
        for (let i = 0; i < 2 * n; i++) {
          const a = (Math.PI * i) / n
          const r = i % 2 ? size * (n === 4 ? 0.32 : 0.54) : size
          p.lineTo(x + r * Math.sin(a), y - r * Math.cos(a))
        }
        p.closePath()
        p.stroke()
        p.fill()
      }
      p.save()
      p.translate(17, 42)
      p.rotate(-0.076)
      p.transform(1, 0, -0.07, 1, 0, 0)
      font(30)
      const word = len('Durian') + 6
      for (const [y, fill] of [
        [3, false],
        [0, false],
        [0, true],
      ] as const) {
        p.strokeStyle = navy
        p.lineWidth = 5.9
        for (const [x, s, col] of [
          [0, 'Durian', gold],
          [word, 'Roll', paper],
        ] as const) {
          p.fillStyle = col
          if (fill) p.fillText(s, x, y)
          else p.strokeText(s, x, y)
        }
      }
      star(word + len('Roll') + 9, -9, 8)
      star(word + len('Roll') + 16, 5, 4.7)
      p.restore()
      const [number, unit] = format(g.d).split(' ')
      font(25)
      const width = Math.max(146, Math.ceil(len(number) + 86))
      plate(18, 65, width, 47)
      p.drawImage(icon, 19, 66, 46, 46)
      p.fillStyle = navy
      p.fillText(number, 68, 81)
      const x = 68 + len(number) + 4
      font(16)
      p.fillText(unit, x, 84)
      box(68, 96, width - 62, 10, 5, navy)
      box(69.5, 97.5, width - 65, 7, 3.5, '#e6dfc9')
      const bar = progress(g.d) * (width - 65)
      if (bar > 0) {
        box(69.5, 97.5, bar, 7, 3.5, gold)
        p.save()
        p.clip()
        p.strokeStyle = '#ffb530'
        p.lineWidth = 5
        for (let i = 0; i <= bar + 8; i += 11) {
          p.beginPath()
          p.moveTo(68 + i, 96)
          p.lineTo(63 + i, 106)
          p.stroke()
        }
        p.restore()
      }
      font(13.5, false)
      const picked = g.sea
        ? g.collectedIslands + ' / ' + g.islands.length + ' islands'
        : count.format(g.count) + ' picked up'
      box(20, 122, len(picked) + 22, 23, 14, pill)
      p.fillStyle = paper
      p.fillText(picked, 31, 134)
      const district = place(g)
      font(18)
      const w = len(district) + 48,
        rx = 1006 - w
      plate(rx, 20, w, 34)
      p.fillStyle = navy
      p.fillText(district, rx + 32, 37)
      p.save()
      p.translate(rx + 17, 36)
      p.fillStyle = '#fc5f4a'
      p.beginPath()
      p.arc(0, -2, 7, Math.PI, 2 * Math.PI)
      p.quadraticCurveTo(7, 3, 0, 11)
      p.quadraticCurveTo(-7, 3, -7, -2)
      p.fill()
      p.fillStyle = paper
      p.beginPath()
      p.arc(0, -2, 2.7, 0, 2 * Math.PI)
      p.fill()
      p.restore()
      if (g.cruise && g.carriage) {
        font(15)
        const speed = 'Cruise   ' + Math.round(g.cruiseSpeed * 3.6) + ' km/h'
        box(20, 184, len(speed) + 28, 27, 14, '#006b52')
        p.fillStyle = paper
        p.fillText(speed, 34, 198)
        const cue = cruiseCue(g)
        if (cue) {
          const txt = cue.armed ? cue.text + '   ✓' : cue.text
          font(16)
          const length = len(txt) + 32
          box((1024 - length) / 2, h - 54, length, 33, 17, cue.armed ? '#ffda52' : pill)
          p.fillStyle = cue.armed ? '#163649' : paper
          p.fillText(txt, (1024 - length) / 2 + 16, h - 38)
        }
      }
      if (time - lastToll < 3.2) {
        font(19)
        const txt = freePass
        const length = len(txt) + 37
        box((1024 - length) / 2, h * 0.78 - 27, length, 36, 18, pill)
        p.fillStyle = paper
        p.fillText(txt, (1024 - length) / 2 + 18, h * 0.78 - 9)
      }
      const service = nearbyBus(g)
      if (service) {
        font(14, false)
        const w = len(service.dest!) + 54,
          u = 1005 - w
        box(u, 66, w, 28, 15, pill)
        p.fillStyle = paper
        p.fillText(service.dest!, u + 43, 80)
        box(u + 4, 69, 32, 22, 14, '#adf05e')
        p.fillStyle = navy
        p.textAlign = 'center'
        p.fillText(service.route!, u + 20, 80)
        p.textAlign = 'left'
      }
      p.save()
      p.translate(843, service ? 106 : 73)
      filmRail(p as unknown as CanvasRenderingContext2D, g, sheet as unknown as CanvasImageSource)
      p.restore()
      const combo = meter(g)
      if (g.sea && g.nextIsland) {
        p.save()
        p.translate(17, 184)
        comparison(p as unknown as CanvasRenderingContext2D, g, g.nextIsland)
        p.restore()
      }
      if (!g.won) {
        const sec = g.fast ? Math.max(0, Math.ceil(240 - g.elapsed)) : Math.floor(g.elapsed)
        const pace =
          (g.spotting ? 'Plane spotting  ' + g.jetCount + '/3   ' : g.fast ? 'Countdown  ' : 'Free Play  ') +
          Math.floor(sec / 60) +
          ':' +
          String(sec % 60).padStart(2, '0')
        font(14, false)
        box(20, 152, len(pace) + 23, 23, 14, paper)
        p.fillStyle = navy
        p.fillText(pace, 31, 164)
      }
      if (combo) {
        const top = g.sea ? 270 : 182
        font(15)
        const w = Math.max(137, len(combo.label) + 20)
        box(20, top, w, 35, 16, navy)
        p.fillStyle = combo.gold ? gold : paper
        p.fillText(combo.label, 32, top + 12)
        box(32, top + 23, w - 25, 5, 3, '#435f71')
        box(32, top + 23, (w - 25) * combo.fill, 5, 3, combo.gold ? gold : '#62ebbe')
      }
      const win = g.sets.awardAt(g.elapsed)
      if (win && !g.won) {
        p.save()
        p.globalAlpha = Math.min(1, win.age * 7, (2.5 - win.age) * 5)
        p.translate(21 - 18 * (1 - p.globalAlpha), (g.sea ? 290 : 203) + (combo ? 43 : 0))
        font(17)
        const n = len(win.title)
        box(-2, -18, n + 82, 36, 18, navy)
        box(0, -16, n + 78, 31, 16, gold)
        star(16, -1, 10, 5)
        p.fillStyle = navy
        p.fillText(win.title, 32, -1)
        font(14, false)
        p.fillText(win.total + '/' + win.total, 40 + n, -1)
        p.restore()
      }
      if (g.lastHit > lastKnock && g.hitPower > 0.32) {
        pulses.push([time, knockTone(g.hitPower)])
        lastKnock = g.lastHit
      }
      const tag = notice(g)
      if (tag) {
        const knock = tag.text
        p.save()
        const a = tag.age
        p.globalAlpha = Math.min(1, (tag.duration - a) * 5)
        p.translate(512, 67 + Math.sin(a * 29) * 5 * Math.max(0, 1 - a / 0.4))
        font(15, false)
        const arrowWidth = tag.turn !== undefined ? 21 : 0
        const width = Math.min(len(knock) + 30 + arrowWidth, 441)
        box(
          -width / 2,
          -15,
          width,
          30,
          16,
          tag.kind === 'hit' ? '#8c371ff2' : tag.kind === 'bonus' ? '#ffcf36' : '#106566',
        )
        if (tag.turn !== undefined) {
          p.save()
          p.translate(-width / 2 + 18, 0)
          p.rotate(tag.turn)
          p.fillStyle = '#ffe36d'
          p.beginPath()
          p.moveTo(0, -8)
          p.lineTo(6, 6)
          p.lineTo(0, 3)
          p.lineTo(-6, 6)
          p.fill()
          p.restore()
        }
        p.fillStyle = tag.kind === 'bonus' ? navy : '#fff6e7'
        p.textAlign = 'center'
        p.fillText(knock, arrowWidth / 2, 0, width - 21 - arrowWidth)
        p.restore()
      }
      const it = ticker.item
      if (it && ticker.until > g.elapsed) {
        const title = label(it),
          extra = caption(it)
        p.save()
        const f = Math.min(1, (time - titleAt) * 10)
        p.globalAlpha = Math.min(1, (ticker.until - g.elapsed) * 4)
        p.translate(512, h - 44 + 7 * (1 - f) ** 2)
        font(18)
        const b = len(title)
        font(15, false)
        const a = len(extra)
        const w = Math.min(640, a + b + 76)
        box(-w / 2, -19, w, 38, 22, pill)
        star(-w / 2 + 22, 0, 11, 5)
        p.fillStyle = gold
        font(18)
        p.fillText(title, -w / 2 + 42, 0, w - a - 73)
        p.fillStyle = paper
        font(15, false)
        p.fillText(extra, w / 2 - a - 20, 0)
        p.restore()
      }
      font(10.5, false)
      const osm = '© OpenStreetMap contributors'
      box(9, h - 22, len(osm) + 12, 16, 5, '#12374bc9')
      p.fillStyle = paper
      p.fillText(osm, 15, h - 14)
      p.restore()
    },
  }
}
