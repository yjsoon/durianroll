import { saves, session, savedObject } from './saves'
import { Game, format, spots, trials, bounds, type Item } from './game'
import { specs } from './props'
import { IslandMap } from './map'
import { heading } from './market'
import { clamp } from './geo'
import '@fontsource/fredoka/latin-700.css'
import '@fontsource/nunito/latin-900.css'
import '@fontsource/nunito/latin-700.css'
import './style.css'
const paths: Record<string, string> = {
  sound: '<path d="M4 9h4l5-4v14l-5-4H4Z" fill="currentColor"/><path d="M16 9q3 3 0 6m3-9q6 6 0 12"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4Z" fill="currentColor"/><path d="m17 10 4 4m0-4-4 4"/>',
  pause:
    '<rect x="5.5" y="4" width="4" height="16" rx="1.5" fill="currentColor" stroke="none"/><rect x="14.5" y="4" width="4" height="16" rx="1.5" fill="currentColor" stroke="none"/>',
  book: '<path d="M4 6q3-2 8 .6Q16 4 21 6v14q-5-2-9 .4Q8 18 3 20V6Zm8 1v13M6 9l3 .5M6 12l3 .5"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16"/>',
  timer: '<circle cx="12" cy="14" r="8"/><path d="M10 2h4m-2 0v3m0 5v4l3 1m3-7 2-2"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z" fill="#fa6250" stroke="#cf4539" stroke-width="1.2"/><circle fill="#fff" stroke="none" r="3.2" cx="12" cy="10"/>',
  mouse: '<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v3"/>',
  star: '<path d="m12 2 3 6.25 7 1-5 5 .99 7-6-3.3-6 3.3 1-7-5-5 7-1Z" fill="#ffc631" stroke-width="1.6"/>',
  grow: '<circle cx="12" cy="12" r="8"/><path d="m8 16 8-8M8 12v4h4m4-4V8h-4"/>',
}
export const icon = (k: string) =>
  `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${paths[k]}</svg>`
export const el = (id: string) => document.getElementById(id)!
const escapeHTML = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const btn = (id: string, text: string, k = id) =>
  `<button class="round" id="${id}" aria-label="${text}" title="${text}">${icon(k)}</button>`
