import { WebGLRenderer } from 'three'
import { Controller, Turn } from '../../controller'
import { leaveTrip, stampTrip } from '../../day-trips'
import { routeQuota } from '../trip-quota'
import { clamp } from '../../geo'
import { icon } from '../../hud'
import { LiteRenderer } from '../../lite'
import { saves } from '../../saves'
import { View } from '../../view'
import { Gardens } from './scene'
import { side, SkyVille, stops } from './trip'
import './skyville.css'

const names = { 1: 'Dawson Road', 36: 'Sky Garden', 47: 'Roof Park' }
const notes = { lift: [330, 494], bell: [880, 660], bloom: [523, 784, 988], finish: [523, 659, 784, 988, 1047], pick: [698], bump: [101] }

function guide(t: SkyVille) {
  const { game: g, level, ride } = t
  const s = side(level), u = g.z * s
  const toward = (x: number, z: number, text: string) => {
    const angle = Math.atan2(x - g.x, g.z - z) - g.yaw
    return '↑↗→↘↓↙←↖'[Math.round(angle * 4 / Math.PI) & 7] + '  ' + text
  }
  if (ride) return `Lift to ${ride.to} · ${names[ride.to]}`
  if (!t.armed) return toward(g.x, 9 * s, 'Roll out of the lift')
  if (u < 3.5) return toward(g.x, 0, 'Roll to the yellow circle')
  if (t.complete && t.bonus) return 'Both blooms + kite!  +1500'
  if (t.complete && level === 1 && !g.book.has('Diamond kite')) return 'Both blooms home!  +1000'
  if (t.complete && level === 47 && !g.book.has('Diamond kite')) {
    const lane = g.x < 0 ? -16 : 16
    if (Math.abs(g.x - lane) > 1 && u < 14) return toward(lane, 12, 'Follow the path to the kites')
    return toward(lane, 19, 'Collect a diamond kite')
  }
  if (level === 1 && t.found === 2) return toward(g.x, 13, 'Cross the peach path')
  const bloom = t.blooms.find(b => b.level === level && !g.taken.has(b.id))
  const dest = !g.book.has('Ixora') ? 36 : !g.book.has('Frangipani') || (t.complete && !g.book.has('Diamond kite')) ? 47 : 1
  const x = bloom?.x ?? stops[level].find(a => a.to === dest)!.x
  const label = bloom ? `Pick up ${bloom.name}` : `Lift to ${dest} · ${names[dest]}`
  if (u > 14.5 && Math.abs(g.x - x) > 2) return toward(x, 19 * s, 'Follow the outer path')
  if (level !== 1 && g.d > 1.6 && u > 16 && Math.abs(g.x) < 4.5)
    return toward(16, 19 * s, 'Too big! Go around the trellis')
  if (Math.abs(g.x - x) > 1 && Math.abs(u - 12) > 1.5) return toward(g.x, s * 12, 'Join the cross path')
  return toward(x, bloom || Math.abs(g.x - x) > 1 ? 12 * s : 0, label)
}

