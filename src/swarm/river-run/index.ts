import { WebGLRenderer } from 'three'
import { Ambience } from '../../ambience'
import { clamp } from '../../geo'
import { icon } from '../../hud'
import { Controller } from '../../controller'
import { leaveTrip, stampTrip } from '../../day-trips'
import { saves } from '../../saves'
import { LiteRenderer } from '../../lite'
import { River, gap, quayNames } from './river'
import { Run } from './run'
import { RiverView } from './view'
import './river.css'

export async function launchRiver() {
  const url = new URL(location.href),
    params = url.searchParams
  const root = document.getElementById('root')!
  document.title = 'Singapore River Run · Durian Roll'
  document.getElementById('loadtext')!.textContent = 'Opening Robertson Quay…'
  const response = await fetch('/swarm/river-run/river.json')
  if (!response.ok) throw Error('River survey unavailable')
  const river = new River(await response.json()),
    g = new Run(river, params.get('return') === 'giant')
  const steady = saves.getItem('sgSteady')
  g.steady =
    steady === null ? !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches : steady === 'on'
  let renderer: WebGLRenderer | LiteRenderer
  try {
    // Chromium can expose WebGL via a very slow software driver. Let the
    // browser report that caveat and use the game's CPU rasterizer instead.
    renderer = params.has('lite')
      ? new LiteRenderer()
      : new WebGLRenderer({
          antialias: true,
          failIfMajorPerformanceCaveat: !params.has('webgl'),
        })
  } catch {
    renderer = new LiteRenderer()
  }
  const view = new RiverView(g, renderer),
    canvas = renderer.domElement
  canvas.id = 'view'
  canvas.tabIndex = -1
  document.body.prepend(canvas)
  const touch = !!window.matchMedia?.('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
  root.innerHTML = `<main id="river" class="${touch ? 'phone' : ''}">
    <button id="rr-route" aria-keyshortcuts="M" aria-haspopup="dialog" title="Route and cargo (M)"><b id="rr-place"></b><span id="rr-score"></span><i><em id="rr-progress"></em></i></button>
    <div class="rr-buttons"><button id="rr-audio" aria-label="Toggle sound"></button><button id="rr-pause" aria-label="Pause (Esc)">${icon('pause')}</button></div>
    <div id="rr-tip" role="status"></div>
    <div id="rr-stick"><i></i></div><button id="rr-boost">Boost</button>
    <div class="rr-helm"><button id="rr-turn" aria-label="Turn around (T)">${icon('replay')}</button><button id="rr-auto"></button></div>
    <small>© OpenStreetMap contributors · LTA · URA</small>
    <dialog aria-label="Singapore River Run"><h2>Singapore River Run</h2>
      <div class="rr-row"><button id="rr-resume">Resume</button><button id="rr-exit">Back to my roll</button></div>
      <svg id="rr-map" viewBox="-1995 -738 1705 770" role="img" aria-label="River route. Yellow is the trade route, red is you.">
        <polyline points="${river.course.points.join(' ')}" fill="none" stroke="#13899c" stroke-width="68" stroke-linecap="round"/>
        <polyline points="${river.trade.points.join(' ')}" fill="none" stroke="#ffcc33" stroke-width="14"/>
        ${river.bridges.map((b) => `<rect width="${b.length + 58}" height="19" fill="#21435c" transform="translate(${b.x} ${b.z}) rotate(${(b.yaw * 180) / Math.PI - 90}) translate(${-(b.length + 58) / 2} -10)"/>`).join('')}
        ${river.docks.map((d) => `<circle cx="${d.x}" cy="${d.z}" r="19" fill="white"/>`).join('')}
        <g fill="#173748" font-size="63"><text x="-1965" y="-342">Robertson</text><text x="-1365" y="-332">Clarke</text><text x="-1110" y="-177">Boat Quay</text><text x="-694" y="-6">Fullerton</text></g>
        <circle id="rr-pin" r="34" fill="#f34b46" stroke="white" stroke-width="11"/>
      </svg>
      <strong id="rr-total" aria-live="polite"></strong><div id="rr-goods"></div>
      <p>${g.giant ? 'Roll upstream over the bridges. Let the first boat come clear of Cavenagh before you boost. Bring all eight home for 2,000 points.' : 'Follow the gold line over Read Bridge for four deliveries. Roll down the bank or use a jetty (white dot). Tail a wake for two seconds before delivery for a bonus. Boost between the flags under Ord.'}</p>
      <p>${touch ? 'Push the stick to steer. Drag the view to look around. Hold still on the view, then release to flick.' : 'WASD or arrows to roll · Shift or Space to boost · Drag or Q/E to look · B to flick · T to turn · R for guide · Wheel to zoom'}</p>
      <div class="rr-row"><button id="rr-new">Start over</button><button id="rr-giant">${g.giant ? 'Trade trail' : 'Giant return'}</button><button id="rr-steady"></button></div>
      <a href="/swarm/river-run/SOURCES.txt" target="_blank" rel="noopener">Map credits &amp; approximations</a>
    </dialog></main>`
  const el = (key: string) => document.getElementById('rr-' + key)!
  const dialog = root.querySelector('dialog')!,
    score = el('score'),
    tip = el('tip'),
    place = el('place'),
    progress = el('progress'),
    helm = el('auto')
  const keys = new Set<string>(),
    pad = new Controller()
  pad.connect()
  let ctx: AudioContext | undefined,
    ambient: Ambience | undefined,
    sound = saves.getItem('sgSound') !== 'off'
  function audio() {
    if (!sound || !window.AudioContext) return
    try {
      if (!ctx) {
        ctx = new AudioContext()
        ambient = new Ambience(ctx)
      }
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    } catch {
      /* Sound may be unavailable inside an embedded browser. */
    }
  }
  function settings() {
    el('steady').textContent = g.steady ? 'Steady camera' : 'Full motion'
    el('audio').innerHTML = icon(sound ? 'sound' : 'mute')
    el('audio').setAttribute('aria-pressed', String(sound))
  }
  settings()
  el('steady').onclick = () => {
    g.steady = !g.steady
    saves.setItem('sgSteady', g.steady ? 'on' : 'off')
    settings()
  }
  el('audio').onclick = () => {
    sound = !sound
    saves.setItem('sgSound', sound ? 'on' : 'off')
    settings()
    if (sound) audio()
    else void ctx?.suspend()
  }
  const notes = {
    hit: [94],
    stamp: [523, 659, 784],
    splash: [360, 250, 183, 124],
    chime: [843],
    horn: [196, 247],
    finish: [523, 659, 784, 1047, 1319],
  }
  g.effect = (cue) => {
    if (!sound || !ctx) return
    const ac = ctx
    notes[cue].forEach((hz, i) => {
      const voice = ac.createOscillator(),
        gain = ac.createGain(),
        horn = cue === 'horn'
      const t = ac.currentTime + i * (horn ? 0.018 : cue === 'splash' ? 0.029 : 0.08),
        end = t + (horn ? 0.49 : 0.19)
      voice.type = horn || cue === 'hit' ? 'triangle' : 'sine'
      voice.frequency.setValueAtTime(hz, t)
      voice.frequency.exponentialRampToValueAtTime(hz * (cue === 'splash' ? 0.38 : 0.97), end)
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.064, t + 0.016)
      gain.gain.exponentialRampToValueAtTime(0.0001, end)
      voice.connect(gain).connect(ac.destination)
      voice.start(t)
      voice.stop(end)
    })
  }
  let pointer = -1,
    look = -1,
    lx = 0,
    ly = 0,
    press = -1,
    side = 0,
    forward = 0,
    boost = false,
    last = performance.now()
  const stick = el('stick'),
    thumb = stick.firstElementChild as HTMLElement,
    stickPointers = new Map<number, PointerEvent>()
  function reset() {
    stickPointers.clear()
    pointer = look = press = -1
    side = forward = 0
    boost = false
    keys.clear()
    pad.release()
    g.flick.cancel()
    thumb.style.transform = ''
  }
  function pause() {
    const fresh = !dialog.open
    reset()
    ambient?.quiet()
    void ctx?.suspend().catch(() => {})
    el('pin').setAttribute('cx', String(g.x))
    el('pin').setAttribute('cy', String(g.z))
    const resumeButton = el('resume') as HTMLButtonElement
    resumeButton.disabled = lost
    el('total').textContent = lost
      ? 'Waiting for graphics to recover. Your trip is paused.'
      : `${g.count} pickups · ${g.points} points · ${g.d.toFixed(2)} m across · take\u00a0up\u00a0to\u00a0${(g.d / 4).toFixed(2)}\u00a0m`
    el('goods').textContent = g.giant
      ? `${g.fleet.filter((b) => g.taken.has(b.item.id)).length}/8 bumboats · ${g.returned ? 'Home!' : 'Return to Robertson'}`
      : [
          ...g.manifest.map((t) => `${g.taken.has(t.id) ? '✓' : '○'} ${t.name}`),
          `${g.surfed ? '✓' : '○'} Wake rider`,
          `${g.threaded ? '✓' : '○'} Ord sprint`,
        ]
          .map((goal) => goal.replaceAll(' ', '\u00a0'))
          .join('   ')
    if (fresh) dialog.showModal()
    dialog.scrollTop = 0
  }
  function resume() {
    if (lost) return
    dialog.close()
    pad.leaveMenu()
    reset()
    canvas.focus({ preventScroll: true })
    last = performance.now()
    audio()
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    resume()
  }
  el('pause').onclick = el('route').onclick = pause
  el('resume').onclick = resume
  el('exit').onclick = () => leaveTrip()
  el('new').onclick = () => location.reload()
  el('giant').onclick = () => {
    if (g.giant) params.delete('return')
    else params.set('return', 'giant')
    location.replace(url)
  }
  function recenter(direction = g.direction) {
    g.turn(direction)
    view.tilt = 0
    view.zoom = 1
  }
  function turn() {
    recenter(-g.direction)
  }
  el('turn').onclick = turn
  helm.onclick = () => {
    if (g.steering) g.steering = false
    else recenter()
  }
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
    if (e.code === 'Escape' || e.code === 'KeyM' || e.code === 'KeyC') {
      e.preventDefault()
      dialog.open ? resume() : pause()
      return
    }
    if (dialog.open || (e.code === 'Space' && e.target instanceof HTMLButtonElement)) return
    audio()
    keys.add(e.code)
    if (e.code === 'KeyT') turn()
    if (e.code === 'KeyR') recenter()
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('pointerdown', audio)
  const move = (e: PointerEvent) => {
    const rect = stick.getBoundingClientRect(),
      dx = e.clientX - rect.left - rect.width / 2,
      dy = e.clientY - rect.top - rect.height / 2
    const length = Math.max(34, Math.hypot(dx, dy))
    side = Math.abs(dx) < 10 ? 0 : dx / length
    forward = -dy / length
    thumb.style.transform = `translate(${34 * side}px,${-34 * forward}px)`
  }
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    stickPointers.set(e.pointerId, e)
    if (pointer === -1) {
      pointer = e.pointerId
      move(e)
    }
  }
  stick.onpointermove = (e) => {
    if (!stickPointers.has(e.pointerId)) return
    stickPointers.set(e.pointerId, e)
    if (e.pointerId === pointer) move(e)
  }
  stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = (e) => {
    if (!stickPointers.delete(e.pointerId) || e.pointerId !== pointer) return
    // Map order keeps the earliest remaining contact in control.
    const next = stickPointers.values().next().value
    if (next) {
      pointer = next.pointerId
      move(next)
      return
    }
    pointer = -1
    side = forward = 0
    thumb.style.transform = ''
  }
  const turbo = el('boost')
  turbo.onpointerdown = (e) => {
    turbo.setPointerCapture(e.pointerId)
    boost = true
  }
  turbo.onlostpointercapture = () => (boost = false)
  canvas.onpointerdown = (e) => {
    look = e.pointerId
    canvas.setPointerCapture(look)
    lx = e.clientX
    ly = e.clientY
    press = 0
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId !== look) return
    if (Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly) > 1) {
      g.steering = false
      press = -1
      g.flick.cancel()
      g.yaw += (e.clientX - lx) * 0.006
      view.tilt = clamp(view.tilt + (e.clientY - ly) * 0.005, -0.22, 0.79)
      lx = e.clientX
      ly = e.clientY
    }
  }
  canvas.onpointercancel = () => g.flick.cancel()
  canvas.onlostpointercapture = () => {
    look = press = -1
  }
  canvas.onwheel = (e) => {
    view.zoom = clamp(view.zoom + e.deltaY * 0.001, 0.68, 1.95)
  }
  const key = (...names: string[]) => +names.some((n) => keys.has(n))
  let moved = false
  let completed = false
  function hud() {
    if (!completed && (g.delivered || (g.giant && g.returned))) {
      completed = true
      stampTrip('river-run')
    }
    const t = g.streetTime,
      wet = g.waterContact,
      next = g.manifest.find((m) => !g.taken.has(m.id))
    const bridge = river.bridges.find((b) => Math.abs(g.s - b.s) < 38)
    const instruction = g.giant
      ? 'Run upstream · collect 8 bumboats'
      : touch
        ? 'Push up to roll · steer right for wakes'
        : 'Hold ↑ to roll · → for the river · Shift to boost'
    const destination = g.direction === 1 ? 'Fullerton' : 'Robertson'
    const task = g.giant
      ? `${g.fleet.filter((b) => g.taken.has(b.item.id)).length}/8 boats`
      : `${g.stamps}/4 cargo`
    const label = g.steering ? 'To ' + destination : 'Free steer'
    const text = g.flick.drawing
      ? `Flick ${Math.round(100 * g.flick.fill)}%`
      : t < g.until
        ? g.notice
        : !moved
          ? instruction
          : (g.returned || g.giant) && g.direction < 0 && g.s < 36
            ? g.returned
              ? 'Back at Robertson · turn to explore'
              : 'Missing a boat? Turn ↻ and chase it'
            : g.arrived && g.direction > 0 && g.s > 1990
              ? 'Fullerton · turn back with ↻'
              : bridge
                ? `${bridge.name} · ${g.roof > 3 ? 'on deck' : bridge.name === 'Ord' && !g.threaded ? 'Boost between flags' : bridge.height + ' m clearance'}`
                : t < g.surge
                  ? `Surge · ${Math.ceil(g.surge - t)} s`
                  : g.giant
                    ? 'Collect boats on the way back'
                    : wet && !g.surfed
                      ? `Follow a wake · ${Math.floor(g.surf * 50)}%`
                      : next
                        ? `${next.name} · ${Math.round(gap(g, next))} m`
                        : 'Find a wake or turn back'
    for (const [node, value] of [
      [tip, text],
      [helm, label],
      [place, quayNames[river.district(g.s)]],
      [score, `${g.d.toFixed(2)} m · ${task} · ${g.points}`],
    ] as const)
      if (node.textContent !== value) node.textContent = value
    progress.style.width = `${100 * clamp(g.s / river.course.length, 0, 1)}%`
  }
  let raf = 0,
    lost = false,
    slow = 0
  function frame(now: number) {
    const dt = clamp((now - last) * 0.001, 0, 0.15)
    last = now
    if (lost) {
      raf = requestAnimationFrame(frame)
      return
    }
    pad.poll()
    if (pad.dropped) pause()
    else if (pad.edge(9)) dialog.open ? resume() : pause()
    if (dialog.open) {
      if (pad.active) pad.menu(dialog, dt)
    } else {
      if (pad.edge(3)) turn()
      const a = side + pad.side + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft')
      const b = forward + pad.forward + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown')
      const orbit = pad.yaw + key('KeyE') - key('KeyQ')
      if (orbit) g.steering = false
      g.yaw += orbit * dt * 2
      view.tilt = clamp(view.tilt + pad.pitch * dt, -0.22, 0.79)
      view.zoom = clamp(view.zoom + dt * (pad.zoom + key('Minus') - key('Equal')), 0.68, 1.95)
      if (press >= 0) press += dt
      g.flick.held = press > 0.235 || pad.wind || !!key('KeyB')
      moved ||= !!(a || b || g.flick.held)
      const n = Math.ceil(dt * 90)
      for (let i = 0; i < n; i++)
        view.step(dt / n, a, b, boost || pad.boost || !!key('Space', 'ShiftLeft', 'ShiftRight'))
      slow = dt > 1 / 26 ? slow + 1 : 0
      const ratio = renderer.getPixelRatio()
      if (slow >= 12 && ratio > 0.64) {
        renderer.setPixelRatio(Math.max(0.64, ratio * 0.72))
        slow = 0
      }
      view.draw(dt)
      hud()
      ambient?.update(g, sound)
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
    pad.leaveMenu()
    el('resume').focus({ preventScroll: true })
    last = performance.now()
    view.resize()
    view.draw(0)
  })
  addEventListener('resize', () => {
    if (lost) return
    view.resize()
    view.draw(0)
  })
  addEventListener('blur', pause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  addEventListener('pagehide', (event) => {
    if (event.persisted) return
    cancelAnimationFrame(raf)
    void ctx?.close()
    view.dispose()
  })
  frame(performance.now())
}
