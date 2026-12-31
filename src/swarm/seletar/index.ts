import { WebGLRenderer } from 'three'
import { Controller, Turn } from '../../controller'
import { leaveTrip, stampTrip, restartTrip, changeSize } from '../../day-trips'
import { routeQuota } from '../trip-quota'
import { clamp } from '../../geo'
import { icon } from '../../hud'
import { LiteRenderer } from '../../lite'
import { saves } from '../../saves'
import { Boardwalk } from './scene'
import { flightPosition } from './airshow'
import { flights, Trail } from './trail'
import './style.css'

export async function launchSeletar() {
  const url = new URL(location.href),
    params = url.searchParams
  document.title = 'Seletar flypast · Durian Roll'
  document.getElementById('loadtext')!.textContent = 'Opening The Oval…'
  await document.fonts.ready
  const g = new Trail(params.get('return') === 'giant')
  const steady = saves.getItem('sgSteady')
  g.steady = steady === null ? matchMedia('(prefers-reduced-motion: reduce)').matches : steady === 'on'
  let renderer: LiteRenderer | WebGLRenderer
  try {
    renderer = params.has('lite')
      ? new LiteRenderer()
      : new WebGLRenderer({ antialias: true, failIfMajorPerformanceCaveat: !params.has('webgl') })
  } catch {
    renderer = new LiteRenderer()
  }
  const view = new Boardwalk(g, renderer),
    canvas = renderer.domElement
  canvas.id = 'view'
  canvas.tabIndex = -1
  document.body.prepend(canvas)
  const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
  const root = document.getElementById('root')!
  root.innerHTML = `<main id="seletar">
    <button class="pass" aria-label="Flight log"><strong>Seletar flypast</strong><span></span><div>${flights.map((f) => `<b>${f.gate}</b>`).join('')}</div></button>
    <div class="tools"><button class="sound" aria-label="Sound"></button><button class="pause" aria-label="Pause" aria-keyshortcuts="Escape">${icon('pause')}</button></div>
    <button class="guide" aria-label="Face the runway"><strong></strong><span></span></button>
    <div class="thumb" hidden><i></i></div>
    <dialog aria-label="Seletar flypast"><h2>The Oval · Seletar</h2>
      <p class="summary"></p><div class="row"><button class="go">Resume</button><button class="exit">Back to my roll</button></div>
      <ol>${flights.map((f) => `<li>${f.gate} · ${f.name}</li>`).join('')}</ol>
      <p>Face the runway on the matching pad as each plane passes. Keep the aircraft in view to pin a model to your durian. Spot all three for a stamp. Three in a row earns 500 extra points. Missed one? It returns every 33 seconds.</p>
      <p>${touch ? 'Drag on the left to roll, farther to boost. Drag on the right to look. Tap the flight prompt to face the runway.' : 'WASD or arrows to roll · Shift or Space to boost · Drag or Q/E to look · R to face runway · T to turn · Wheel to zoom · Esc to pause'}</p>
      <div class="row"><button class="restart">Restart</button><button class="size">${g.giant ? 'Small return' : 'Giant return'}</button></div>
      <button class="steady"></button><a href="/swarm/seletar/SOURCES.txt" target="_blank" rel="noopener">Simulated flights · Map © OpenStreetMap contributors</a>
    </dialog></main>`
  const button = (name: string) => root.querySelector<HTMLButtonElement>('.' + name)!
  const menu = root.querySelector('dialog')!,
    thumb = root.querySelector<HTMLElement>('.thumb')!
  const pad = new Controller(),
    keys = new Set<string>(),
    turn = new Turn()
  pad.connect()
  let sound = saves.getItem('sgSound') !== 'off',
    ctx: AudioContext | undefined
  let last = performance.now(),
    lost = false,
    stamped = false,
    raf = 0
  let side = 0,
    forward = 0,
    boost = false,
    stick = -1,
    look = -1,
    sx = 0,
    sy = 0,
    lx = 0,
    ly = 0
  function enable() {
    if (!sound || !window.AudioContext || menu.open) return
    try {
      ctx ??= new AudioContext()
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    } catch {
      /* Some embeds disallow audio. */
    }
  }
  const buzz: { pan: StereoPannerNode; end: number; aircraft: number }[] = []
  function tone(hz: number, to: number, duration: number, delay = 0, engine = false) {
    if (!ctx || !sound) return
    const osc = ctx.createOscillator(),
      amp = ctx.createGain(),
      start = ctx.currentTime + delay
    osc.type = engine ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(hz, start)
    osc.frequency.exponentialRampToValueAtTime(to, start + duration)
    amp.gain.setValueAtTime(0, start)
    amp.gain.linearRampToValueAtTime(engine ? 0.09 : 0.045, start + (engine ? 1.1 : 0.012))
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(amp)
    if (engine && ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner()
      amp.connect(pan).connect(ctx.destination)
      buzz.push({ pan, end: start + duration, aircraft: g.pass % 3 })
      osc.onended = () => {
        amp.disconnect()
        pan.disconnect()
      }
    } else amp.connect(ctx.destination)
    osc.start(start)
    osc.stop(start + duration)
  }
  g.cue = (cue) => {
    const notes = {
      pick: [710],
      hit: [88],
      miss: [330, 247],
      ding: [523, 784],
      finish: [523, 659, 784, 1047, 1568],
    }
    notes[cue].forEach((hz, i) => tone(hz, hz * 0.98, 0.18, i * 0.09))
  }
  function settings() {
    button('sound').innerHTML = icon(sound ? 'sound' : 'mute')
    button('sound').setAttribute('aria-pressed', String(sound))
    button('steady').textContent = g.steady ? 'Steady camera: on' : 'Steady camera: off'
  }
  settings()
  button('sound').onclick = () => {
    sound = !sound
    saves.setItem('sgSound', sound ? 'on' : 'off')
    if (sound) enable()
    else {
      void ctx?.close()
      buzz.length = 0
      ctx = undefined
    }
    settings()
  }
  button('steady').onclick = () => {
    g.steady = !g.steady
    saves.setItem('sgSteady', g.steady ? 'on' : 'off')
    settings()
  }
  function reset() {
    keys.clear()
    pad.release()
    turn.cancel()
    side = forward = 0
    stick = look = -1
    boost = false
    thumb.hidden = true
    g.flick.cancel()
  }
  function pause() {
    reset()
    void ctx?.suspend().catch(() => {})
    button('go').disabled = lost
    menu.querySelector('.summary')!.textContent = lost
      ? 'Paused until graphics return.'
      : `${g.count} pickups · ${g.points} points · ${g.d.toFixed(2)} m`
    menu.querySelectorAll('li').forEach((li, i) => li.classList.toggle('spotted', g.spots.has(i)))
    if (!menu.open) menu.showModal()
    menu.scrollTop = 0
  }
  function resume() {
    if (lost) return
    menu.close()
    pad.leaveMenu()
    reset()
    last = performance.now()
    canvas.focus({ preventScroll: true })
    enable()
  }
  function recenter() {
    turn.cancel()
    g.yaw = view.tilt = 0
    view.zoom = 1
    canvas.focus({ preventScroll: true })
  }
  menu.oncancel = (e) => {
    e.preventDefault()
    resume()
  }
  button('guide').onclick = recenter
  button('pass').onclick = button('pause').onclick = pause
  button('go').onclick = resume
  button('exit').onclick = () => leaveTrip()
  button('restart').onclick = restartTrip
  button('size').onclick = () => changeSize(g.giant)
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
    if (e.code === 'Escape') {
      e.preventDefault()
      return menu.open ? resume() : pause()
    }
    if (menu.open || (e.code === 'Space' && e.target instanceof HTMLButtonElement)) return
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    enable()
    if (e.code === 'KeyR') recenter()
    if (e.code === 'KeyT') turn.start()
    keys.add(e.code)
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  canvas.onpointerdown = (e) => {
    if (menu.open || lost) return
    enable()
    canvas.setPointerCapture(e.pointerId)
    if (e.pointerType !== 'mouse' && e.clientX < innerWidth / 2) {
      stick = e.pointerId
      sx = e.clientX
      sy = e.clientY
      thumb.hidden = false
      thumb.style.left = sx + 'px'
      thumb.style.top = sy + 'px'
      thumb.firstElementChild!.removeAttribute('style')
    } else {
      look = e.pointerId
      lx = e.clientX
      ly = e.clientY
    }
  }
  canvas.onpointermove = (e) => {
    if (stick === e.pointerId) {
      const dx = e.clientX - sx,
        dy = sy - e.clientY,
        length = Math.max(42, Math.hypot(dx, dy))
      side = Math.abs(dx) > 8 ? dx / length : 0
      forward = Math.abs(dy) > 8 ? dy / length : 0
      boost = length > 68
      thumb.querySelector('i')!.style.transform = `translate(${side * 34}px,${-forward * 34}px)`
    } else if (look === e.pointerId) {
      g.yaw += (e.clientX - lx) * 0.006
      view.tilt = clamp(view.tilt + (e.clientY - ly) * 0.004, -0.26, 0.65)
      lx = e.clientX
      ly = e.clientY
    }
  }
  canvas.onpointercancel =
    canvas.onpointerup =
    canvas.onlostpointercapture =
      (e: PointerEvent) => {
        if (e.pointerId === stick) {
          stick = -1
          side = forward = 0
          boost = false
          thumb.hidden = true
        }
        if (e.pointerId === look) look = -1
      }
  canvas.onwheel = (e) => {
    if (!menu.open) view.zoom = clamp(view.zoom + e.deltaY * 0.001, 0.7, 1.6)
  }
  const guide = button('guide'),
    title = guide.querySelector('strong')!,
    tip = guide.querySelector('span')!
  const tally = button('pass').querySelector('span')!,
    marks = button('pass').querySelectorAll('b')
  function hud() {
    const f = flights[g.pass % 3],
      dx = f.x - g.x,
      seconds = Math.ceil(g.pass * 11 + 5.5 - g.streetTime)
    if (!stamped && g.spots.size === 3) {
      stamped = true
      stampTrip('seletar')
    }
    const show = stamped && g.streetTime - g.finished < 7
    const help =
      !g.facing || !g.inFrame
        ? touch
          ? 'Tap here to face runway'
          : 'R · Face the runway'
        : g.atGate
          ? 'Hold this spot'
          : Math.abs(dx) > (g.giant ? 1.6 : 2.2)
            ? `${dx > 0 ? '→' : '←'} ${Math.round(Math.abs(dx))} m · ${touch ? 'Drag farther to boost' : 'Shift to boost'}`
            : touch
              ? 'Drag up on left to roll'
              : '↑ Roll to the fence'
    const heading = show
      ? 'Seletar stamped · flypast!'
      : g.perfect
        ? 'All spotted · explore The Oval'
        : `${f.gate} · ${f.name} · ${seconds > 0 ? seconds + 's' : 'Now!'}`
    const hint =
      g.streetTime < g.until
        ? g.notice
        : show
          ? 'Look across the runway'
          : g.perfect
            ? 'Pause for a return trip'
            : help
    const stats = `${g.d.toFixed(2)} m · ${g.spots.size}/3 spotted`
    const progress = String(g.sighting)
    if (guide.style.getPropertyValue('--sighting') !== progress)
      guide.style.setProperty('--sighting', progress)
    if (title.textContent !== heading) title.textContent = heading
    if (tip.textContent !== hint) tip.textContent = hint
    if (tally.textContent !== stats) tally.textContent = stats
    marks.forEach((el, i) => el.classList.toggle('spotted', g.spots.has(i)))
  }
  const key = (...codes: string[]) => +codes.some((k) => keys.has(k))
  function frame(now: number) {
    const dt = clamp((now - last) / 1000, 0, 0.15)
    last = now
    pad.poll()
    if (routeQuota(pad, dt)) {
      raf = requestAnimationFrame(frame)
      return
    }
    if (pad.dropped) pause()
    if (pad.edge(9)) menu.open ? resume() : pause()
    if (menu.open) {
      if (pad.active) pad.menu(menu, dt)
    } else {
      if (pad.edge(3)) turn.start()
      if (pad.edge(11)) recenter()
      g.yaw += turn.advance(dt, g.steady) + dt * 2 * (pad.yaw + key('KeyE') - key('KeyQ'))
      view.tilt = clamp(view.tilt + dt * pad.pitch, -0.26, 0.65)
      view.zoom = clamp(view.zoom + dt * (pad.zoom + key('Minus') - key('Equal')), 0.7, 1.6)
      const a = side + pad.side + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft')
      const b = forward + pad.forward + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown')
      const n = Math.ceil(dt * 90),
        before = g.streetTime
      g.flick.held = !!key('KeyB') || pad.wind
      for (let i = 0; i < n; i++)
        view.step(dt / n, a, b, boost || pad.boost || !!key('ShiftLeft', 'ShiftRight', 'Space'))
      if (before % 11 < 4.2 && g.streetTime % 11 >= 4.2) {
        const hz = [95, 138, 213][g.pass % 3]
        tone(hz * 1.5, hz * 0.6, 3.8, 0, true)
        tone(hz * 3, hz * 1.2, 3.45, 0.08, true)
      }
      if (ctx)
        for (let i = buzz.length - 1; i >= 0; i--) {
          const { pan, end, aircraft } = buzz[i]
          if (ctx.currentTime >= end) {
            buzz.splice(i, 1)
            continue
          }
          const p = flightPosition(aircraft, g.streetTime)
          const x = p.x - g.x,
            z = p.z - g.z
          const side = (x * Math.cos(g.yaw) + z * Math.sin(g.yaw)) / Math.max(1, Math.hypot(x, z))
          pan.pan.setTargetAtTime(clamp(1.35 * side, -1, 1), ctx.currentTime, 0.05)
        }
      view.draw(dt)
      hud()
    }
    raf = requestAnimationFrame(frame)
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = true
    pause()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    pause()
    view.resize()
    view.draw(0)
    button('go').focus()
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
    void ctx?.close()
    view.dispose()
  })
  frame(performance.now())
}