export async function launch() {
  document.title = 'SkyVille at Dawson · Durian Roll'
  document.getElementById('loadtext')!.textContent = 'Opening Dawson Road…'
  const response = await fetch('/swarm/skyville/dawson.json')
  if (!response.ok) throw Error('Dawson survey unavailable')
  const survey = await response.json()
  await document.fonts.ready
  const t = new SkyVille(), g = t.game
  const params = new URLSearchParams(location.search)
  let renderer: WebGLRenderer | LiteRenderer
  try {
    renderer = params.has('lite') ? new LiteRenderer() : new WebGLRenderer({
      antialias: true, failIfMajorPerformanceCaveat: !params.has('webgl'),
    })
  } catch { renderer = new LiteRenderer() }
  const v = new View(g, renderer)
  const scene = new Gardens(t, v, survey), canvas = v.renderer.domElement
  canvas.tabIndex = -1
  const root = document.getElementById('root')!
  root.innerHTML = `<main id="skyville">
    <div class="ticket"><b></b><span></span></div>
    <div class="actions"><button aria-label="Toggle sound"></button><button aria-label="Pause (Esc)">${icon('pause')}</button></div>
    <output></output><div class="stick" hidden><i></i></div>
    <button class="turn" aria-label="Turn around (T)">${icon('replay')}</button>
    <a class="osm" href="/swarm/skyville/SOURCES.txt" target="_blank" rel="noopener">© OpenStreetMap contributors</a>
    <dialog aria-label="SkyVille at Dawson"><h2>SkyVille at Dawson</h2><strong></strong>
      <button class="resume">Resume</button><button>Back to my roll</button>
      <p>Ride either lift. Find both flowers on 36 and 47 to earn a tiny SkyVille block. Cross the peach path on 1 for your stamp.</p>
      <p>For 500 extra points, grow to 2.28 m and bring a diamond kite from the roof’s outer path. Too big for the trellis? Go round the side.</p>
      <button class="steady"></button>
      <small>Roll with WASD, arrows or a left drag. Shift, Space or drag farther to boost. Q/E or drag right to look. T turns, R resets, B flicks, +/− zooms. Esc pauses.</small>
      <a href="/swarm/skyville/SOURCES.txt" target="_blank" rel="noopener">Illustrative layout · Map credits</a>
    </dialog></main>`
  const menu = root.querySelector('dialog')!, stick = root.querySelector<HTMLElement>('.stick')!
  const [audio, pauseButton, reverse, resume, exit, steady] = root.querySelectorAll('button')
  const place = root.querySelector('b')!, score = root.querySelector('.ticket span')!, tip = root.querySelector('output')!
  const pad = new Controller(), turn = new Turn(), keys = new Set<string>()
  pad.connect()
  let last = performance.now(), move = -1, look = -1, ox = 0, oy = 0, lx = 0, ly = 0, dx = 0, dy = 0
  let lost = false, stamped = false, sound = saves.getItem('sgSound') !== 'off', ctx: AudioContext | undefined
  const preference = saves.getItem('sgSteady')
  g.steady = preference === null ? matchMedia('(prefers-reduced-motion: reduce)').matches : preference === 'on'
  function settings() {
    audio.innerHTML = icon(sound ? 'sound' : 'mute')
    audio.setAttribute('aria-pressed', String(sound))
    steady.textContent = g.steady ? 'Enable boost camera' : 'Use steady camera'
  }
  function enable() {
    if (!sound || t.paused || !window.AudioContext) return
    try {
      ctx ??= new AudioContext()
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    } catch { /* Silent play when the browser denies audio. */ }
  }
  t.cue = cue => {
    const ac = ctx
    if (!sound || !ac) return
    notes[cue].forEach((hz, i) => {
      const at = ac.currentTime + i * 0.11, voice = ac.createOscillator(), gain = ac.createGain()
      voice.frequency.value = hz
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(cue === 'pick' ? 0.023 : 0.075, at + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.24)
      voice.connect(gain).connect(ac.destination)
      voice.start(at)
      voice.stop(at + 0.25)
    })
  }
  function pause(on: boolean) {
    if (lost && !on) return
    t.paused = on
    move = look = -1
    dx = dy = 0
    stick.hidden = true
    keys.clear()
    g.flick.cancel()
    turn.cancel()
    pad.release()
    if (on) {
      void ctx?.suspend().catch(() => {})
      resume.disabled = lost
      menu.querySelector('strong')!.textContent = lost ? 'Waiting for graphics to recover…' : `${t.found}/2 blooms · ${g.count} finds · ${g.points} pts`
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
  pauseButton.onclick = () => pause(true)
  reverse.onclick = () => { turn.start(); reverse.blur() }
  resume.onclick = () => pause(false)
  exit.onclick = () => leaveTrip()
  menu.oncancel = e => { e.preventDefault(); pause(false) }
  window.addEventListener('pagehide', e => {
    if (e.persisted) return pause(true)
    scene.leave()
    void ctx?.close()
  })
  window.addEventListener('blur', () => pause(true))
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true) })
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; pause(true) })
  canvas.addEventListener('webglcontextrestored', () => { lost = false; pause(true) })
  // Virtual keyboards can send the key without a physical scan code.
  function keyCode(e: KeyboardEvent) {
    if (e.code) return e.code
    if (/^[a-z]$/i.test(e.key)) return 'Key' + e.key.toUpperCase()
    if (e.key === ' ') return 'Space'
    return e.key === 'Shift' ? 'ShiftLeft' : e.key
  }
  window.addEventListener('keydown', e => {
    if (e.altKey || e.metaKey || e.ctrlKey) return
    const code = keyCode(e)
    if (code === 'Escape') {
      e.preventDefault()
      if (!e.repeat) pause(!t.paused)
      return
    }
    if (t.paused || e.target instanceof HTMLButtonElement) return
    enable()
    if (code === 'KeyR') { turn.cancel(); v.centreCamera() }
    if (code === 'KeyT' && !e.repeat) turn.start()
    if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault()
    keys.add(code)
  })
  window.addEventListener('keyup', e => keys.delete(keyCode(e)))
  canvas.onpointerdown = e => {
    if (t.paused) return
    enable()
    canvas.setPointerCapture(e.pointerId)
    if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.55 && move < 0) {
      move = e.pointerId
      ox = e.clientX; oy = e.clientY
      stick.style.left = `${ox}px`; stick.style.top = `${oy}px`
      stick.hidden = false
      stick.querySelector('i')!.style.transform = ''
    } else if (look < 0) {
      look = e.pointerId
      lx = e.clientX; ly = e.clientY
    }
  }
  canvas.onpointermove = e => {
    if (e.pointerId === move) {
      dx = (e.clientX - ox) / 44; dy = (oy - e.clientY) / 44
      const scale = 30 / Math.max(1, Math.hypot(dx, dy))
      stick.querySelector('i')!.style.transform = `translate(${dx * scale}px,${-dy * scale}px)`
    } else if (e.pointerId === look) {
      g.yaw += (e.clientX - lx) * 0.006
      v.tilt = clamp(v.tilt + (e.clientY - ly) * 0.004, -0.34, 0.8)
      lx = e.clientX; ly = e.clientY
    }
  }
  canvas.onlostpointercapture = e => {
    if (e.pointerId === move) { move = -1; dx = dy = 0; stick.hidden = true }
    if (e.pointerId === look) look = -1
  }
  canvas.onwheel = e => { if (!t.paused) v.zoom = clamp(v.zoom + e.deltaY / 1000, 0.7, 1.9) }
  const key = (...codes: string[]) => Number(codes.some(k => keys.has(k)))
  let misses = 0
  function frame(now: number) {
    const dt = clamp((now - last) / 1000, 0, 0.1)
    last = now
    try { pad.read(navigator.getGamepads()) } catch { pad.read([]) }
    if (routeQuota(pad, dt)) {
      requestAnimationFrame(frame)
      return
    }
    if (pad.edge(9) || pad.dropped) pause(pad.dropped || !t.paused)
    if (t.paused) {
      if (pad.edge(1)) pause(false)
      else if (pad.connected) pad.menu(menu, dt)
    } else {
      misses = dt > 1 / 24 ? misses + 1 : 0
      if (misses >= 12 && renderer.getPixelRatio() > 0.65) {
        renderer.setPixelRatio(Math.max(0.65, renderer.getPixelRatio() * 0.7))
        misses = 0
      }
      if (pad.edge(1)) turn.start()
      if (pad.edge(11)) v.centreCamera()
      g.yaw += (key('KeyE') - key('KeyQ') + pad.yaw) * dt * 2 + turn.advance(dt, g.steady)
      v.zoom = clamp(v.zoom + (pad.zoom + key('Minus') - key('Equal')) * dt, 0.7, 1.9)
      v.tilt = clamp(v.tilt + pad.pitch * dt, -0.34, 0.8)
      g.flick.held = keys.has('KeyB') || pad.wind
      t.step(dt, dx + pad.side + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'),
        dy + pad.forward + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown'),
        Math.hypot(dx, dy) > 2 || pad.boost || !!key('ShiftLeft', 'ShiftRight', 'Space'))
      scene.draw(dt)
      if (t.complete && !stamped) { stampTrip('skyville'); stamped = true }
      const caption = t.ride ? 'SkyVille · L' + Math.round(1 + t.floor / 3) : `L${t.level} · ${names[t.level]}`
      const stats = `${t.found}/2 blooms · ${Math.round(g.d * 100)} cm · ${g.count} finds`
      const hint = guide(t)
      if (place.textContent !== caption) place.textContent = caption
      if (score.textContent !== stats) score.textContent = stats
      if (tip.textContent !== hint) tip.textContent = hint
    }
    requestAnimationFrame(frame)
  }
  frame(last)
}
