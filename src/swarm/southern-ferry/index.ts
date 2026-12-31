import { WebGLRenderer } from 'three'
import { Controller } from '../../controller'
import { leaveTrip, stampTrip, restartTrip } from '../../day-trips'
import { routeQuota } from '../trip-quota'
import { clamp } from '../../geo'
import { icon } from '../../hud'
import { LiteRenderer } from '../../lite'
import { saves } from '../../saves'
import { releaseBuffers } from '../phone-mile'
import { Ferry, period } from './trip'
import { Crossing } from './view'
import './southern-ferry.css'
import '../trip-insets/trips.css'

export async function launchFerry() {
  document.title = 'Last ferry to Lazarus · Durian Roll'
  document.getElementById('loadtext')!.textContent = 'Lowering the gangway…'
  const response = await fetch('/swarm/southern-ferry/shore.json')
  if (!response.ok) throw Error('Island survey unavailable')
  const r = new Ferry(await response.json()),
    g = r.g
  const params = new URL(location.href).searchParams
  const touch = navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches
  const steady = saves.getItem('sgSteady')
  g.steady =
    steady == null ? !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches : steady === 'on'
  let renderer: WebGLRenderer | LiteRenderer
  try {
    renderer = params.has('lite')
      ? new LiteRenderer()
      : new WebGLRenderer({ antialias: true, failIfMajorPerformanceCaveat: !params.has('webgl') })
  } catch {
    renderer = new LiteRenderer()
  }
  const view = new Crossing(r, renderer),
    canvas = renderer.domElement
  canvas.id = 'view'
  canvas.tabIndex = -1
  canvas.setAttribute('aria-label', 'Ferry to St John’s Island and Lazarus Bay')
  document.body.prepend(canvas)
  const root = document.getElementById('root')!
  root.innerHTML = `<main id="ferry" class="${touch ? 'phone' : ''}">
    <button id="sf-card" aria-haspopup="dialog"><b id="sf-place"></b><span id="sf-pack"></span></button>
    <div class="sf-actions"><button id="sf-sound" aria-label="Toggle sound"></button><button id="sf-pause" aria-label="Pause (Esc)">${icon('pause')}</button></div>
    <div id="sf-tip" role="status"></div>
    <div class="sf-route"><button id="sf-beach" hidden></button><button id="sf-guide" aria-keyshortcuts="R"></button></div>
    <div id="sf-stick"><i></i></div><button id="sf-boost">Boost</button>
    <small>© OpenStreetMap contributors</small>
    <dialog aria-label="Last ferry to Lazarus">
      <h2>Last ferry to Lazarus</h2>
      <div class="sf-row"><button id="sf-resume">Resume</button><button id="sf-exit">Back to my roll</button></div>
      <strong id="sf-state"></strong>
      <p>Roll the basket aboard at Marina South Pier. Pick up ice cream on St John’s, cross the causeway and find the ice pop at the far end of Lazarus Bay.</p>
      <p>Take the curved beach back to the checked mat, or cut across the sandbar at low tide. The ferry runs both ways.</p>
      <p>${touch ? 'Push up on the stick for the guide. Drag the view to steer freely.' : 'WASD or arrows to roll · Shift to boost · Q/E or drag to look · R for guide · F for sandbar'} Boost speeds up the crossing and the wait at the pier.</p>
      <div class="sf-row"><button id="sf-steady"></button><button id="sf-reset">Start over</button></div>
      <a href="/swarm/southern-ferry/SOURCES.txt" target="_blank" rel="noopener">Map credits · Shortened crossing and fictional tides</a>
    </dialog></main>`
  const el = (id: string) => document.getElementById('sf-' + id)!
  const dialog = root.querySelector('dialog')!,
    resumeButton = el('resume') as HTMLButtonElement
  const pad = new Controller(),
    keys = new Set<string>()
  pad.connect()
  let sound = saves.getItem('sgSound') !== 'off',
    audio: AudioContext | undefined
  function listen() {
    if (!sound || !window.AudioContext || r.paused) return
    try {
      audio ??= new AudioContext()
      if (audio.state === 'suspended') void audio.resume().catch(() => {})
    } catch {
      /* The guide works without audio. */
    }
  }
  r.cue = (cue) => {
    if (!sound || !audio) return
    const ctx = audio
    const notes = { horn: [165, 220], pop: [840], stamp: [523, 659, 784], splash: [310, 175, 110] }
    notes[cue].forEach((hz, i) => {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain()
      const t = ctx.currentTime + i * 0.07,
        end = t + (cue === 'horn' ? 0.52 : 0.13)
      osc.type = cue === 'horn' ? 'triangle' : 'sine'
      osc.frequency.value = hz
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.055, t + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, end)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(end)
    })
  }
  function settings() {
    el('sound').innerHTML = icon(sound ? 'sound' : 'mute')
    el('sound').setAttribute('aria-pressed', String(sound))
    el('steady').textContent = g.steady ? 'Steady camera' : 'Full motion'
  }
  settings()
  el('sound').onclick = () => {
    sound = !sound
    saves.setItem('sgSound', sound ? 'on' : 'off')
    if (sound) listen()
    else void audio?.suspend()
    settings()
  }
  el('steady').onclick = () => {
    g.steady = !g.steady
    saves.setItem('sgSteady', g.steady ? 'on' : 'off')
    settings()
  }
  let lost = false,
    last = performance.now(),
    started = false,
    raf = 0
  let side = 0,
    forward = 0,
    stickId = -1,
    boostId = -1,
    look = -1,
    lx = 0,
    ly = 0
  const stick = el('stick'),
    thumb = stick.firstElementChild as HTMLElement
  function centre() {
    side = forward = 0
    stickId = -1
    thumb.style.transform = ''
  }
  function pause() {
    centre()
    look = -1
    boostId = -1
    keys.clear()
    pad.release()
    r.paused = true
    void audio?.suspend()
    resumeButton.disabled = lost
    el('state').textContent = lost
      ? 'Paused until graphics recover.'
      : `${r.pieces}/3 packed · ${g.count} finds · ${g.points} points · ${g.d.toFixed(2)} m`
    if (!dialog.open) dialog.showModal()
  }
  function resume() {
    if (lost) return
    dialog.close()
    pad.leaveMenu()
    r.paused = false
    canvas.focus({ preventScroll: true })
    last = performance.now()
    listen()
  }
  el('pause').onclick = el('card').onclick = pause
  resumeButton.onclick = resume
  el('exit').onclick = () => leaveTrip()
  el('reset').onclick = restartTrip
  dialog.oncancel = (e) => {
    e.preventDefault()
    resume()
  }
  const guide = () => {
    r.guide = !r.guide
    view.tilt = 0
  }
  const choose = () => {
    if (!el('beach').hidden) r.shortcut = !r.shortcut
  }
  el('guide').onclick = guide
  el('beach').onclick = choose
  addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.code === 'Escape') {
      e.preventDefault()
      r.paused ? resume() : pause()
      return
    }
    if (r.paused || (e.code === 'Space' && e.target instanceof HTMLButtonElement)) return
    listen()
    keys.add(e.code)
    if (e.code === 'KeyR') guide()
    if (e.code === 'KeyF') choose()
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  const key = (...codes: string[]) => Number(codes.some((k) => keys.has(k)))
  stick.onpointerdown = (e) => {
    if (r.paused || stickId !== -1) return
    listen()
    stick.setPointerCapture((stickId = e.pointerId))
    steer(e)
  }
  function steer(e: PointerEvent) {
    if (e.pointerId !== stickId) return
    const box = stick.getBoundingClientRect()
    const x = e.clientX - box.left - box.width / 2,
      y = e.clientY - box.top - box.height / 2
    const scale = Math.max(36, Math.hypot(x, y))
    forward = -y / scale
    side = r.guide && Math.abs(x) < Math.abs(y) * 0.55 ? 0 : x / scale
    thumb.style.transform = `translate(${side * 36}px,${-forward * 36}px)`
  }
  stick.onpointermove = steer
  stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = (e: PointerEvent) => {
    if (e.pointerId === stickId) centre()
  }
  const boost = el('boost')
  boost.onpointerdown = (e) => {
    if (r.paused || boostId !== -1) return
    boost.setPointerCapture((boostId = e.pointerId))
  }
  boost.onpointerup = boost.onpointercancel = boost.onlostpointercapture = (e: PointerEvent) => {
    if (e.pointerId === boostId) boostId = -1
  }
  canvas.onpointerdown = (e) => {
    if (r.paused || look !== -1) return
    canvas.setPointerCapture((look = e.pointerId))
    lx = e.clientX
    ly = e.clientY
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = (e: PointerEvent) => {
    if (e.pointerId === look) look = -1
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId !== look) return
    r.guide = false
    g.yaw += (lx - e.clientX) * 0.007
    view.tilt = clamp(view.tilt + (ly - e.clientY) * 0.005, -0.25, 0.76)
    lx = e.clientX
    ly = e.clientY
  }
  canvas.onwheel = (e) => {
    view.zoom = clamp(view.zoom + e.deltaY * 0.001, 0.72, 1.8)
  }
  function hud() {
    const b = r.boat,
      t = b.t,
      packed = r.pieces,
      back = r.stamped >= 0,
      aboard = r.aboard
    const wait = Math.ceil(back ? (32 - t + period) % period : period - t)
    const place = r.homeward
      ? 'Marina South Pier'
      : aboard && b.dock < 0
        ? 'Southern Islands'
        : r.atBay
          ? 'Lazarus Bay'
          : r.onIsland || (b.dock === 1 && aboard)
            ? 'St John’s Island'
            : 'Marina South Pier'
    const move = touch ? 'Push up' : 'Hold W'
    const fast = touch ? 'Boost' : 'Shift'
    const fork = r.atBay && !back && r.crossed
    function hint() {
      if (!started) return `${move} to pack the basket and board`
      if (r.returned) return 'Back in town! +500'
      if (r.homeward) return 'Roll up the pier'
      if (r.chasing) return `${move} + ${fast} to catch up`
      if (aboard && b.dock < 0)
        return `${b.outbound ? 'St John’s' : 'Marina South'} in ${Math.ceil((b.outbound ? 32 : 66) - t)}s · ${fast} to hurry`
      if (aboard && ((b.dock === 0 && !r.sailed) || (b.dock === 1 && back)))
        return `All aboard! Leaving in ${Math.ceil((b.dock ? 44 : 10) - t)}s`
      if (!r.sailed) {
        if (b.dock === 0) return `Up the ramp · Leaves in ${Math.ceil(10 - t)}s`
        if (r.available(r.cat)) return `Missed it? Find the pier cat · ${wait}s`
        return `Next ferry in ${wait}s · ${fast} to hurry`
      }
      if (back) {
        if (g.streetTime - r.stamped < 3) return 'Picnic packed! +1,000'
        if (g.z < 21 && Math.abs(g.x) < 5 && b.dock !== 1) return `City ferry in ${wait}s · ${fast} to hurry`
        return 'Back to St John’s for the city ferry'
      }
      if (r.needsBasket) return 'Pick up a spare basket on the jetty'
      if (packed < 2) return 'Find ice cream on St John’s'
      if (!r.crossed) return 'Cross the causeway'
      if (packed < 3) return 'Ice pop at the far end of the bay'
      if (r.shortcut) return 'Race across to the checked mat'
      return r.washedOut ? 'Tide’s in! Follow the beach to the mat' : 'Follow the beach back to the mat'
    }
    const tip = hint()
    el('guide').setAttribute('aria-pressed', String(r.guide))
    el('beach').hidden = !fork || !r.low
    for (const [id, text] of Object.entries({
      place,
      tip,
      pack: `${back ? '✓ Picnic stamped' : packed + '/3 packed'} · ${fork ? (r.low ? 'Low ' : 'High ') + Math.ceil((r.low ? 21 : 40) - r.tide) + 's' : g.count + ' finds'}`,
      guide: r.guide ? 'Guide on' : 'Free steer',
      beach: (r.shortcut ? 'Use beach' : 'Cut across') + (touch ? '' : ' (F)'),
    })) {
      if (el(id).textContent !== text) el(id).textContent = text
    }
  }
  function frame(now: number) {
    const dt = clamp((now - last) / 1000, 0, 0.15)
    last = now
    pad.poll()
    if (routeQuota(pad, dt)) {
      raf = requestAnimationFrame(frame)
      return
    }
    if (pad.dropped) pause()
    else if (pad.edge(9)) r.paused ? resume() : pause()
    if (r.paused) {
      if (pad.active) pad.menu(dialog, dt)
    } else {
      if (pad.edge(3)) choose()
      if (pad.edge(2)) guide()
      const x = side + pad.side + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft')
      const z = forward + pad.forward + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown')
      const turn = pad.yaw + key('KeyE') - key('KeyQ')
      if (turn) r.guide = false
      g.yaw += turn * dt * 2
      const rush = boostId !== -1 || pad.boost || !!key('ShiftLeft', 'ShiftRight', 'Space')
      started ||= !!(x || z)
      const wait =
        r.aboard ||
        (r.boat.dock !== 0 && Math.hypot(g.x - 65, g.z + 232) < 1) ||
        (r.boat.dock !== 1 && Math.hypot(g.x, g.z - 12) < 1)
      const elapsed = started ? dt * (rush && wait && !x && r.guide ? 3 : 1) : 0
      const before = r.stamped
      r.step(elapsed, x, z, rush)
      if (before < 0 && r.stamped >= 0) stampTrip('southern-ferry')
      view.draw(elapsed)
      hud()
    }
    raf = requestAnimationFrame(frame)
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = true
    pause()
    if (renderer instanceof WebGLRenderer) releaseBuffers(renderer, view.scene)
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    pause()
    view.resize()
    view.draw(0)
    resumeButton.focus()
  })
  addEventListener('resize', () => {
    if (!lost) {
      view.resize()
      view.draw(0)
    }
  })
  addEventListener('blur', pause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  addEventListener('pagehide', (e) => {
    if (e.persisted) return pause()
    cancelAnimationFrame(raf)
    void audio?.close()
    view.dispose()
  })
  frame(last)
}