const logo = `<div class="logo" aria-label="Roll Lah!"><span data-text="Roll">Roll</span> <span data-text="Lah!">Lah!</span><i>✦</i><b>✦</b></div>`
const flower = `<svg viewBox="0 0 72 72" class="flower" aria-hidden="true"><circle cx="36" cy="36" r="32" fill="#09bcaa" stroke="#14364a" stroke-width="3"/><path d="M12 44Q37 62 63 27Q68 56 39 66Q21 66 12 44" fill="#078f91"/><g transform="translate(32,33) rotate(-18)">${[0, 72, 144, 216, 288].map((a) => '<ellipse cx="0" cy="-12" rx="8.7" ry="11" fill="#ff6b60" stroke="#fffbda" stroke-width="3" transform="rotate(' + a + ')"/>').join('')}<circle r="7.6" fill="#ffca34"/></g><circle fill="#ffdf65" cx="57" cy="45" r="4"/><circle fill="#fff" cx="50" cy="15" r="3"/></svg>`
export function setup() {
  el('root').innerHTML = `<div id="hud" hidden>
 <section id="score">${logo}<div class="plate">${flower}<div class="figures"><strong id="size">60 <small>cm</small></strong><div class="bar"><div id="progress"></div></div></div></div><div id="count">0 picked up</div></section>
 <div id="center"><button id="location" title="Open Singapore map">${icon('pin')}<span id="district">Tiong Bahru</span></button><div id="timer"></div></div>
 <nav>${btn('book', 'Collection')}${btn('sound', 'Toggle sound')}${btn('pause', 'Pause (Esc)')}</nav>
 <div id="radar"><button aria-label="Open Singapore map" id="map"><canvas width="300" height="300" id="mini"></canvas><span>${icon('map')}</span></button></div>
 <a class="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>
 <div id="tips"><span class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Roll</span><span class="keys">${icon('mouse')} Drag to look</span><span class="touch">Drag left to roll · Right to look</span></div>
 <div id="toasts" role="status"></div><div id="target" hidden></div>
 <button id="challenge">${icon('timer')}<span>Time trials</span></button>
 <div id="stick" hidden><i></i></div><div id="pickup"></div></div>
 <div id="splash">${logo}<div class="loading">${flower}</div><span id="loadtext">Setting up Seng Poh Road…</span></div>
 <dialog id="menu"></dialog>`
}
const time = (n: number) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
export class Hud {
  paused = false
  panel = ''
  sound = saves.getItem('sgSound') !== 'off'
  ctx?: AudioContext
  lastBeep = 0
  lastPick = 0
  lastMessage = 0
  lastMap = -1
  lastHint = 0
  dialog = el('menu') as HTMLDialogElement
  dist = ''
  big?: HTMLCanvasElement
  constructor(
    public g: Game,
    public map: IslandMap,
    public restart: (mode?: number) => void,
  ) {
    for (const id of ['pause', 'challenge', 'book', 'map', 'location'])
      el(id).onclick = () => this.show(id === 'location' ? 'map' : id)
    this.dialog.oncancel = (e) => {
      e.preventDefault()
      this.close()
    }
    this.dialog.onclick = (e) => {
      if (e.target === this.dialog) this.close()
    }
    el('sound').onclick = () => {
      this.sound = !this.sound
      saves.setItem('sgSound', this.sound ? 'on' : 'off')
      this.setSound()
      this.beep(700)
    }
    this.setSound()
    g.message = (s) => this.notify(s)
  }
  setSound() {
    el('sound').innerHTML = icon(this.sound ? 'sound' : 'mute')
    el('sound').setAttribute('aria-pressed', String(this.sound))
  }
  enable() {
    try {
      if (this.sound && !this.ctx) this.ctx = new AudioContext()
      if (this.ctx?.state === 'suspended') void this.ctx.resume()
    } catch {}
  }
  beep(hz: number) {
    if (!this.sound || !this.ctx) return
    const c = this.ctx,
      t = c.currentTime
    if (t - this.lastBeep < 0.048) return
    this.lastBeep = t
    const o = c.createOscillator(),
      a = c.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(hz * 0.65, t)
    o.frequency.exponentialRampToValueAtTime(hz, t + 0.064)
    a.gain.setValueAtTime(0.0001, t)
    a.gain.exponentialRampToValueAtTime(0.065, t + 0.012)
    a.gain.exponentialRampToValueAtTime(0.0001, t + 0.155)
    o.connect(a).connect(c.destination)
    o.start()
    o.stop(t + 0.16)
  }
  notify(s: string) {
    el('toasts').textContent = s
    this.lastMessage = this.g.elapsed + 4.8
  }
  picked(t: Item) {
    const g = this.g
    if (t.k >= 0 && this.lastPick > g.elapsed + 1.6) return
    const m = el('pickup')
    m.innerHTML =
      icon('star') +
      '<b>' +
      escapeHTML(t.name) +
      '</b><span>' +
      (t.k >= 0
        ? specs[t.k][2]
        : t.k === -3
          ? 'Island hopping!'
          : t.k === -2
            ? 'Wah, landmark!'
            : 'Can fit lah!') +
      '</span>'
    this.lastPick = g.elapsed + 1.94
    this.beep(t.k === -2 ? 1150 : 430 + Math.random() * 225)
  }
  update(t: number) {
    const g = this.g
    if (g.result && !this.paused) {
      this.show('result')
      return
    }
    if (t - this.lastMap < 0.08) return
    this.lastMap = t
    const [n, unit] = format(g.d).split(' ')
    el('size').innerHTML = n + ' <small>' + unit + '</small>'
    const stages = [
      0.42, 1, 2, 4, 8, 16, 35, 48, 100, 250, 500, 1000, 1600, 4000, 10000, 20000, 40000, 200000,
    ]
    const next = stages.findIndex((d) => d > g.d)
    el('progress').style.width =
      (next < 1 ? 100 : (100 * (g.d - stages[next - 1])) / (stages[next] - stages[next - 1])) + '%'
    el('count').textContent = g.sea
      ? g.collectedIslands + ' / ' + g.islands.length + ' islands'
      : g.count.toLocaleString() + ' picked up'
    let dist = Infinity
    for (const [s, x, z] of spots) {
      const r = Math.hypot(g.x - x, g.z - z)
      if (r < dist) {
        this.dist = s
        dist = r
      }
    }
    el('district').textContent = g.sea ? 'Singapore Strait' : this.dist
    el('tips').hidden = g.elapsed > 3 || g.sea
    el('pickup').hidden = this.lastPick <= g.elapsed
    el('toasts').hidden = this.lastMessage <= g.elapsed
    if (g.trial) {
      el('timer').textContent =
        time(Math.max(0, Math.ceil(g.trial.time - g.elapsed))) + '  ·  Reach ' + format(g.trial.target)
      el('challenge').innerHTML = icon('timer') + 'End trial'
    }
    const target = el('target')
    const objective = g.sea
      ? g.islands.find((i) => !g.taken.has(i.id))
      : g.d >= 1000 && !g.taken.has('LMarina Bay Sands')
        ? g.special.find((t) => t.id === 'LMarina Bay Sands')
        : undefined
    target.hidden = !objective
    if (objective) {
      const dx = objective.x - g.x,
        dz = objective.z - g.z
      target.innerHTML =
        '<i style="transform:rotate(' +
        (Math.atan2(dx, -dz) - g.yaw) +
        'rad)">▲</i>' +
        objective.name +
        ' · ' +
        format(Math.hypot(dx, dz))
    }
    this.paint(el('mini') as HTMLCanvasElement, true)
  }
  paint(canvas: HTMLCanvasElement, mini: boolean) {
    const p = canvas.getContext('2d')!,
      g = this.g,
      w = canvas.width,
      h = canvas.height
    const range = g.sea ? 22000 : Math.max(87, g.d * 7)
    const k = mini ? w / (2 * range) : w / 57000
    const cx = mini ? g.x : -1200,
      cz = mini ? g.z : -3950
    p.fillStyle = '#6ad2e7'
    p.fillRect(0, 0, w, h)
    p.save()
    p.translate(w / 2, h / 2)
    if (mini) p.rotate(-g.yaw)
    p.scale(k, k)
    p.translate(-cx, -cz)
    function path(a: number[], color: string, width = 0) {
      p.beginPath()
      p.moveTo(a[0], a[1])
      for (let i = 2; i < a.length; i += 2) p.lineTo(a[i], a[i + 1])
      if (width) {
        p.strokeStyle = color
        p.lineWidth = width
        p.stroke()
      } else {
        p.fillStyle = color
        p.fill()
      }
    }
    this.map.data.land.forEach((a, i) => {
      if (!g.taken.has('i' + i)) path(a, '#b6df89')
    })
    for (const r of this.map.data.water) path(r, '#65c7de')
    if (mini && range < 1400) {
      for (const c of this.map.chunks.values()) {
        for (const [h, f, s, r, i] of c.b)
          if (
            Math.abs(r[0] - cx) < range * 1.6 &&
            Math.abs(r[1] - cz) < range * 1.6 &&
            !g.taken.has('b' + i)
          )
            path(r, '#eed9b3')
        for (const [b, , r] of c.r)
          if (Math.abs(r[0] - cx) < range * 1.9 && Math.abs(r[1] - cz) < range * 1.9)
            path(r, '#fffbea', Math.max(b, 2))
      }
      if (!g.taken.has('market')) path([-2678, 15, -2620, -23, -2579, 15, -2655, 73], '#fcaf72')
    }
    if (!mini || g.sea) {
      for (const s of g.sea ? g.islands : g.special) {
        if (g.taken.has(s.id)) continue
        p.beginPath()
        p.arc(s.x, s.z, (mini ? 8 : 7) / k, 0, Math.PI * 2)
        p.fillStyle = g.sea ? '#ffba16' : '#007e76'
        p.fill()
        p.strokeStyle = '#fff'
        p.lineWidth = 2 / k
        p.stroke()
      }
    }
    p.translate(g.x, g.z)
    p.scale(1 / k, 1 / k)
    p.rotate(g.yaw)
    const r = mini ? 25 : 15
    p.beginPath()
    p.moveTo(0, -r)
    p.lineTo(r * 0.75, r * 0.78)
    p.lineTo(0, r * 0.49)
    p.lineTo(-r * 0.75, r * 0.78)
    p.closePath()
    p.fillStyle = '#fc594c'
    p.lineJoin = 'round'
    p.strokeStyle = 'white'
    p.lineWidth = mini ? 10 : 6
    p.stroke()
    p.fill()
    p.lineWidth = mini ? 4 : 2
    p.strokeStyle = '#153249'
    p.stroke()
    p.restore()
    if (!mini) {
      p.font = '900 19px Nunito'
      p.textAlign = 'center'
      p.fillStyle = '#164059'
      for (const i of [0, 3, 4, 13, 19, 23, 27, 28, 29, 15, 9]) {
        const [n, x, z] = spots[i]
        p.fillText(n, w / 2 + (x - cx) * k, h / 2 + (z - cz) * k - 15)
      }
    }
  }
  close() {
    if (this.g.result && this.panel === 'result') return
    this.dialog.close()
    this.panel = ''
    this.paused = false
  }
  show(which: string) {
    const g = this.g
    if (which === 'challenge' && g.trial) which = 'end'
    this.panel = which
    this.paused = true
    const actions: (() => void)[] = []
    const action = (s: string, fn: () => void, style = '') =>
      '<button class="action ' + style + '" data-a="' + (actions.push(fn) - 1) + '">' + s + '</button>'
    let title = '',
      body = ''
    const resume = () => this.close(),
      fresh = () => this.restart()
    if (which === 'pause') {
      title = 'Take five, lah'
      body = `<p>Collect things up to a quarter of your diameter. Right now that’s <b>${format(g.d / 4)}</b>.</p>
   <p>Grow to 1.6 km and collect Marina Bay Sands to unlock island hopping.</p>
   <p class="touch">Drag on the left to roll. Drag farther to boost. Use the right to look around.</p><div class="manual"><span>Roll</span><b>WASD · Arrows</b><span>Look around</span><b>Drag · Q / E</b><span>Boost</span><b>Shift</b><span>Zoom</span><b>Scroll · + / −</b><span>Map</span><b>M</b></div>
   ${action('Resume', resume, 'primary')}${action('Start over', () => this.show('reset'))}${action('Map data & credits', () => this.show('credits'), 'plain')}`
    } else if (which === 'reset' || which === 'end') {
      title = which === 'end' ? 'End this trial?' : 'Start over?'
      body =
        '<p>' +
        (which === 'end'
          ? 'Return to your saved free roll.'
          : 'Your current roll will be reset. The collection stays in your field guide.') +
        '</p>' +
        action('Keep rolling', resume, 'primary') +
        action(which === 'end' ? 'Back to free roll' : 'Restart roll', fresh)
    } else if (which === 'challenge') {
      title = 'Time trials'
      body =
        '<p>Start at Tiong Bahru Market. Your free roll is saved while you race. Move to start the clock.</p>' +
        trials
          .map((m, i) =>
            action(
              '<b>' +
                m.title +
                '</b><span>' +
                format(m.target) +
                ' · ' +
                time(m.time) +
                '</span>' +
                (saves.getItem('best' + i) ? '<small>Best ' + saves.getItem('best' + i) + 's</small>' : ''),
              () => this.restart(i),
              'split',
            ),
          )
          .join('')
    } else if (which === 'result') {
      title = g.result
      if (g.trial && g.d >= g.trial.target) {
        const key = 'best' + trials.indexOf(g.trial)
        if (g.elapsed < Number(saves.getItem(key) || 1e5)) saves.setItem(key, g.elapsed.toFixed(1))
      }
      body =
        '<div class="large">' +
        (g.won ? '🏆' : format(g.d)) +
        '</div><p>' +
        (g.won
          ? 'Singapore and all 21 named offshore islands are yours!'
          : g.trial!.title + ' · ' + g.elapsed.toFixed(1) + ' s') +
        '</p><p>' +
        g.count.toLocaleString() +
        ' pickups · ' +
        g.landmarks +
        ' landmarks</p>' +
        (g.trial
          ? action('Try again', () => this.restart(trials.indexOf(g.trial!)), 'primary') +
            action('Back to free roll', fresh)
          : action('Roll again', fresh, 'primary'))
    } else if (which === 'book') {
      title = 'Collection'
      const history = savedObject('sgGuide') || {}
      const list = [...specs.map((s) => ({ name: s[0], s: s[1] })), ...g.special, ...g.islands]
      body =
        '<p>' +
        list.filter((s) => history[s.name]).length +
        ' of ' +
        list.length +
        ' discoveries across your rolls. Sizes show when each unlocks.</p><div class="list">' +
        list
          .map(
            (s) =>
              '<div class="row ' +
              (history[s.name] ? 'found' : '') +
              '">' +
              (history[s.name] ? icon('star') : icon('grow')) +
              '<b>' +
              s.name +
              '</b><span>' +
              (history[s.name] ? '✓' : format(s.s * 4)) +
              '</span></div>',
          )
          .join('') +
        '</div>'
    } else if (which === 'map') {
      title = 'Singapore'
      const disabled = g.trial || g.sea
      body =
        '<canvas id="atlas" width="950" height="640"></canvas><p>' +
        (disabled
          ? g.sea
            ? 'Gold dots mark the remaining islands.'
            : 'Fast travel is off during a trial.'
          : 'Pick a district or landmark to jump there with your ball.') +
        '</p>'
      if (!disabled) {
        const jump = async (x: number, z: number) => {
          this.dialog.querySelector('p')!.textContent = 'Loading streets…'
          await this.map.jump(x, z)
          g.yaw = heading
          resume()
        }
        body +=
          '<div class="destinations">' +
          [
            ...spots.slice(0, 16),
            ...g.special
              .slice(3)
              .map((l) => [l.name, l.x, l.z + Math.max(l.r * 1.3, 20)] as [string, number, number]),
            ...spots.slice(16),
          ]
            .map(([s, x, z]) => action(String(s), () => jump(Number(x), Number(z))))
            .join('') +
          '</div>'
      }
    } else {
      title = 'Map data & credits'
      body = `<p>Roll Lah! uses a map derived from <a href="https://github.com/garfield-oo7/fly-around-sg" target="_blank">Fly Around SG</a> by garfield-oo7 and contributors. Map © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a> under ODbL 1.0.</p>
   <p>Contains LTA and HDB information under the Singapore Open Data Licence, Google Open Buildings heights, Meta and WRI canopy data and ESA WorldCover and GEDTM30 terrain.</p>
   <p>Building heights include estimates. Street props, shops, architecture and terrain are stylised for play. Street movement is level. Elevation appears at city scale.</p><p>At sea the ball’s visible size is capped to keep the islands in view. Each island boosts its diameter for the next pickup.</p>
   <p><a href="/map/CREDITS.txt" target="_blank">Data sources, licences & downloads</a> · <a href="/map/build_map.py" download>Map converter</a> · <a href="/notices.txt" target="_blank">Software & fonts</a></p>${action('Back', () => this.show('pause'))}`
    }
    this.dialog.innerHTML =
      '<article>' +
      (which === 'result' ? '' : btn('close', 'Close')) +
      '<h1>' +
      title +
      '</h1>' +
      body +
      '</article>'
    this.dialog
      .querySelectorAll<HTMLButtonElement>('[data-a]')
      .forEach((b) => (b.onclick = actions[Number(b.dataset.a)]))
    if (el('close')) el('close').onclick = resume
    if (which === 'map') this.paint(el('atlas') as HTMLCanvasElement, false)
    if (!this.dialog.open) this.dialog.showModal()
    this.dialog.scrollTop = 0
  }
}
