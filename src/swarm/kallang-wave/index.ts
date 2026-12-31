import { Controller, Turn } from '../../controller'
import { leaveTrip, stampTrip } from '../../day-trips'
import { routeQuota } from '../trip-quota'
import { clamp } from '../../geo'
import { icon } from '../../hud'
import { LiteRenderer } from '../../lite'
import { saves } from '../../saves'
import { View } from '../../view'
import { Arena } from './scene'
import { Stadium, tau } from './trip'
import './stadium.css'

export async function launch() {
  document.title = 'Kallang Wave · Durian Roll'
  await document.fonts.ready
  const t = new Stadium(), g = t.game
  const v = new View(g, new URLSearchParams(location.search).has('lite') ? new LiteRenderer() : undefined)
  const arena = new Arena(t, v), canvas = v.renderer.domElement
  const touch = matchMedia('(pointer: coarse)').matches
  canvas.setAttribute('aria-label', 'Kallang Wave stadium and running track')
  const initial = saves.getItem('sgSteady')
  g.steady = initial === null ? matchMedia('(prefers-reduced-motion: reduce)').matches : initial === 'on'
  const root = document.getElementById('root')!
  root.innerHTML = `<main id="kallang">
    <section><b>Kallang Wave</b><span></span><div class="banks"><i>1</i><i>2</i><i>3</i></div></section>
    <nav><button aria-label="Toggle sound"></button><button class="pause" aria-label="Pause (Esc)">${icon('pause')}</button></nav>
    <output></output><div class="stick" hidden><i></i></div>
    <button class="turn" aria-label="Turn around (T)">${icon('replay')}</button>
    <a class="credit" target="_blank" rel="noopener" href="/swarm/kallang-wave/SOURCES.txt">© OpenStreetMap contributors</a>
    <dialog aria-label="Kallang Wave"><h2>Kallang Wave</h2><strong></strong>
    <button class="resume">Resume</button><button>Back to my roll</button>
    <p>Boost straight down the dotted line. Cross red, gold and jade in order, within 6.8 seconds of each other. Too late? Back up past red and try again.</p>
    <p>Hit the ball towards the lit goal. Catch it on the way back. Hold left or right on the red track for one lap, before or after the goal.</p>
    <button class="steady"></button>
    <small>Arrows, WASD or drag left side to roll. Shift, Space or a longer drag to boost. Q/E or drag right side to look. T turns, R recentres, B flicks. Esc pauses.</small>
    <a target="_blank" rel="noopener" href="/swarm/kallang-wave/SOURCES.txt">Illustrated venue · Credits</a></dialog></main>`
  const menu = root.querySelector('dialog')!, stick = root.querySelector<HTMLElement>('.stick')!
  const [audio, pause, turnButton, resume, exit, steady] = root.querySelectorAll('button')
  const tip = root.querySelector('output')!, stats = root.querySelector('section span')!
  const banks = root.querySelectorAll('.banks i')
  const pad = new Controller(), turn = new Turn(), keys = new Set<string>()
  let sound = saves.getItem('sgSound') !== 'off', ctx: AudioContext | undefined
  let move = -1, look = -1, mx = 0, my = 0, lx = 0, ly = 0, dx = 0, dy = 0
  let last = performance.now(), lost = false, stamped = false, handle = 0
  const life = new AbortController(), options = { signal: life.signal }
  function settings() {
    audio.innerHTML = icon(sound ? 'sound' : 'mute')
    audio.setAttribute('aria-pressed', String(sound))
    steady.textContent = g.steady ? 'Steady camera · Static lights ✓' : 'Use steady camera & static lights'
  }
  function enable() {
    if (!sound || !window.AudioContext || t.paused) return
    try {
      ctx ??= new AudioContext()
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    } catch { /* Visual cues work without audio. */ }
  }
  t.tone = hz => {
    if (!ctx || !sound) return
    const at = ctx.currentTime, voice = ctx.createOscillator(), gain = ctx.createGain()
    voice.frequency.value = hz
    gain.gain.setValueAtTime(0.06, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.32)
    voice.connect(gain).connect(ctx.destination)
    voice.start(at)
    voice.stop(at + 0.33)
  }
  function freeze(on: boolean) {
    if (lost && !on) return
    t.paused = on
    move = look = -1
    dx = dy = 0
    stick.hidden = true
    keys.clear()
    turn.cancel()
    g.flick.cancel()
    pad.release()
    if (on) {
      void ctx?.suspend().catch(() => {})
      resume.disabled = lost
      menu.querySelector('strong')!.textContent = lost ? 'Waiting for graphics…' : `${g.count} finds · ${g.points} points`
      if (!menu.open) menu.showModal()
    } else {
      menu.close()
      pad.leaveMenu()
      last = performance.now()
      canvas.focus({ preventScroll: true })
      enable()
    }
  }
  settings()
  audio.onclick = () => {
    sound = !sound
    saves.setItem('sgSound', sound ? 'on' : 'off')
    if (sound) enable()
    else void ctx?.suspend().catch(() => {})
    settings()
    audio.blur()
  }
  steady.onclick = () => {
    g.steady = !g.steady
    saves.setItem('sgSteady', g.steady ? 'on' : 'off')
    settings()
  }
  pause.onclick = () => freeze(true)
  turnButton.onclick = () => { turn.start(); turnButton.blur() }
  resume.onclick = () => freeze(false)
  exit.onclick = () => leaveTrip()
  menu.oncancel = e => { e.preventDefault(); freeze(false) }
  // View's earlier resize listener clears the canvas; repaint the frozen scene.
  window.addEventListener('resize', () => {
    if (t.paused && !lost) arena.draw(0)
  }, options)
  window.addEventListener('pagehide', e => {
    if (e.persisted) return freeze(true)
    cancelAnimationFrame(handle)
    life.abort()
    arena.leave()
    void ctx?.close()
  }, options)
  window.addEventListener('blur', () => freeze(true), options)
  document.addEventListener('visibilitychange', () => { if (document.hidden) freeze(true) }, options)
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; freeze(true) }, options)
  canvas.addEventListener('webglcontextrestored', () => { lost = false; freeze(true); arena.draw(0) }, options)
  canvas.tabIndex = -1
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.code === 'Escape') {
      e.preventDefault()
      if (!e.repeat) freeze(!t.paused)
      return
    }
    if (t.paused || (e.target instanceof HTMLButtonElement && e.code === 'Space')) return
    enable()
    if (e.code === 'KeyT' && !e.repeat) turn.start()
    if (e.code === 'KeyR') { turn.cancel(); v.centreCamera() }
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    keys.add(e.code)
  }, options)
  window.addEventListener('keyup', e => keys.delete(e.code), options)
  canvas.onpointerdown = e => {
    if (t.paused) return
    enable()
    canvas.setPointerCapture(e.pointerId)
    if (e.clientX < innerWidth * 0.55 && move < 0) {
      move = e.pointerId
      mx = e.clientX; my = e.clientY
      stick.style.left = clamp(mx, 49, innerWidth * 0.19) + 'px'
      stick.style.top = clamp(my, 150, innerHeight - 153) + 'px'
      stick.hidden = false
      stick.querySelector('i')!.style.transform = ''
    } else if (look < 0) {
      look = e.pointerId
      lx = e.clientX; ly = e.clientY
    }
  }
  canvas.onpointermove = e => {
    if (e.pointerId === move) {
      dx = (e.clientX - mx) / 42; dy = (my - e.clientY) / 42
      // A few pixels of thumb drift would otherwise miss a 22 cm ball across the pitch.
      if (Math.abs(dx) < 0.11 * Math.abs(dy)) dx = 0
      if (Math.abs(dy) < 0.11 * Math.abs(dx)) dy = 0
      const scale = 29 / Math.max(1, Math.hypot(dx, dy))
      stick.querySelector('i')!.style.transform = `translate(${dx * scale}px,${-dy * scale}px)`
    } else if (e.pointerId === look) {
      g.yaw += (e.clientX - lx) * 0.006
      v.tilt = clamp(v.tilt + (e.clientY - ly) * 0.004, -0.33, 0.71)
      lx = e.clientX; ly = e.clientY
    }
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = (e: PointerEvent) => {
    if (e.pointerId === move) { move = -1; dx = dy = 0; stick.hidden = true }
    if (e.pointerId === look) look = -1
  }
  canvas.onwheel = e => { if (!t.paused) v.zoom = clamp(v.zoom + e.deltaY / 1000, 0.7, 1.9) }
  const key = (...codes: string[]) => Number(codes.some(c => keys.has(c)))
  function frame(now: number) {
    const dt = clamp((now - last) / 1000, 0, 0.1)
    last = now
    try { pad.read(navigator.getGamepads()) } catch { pad.read([]) }
    if (routeQuota(pad, dt)) {
      handle = requestAnimationFrame(frame)
      return
    }
    if (pad.edge(9) || pad.dropped) freeze(pad.dropped || !t.paused)
    if (t.paused) {
      if (pad.edge(1)) freeze(false)
      else if (pad.connected) pad.menu(menu, dt)
    } else {
      if (pad.edge(1)) turn.start()
      if (pad.edge(11)) v.centreCamera()
      g.yaw += (key('KeyE') - key('KeyQ') + pad.yaw) * dt * 2 + turn.advance(dt, g.steady)
      v.zoom = clamp(v.zoom + (pad.zoom + key('Minus') - key('Equal')) * dt, 0.7, 1.9)
      v.tilt = clamp(v.tilt + pad.pitch * dt, -0.33, 0.71)
      g.flick.held = keys.has('KeyB') || pad.wind
      t.step(dt, dx + pad.side + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'),
        dy + pad.forward + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown'),
        Math.hypot(dx, dy) > 1.8 || pad.boost || !!key('ShiftLeft', 'ShiftRight', 'Space'))
      arena.draw(dt)
      if (t.complete && !stamped) { stampTrip('kallang-wave'); stamped = true }
      const lap = Math.min(100, Math.floor(Math.abs(t.lap) / tau * 100))
      const score = t.hits && !t.lit ? `${t.remaining.toFixed(1)} s` : t.caught ? 'Ball ✓' : `${Math.round(g.d * 100)} cm`
      const detail = `${score}  ·  Lap ${lap}%`
      if (stats.textContent !== detail) stats.textContent = detail
      const hint = touch && !g.moving ? 'Drag up on the left to boost' : t.hint
      if (tip.textContent !== hint) tip.textContent = hint
      banks.forEach((el, i) => el.classList.toggle('on', i < t.hits))
    }
    handle = requestAnimationFrame(frame)
  }
  frame(last)
}
