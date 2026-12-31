import { WebGLRenderer } from 'three'
import { leaveTrip, stampTrip } from '../../day-trips'
import { clamp } from '../../geo'
import { icon } from '../../hud'
import { LiteRenderer } from '../../lite'
import { saves } from '../../saves'
import { bearing, colours, Grove, petals, pond, trail } from './grove'
import { GardenView } from './scene'
import './style.css'

export async function launchGrove() {
  document.title = 'Supertree Grove · Durian Roll'
  document.getElementById('loadtext')!.textContent = 'Growing the gardens…'
  const url = new URL(location.href),
    params = url.searchParams
  const survey = await fetch('/swarm/supertrees/paths.json')
  if (!survey.ok) throw Error('Missing garden paths')
  const r = new Grove(await survey.json(), params.get('return') === 'giant'),
    { g } = r
  const steady = saves.getItem('sgSteady')
  g.steady = steady === null ? matchMedia('(prefers-reduced-motion: reduce)').matches : steady === 'on'
  let renderer: WebGLRenderer | LiteRenderer
  try {
    renderer = params.has('lite')
      ? new LiteRenderer()
      : new WebGLRenderer({ antialias: true, failIfMajorPerformanceCaveat: !params.has('webgl') })
  } catch {
    renderer = new LiteRenderer()
  }
  const view = new GardenView(r, renderer),
    canvas = renderer.domElement
  canvas.id = 'view'
  canvas.tabIndex = -1
  document.body.prepend(canvas)
  const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
  const root = document.getElementById('root')!
  root.innerHTML = `<main id="grove" class="${touch ? 'touch' : ''}">
    <button id="sg-info" aria-label="Route and score" aria-haspopup="dialog"><b></b><span></span><i>${colours.map((c, i) => `<em style="--petal:#${petals[i].toString(16)}" title="${c}"></em>`).join('')}</i></button>
    <div class="sg-tools"><button id="sg-sound" aria-label="Sound"></button><button aria-label="Pause" id="sg-pause">${icon('pause')}</button></div>
    <div id="sg-tip" role="status"></div>
    <div class="sg-actions"><button id="sg-ride" hidden></button><button id="sg-route"></button><button id="sg-turn" aria-label="Turn around">${icon('replay')}</button></div>
    <div id="sg-stick"><i></i></div><button id="sg-boost">Boost</button>
    <small>© OpenStreetMap contributors</small>
    <dialog aria-label="Supertree Grove"><h2>Supertree Grove</h2>
      <div><button id="sg-resume">Resume</button><button id="sg-exit">Back to my roll</button></div>
      <p id="sg-total"></p>
      <svg viewBox="815 258 107 128" aria-label="Teal garden path, gold Skyway, purple lifts and blue play pond">
        <circle cx="${pond.x}" cy="${pond.z}" r="9" fill="#21bddd"/>
        <path d="M${trail.join(' L')}" stroke="#148e88" fill="none" stroke-width="3"/>
        <path d="M${trail[0]} L${r.walk.points.join(' L')}" stroke="#ffb931" fill="none" stroke-width="3"/>
        ${r.walk.lifts.map(([x, z]) => `<circle cx="${x}" cy="${z}" r="4" fill="#832866"/>`).join('')}
        ${r.finds
          .filter((i) => i.colour !== undefined)
          .map((i) => `<circle cx="${i.x}" cy="${i.z}" r="2" fill="#${petals[i.colour!].toString(16)}"/>`)
          .join('')}
        <circle id="sg-pin" r="3.5" stroke="white" stroke-width="1" fill="#173748"/>
      </svg>
      <p>Find coral, gold and violet orchids on the teal garden trail, or collect all three colours on the gold Skyway and come down. One stamp, either way.</p>
      <p>${r.giant ? 'Too big for the lifts! Stay on the garden trail.' : 'Roll onto a purple lift. Five orchids and all three sky colours unlock a pretend splash ride at the north end. Ride down dry by default.'}</p>
      <p>${touch ? 'Push the stick to roll. Drag the view to look around.' : 'WASD / arrows to roll · Shift to boost · B to flick · drag or Q/E to look · +/− zoom · R to guide · T to turn · F for splash · Esc to pause'}</p>
      <div><button id="sg-new">Restart</button><button id="sg-giant">${r.giant ? 'Small roll' : 'Giant return'}</button><button id="sg-steady"></button></div>
      <a target="_blank" rel="noopener" href="/swarm/supertrees/SOURCES.txt">Map credits &amp; fictional features</a>
    </dialog></main>`
  const el = (name: string) => document.getElementById('sg-' + name)!
  const dialog = root.querySelector('dialog')!,
    info = el('info'),
    stick = el('stick'),
    thumb = stick.firstElementChild as HTMLElement
  const keys = new Set<string>()
  let sound = saves.getItem('sgSound') !== 'off',
    ac: AudioContext | undefined
  function audio() {
    if (!sound || dialog.open || !window.AudioContext) return
    ac ??= new AudioContext()
    if (ac.state === 'suspended') void ac.resume()
  }
  r.cue = (notes) => {
    const ctx = ac
    if (!sound || !ctx) return
    notes.forEach((hz, i) => {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        t = ctx.currentTime + i * 0.083
      osc.frequency.value = hz
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.05, t + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.23)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.24)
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
    if (sound) audio()
    else void ac?.suspend()
    settings()
  }
  el('steady').onclick = () => {
    g.steady = !g.steady
    saves.setItem('sgSteady', g.steady ? 'on' : 'off')
    settings()
  }
  let lost = false,
    stamped = false,
    boost = false,
    side = 0,
    forward = 0,
    pointer = -1,
    look = -1,
    lx = 0,
    ly = 0
  let last = performance.now(),
    raf = 0
  function pause() {
    keys.clear()
    g.flick.cancel()
    pointer = look = -1
    side = forward = 0
    boost = false
    thumb.style.transform = ''
    void ac?.suspend()
    el('pin').setAttribute('cx', String(g.x))
    el('pin').setAttribute('cy', String(g.z))
    el('total').textContent = lost
      ? 'Paused until graphics recover'
      : `${g.count} pickups · ${g.points} points · ${g.d.toFixed(2)} m across`
    ;(el('resume') as HTMLButtonElement).disabled = lost
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
  }
  function resume() {
    if (lost) return
    dialog.close()
    canvas.focus({ preventScroll: true })
    last = performance.now()
    audio()
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    resume()
  }
  el('pause').onclick = info.onclick = pause
  el('resume').onclick = resume
  el('exit').onclick = () => leaveTrip()
  el('new').onclick = () => location.reload()
  el('giant').onclick = () => {
    if (r.giant) params.delete('return')
    else params.set('return', 'giant')
    location.replace(url)
  }
  el('turn').onclick = () => r.turn()
  el('ride').onclick = () => {
    r.ride = !r.ride
  }
  el('route').onclick = () => {
    if (r.mode === 'path') {
      r.garden = r.giant || (!r.garden && r.ground.size < 3)
      g.yaw = bearing([g.x, g.z], r.target)
    }
    r.guide = true
    view.tilt = 0
    view.zoom = 1
    canvas.focus()
  }
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey || e.repeat) return
    if (e.code === 'Escape' || e.code === 'KeyM') {
      e.preventDefault()
      dialog.open ? resume() : pause()
      return
    }
    if (dialog.open || (e.code === 'Space' && e.target instanceof HTMLButtonElement)) return
    audio()
    if (e.code === 'KeyT') r.turn()
    if (e.code === 'KeyR') el('route').click()
    if (e.code === 'KeyF' && !el('ride').hidden) el('ride').click()
    keys.add(e.code)
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('pointerdown', audio)
  function move(e: PointerEvent) {
    if (e.pointerId !== pointer) return
    const box = stick.getBoundingClientRect(),
      dx = e.clientX - box.left - box.width / 2,
      dy = e.clientY - box.top - box.height / 2
    const scale = Math.max(33, Math.hypot(dx, dy))
    side = Math.abs(dx) < 9 ? 0 : dx / scale
    forward = -dy / scale
    thumb.style.transform = `translate(${side * 33}px,${-forward * 33}px)`
  }
  stick.onpointerdown = (e) => {
    pointer = e.pointerId
    stick.setPointerCapture(pointer)
    move(e)
  }
  stick.onpointermove = move
  stick.onlostpointercapture = () => {
    pointer = -1
    side = forward = 0
    thumb.style.transform = ''
  }
  el('boost').onpointerdown = (e) => {
    el('boost').setPointerCapture(e.pointerId)
    boost = true
  }
  el('boost').onlostpointercapture = () => {
    boost = false
  }
  canvas.onpointerdown = (e) => {
    look = e.pointerId
    canvas.setPointerCapture(look)
    lx = e.clientX
    ly = e.clientY
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId !== look) return
    g.yaw += (e.clientX - lx) * 0.006
    view.tilt = clamp(view.tilt + (e.clientY - ly) * 0.005, -0.5, 1.1)
    r.guide = false
    lx = e.clientX
    ly = e.clientY
  }
  canvas.onlostpointercapture = () => {
    look = -1
  }
  canvas.onwheel = (e) => {
    view.zoom = clamp(view.zoom + e.deltaY * 0.001, 0.72, 2)
  }
  const key = (...codes: string[]) => +codes.some((k) => keys.has(k))
  function instruction(choose: boolean) {
    if (r.mode === 'flight') return 'Steer for the lily ring!'
    if (g.streetTime < r.until) return r.notice
    if (choose)
      return r.ride
        ? 'Pretend ride · ease off boost to aim'
        : `Dry lift or pretend splash?${touch ? '' : ' (F)'}`
    if (r.mode === 'sky')
      return `22 m up · ${Math.round(r.direction > 0 ? r.walk.length - r.s : r.s)} m to lift`
    if (r.mode === 'lift') return r.up ? 'Going up to the Skyway' : 'Down to the garden'
    if (g.waterContact) return 'Roll ashore in any direction'
    if (r.complete) return 'Stamp earned · keep exploring'
    if (r.giant) return 'Too big for lifts · find three colours'
    if (r.garden && r.guide) return 'Follow the orchids · find three colours'
    return `${touch ? 'Push up' : 'Hold ↑'} for the lift · Garden for orchids`
  }
  function hud() {
    if (r.complete && !stamped) {
      stampTrip('supertrees')
      stamped = true
    }
    const sky = r.mode === 'sky',
      path = r.mode === 'path',
      flight = r.mode === 'flight'
    const choose = sky && r.open && r.from === 0
    const text = (node: Element, value: string) => {
      if (node.textContent !== value) node.textContent = value
    }
    text(
      info.querySelector('b')!,
      path
        ? 'Supertree Grove'
        : flight
          ? 'Splash ride'
          : sky
            ? 'OCBC Skyway'
            : `Lift · ${Math.round(g.roof)} m`,
    )
    text(
      info.querySelector('span')!,
      `${r.complete ? '✓ ' : ''}${r.orchids} orchid${r.orchids === 1 ? '' : 's'} · ${g.points} pts`,
    )
    info
      .querySelectorAll('em')
      .forEach((node, i) => node.classList.toggle('found', (path && !r.crossed ? r.ground : r.sky).has(i)))
    el('ride').hidden = !choose
    text(el('ride'), r.ride ? '✓ Splash' : 'Splash?')
    el('ride').setAttribute('aria-pressed', String(r.ride))
    el('route').hidden = (!path && !sky) || (r.giant && r.complete)
    text(el('route'), sky ? 'Recenter' : r.giant || (!r.garden && r.ground.size < 3) ? 'Garden' : 'Find lift')
    el('turn').hidden = !path && !sky
    text(el('tip'), instruction(choose))
  }
  function frame(now: number) {
    const dt = clamp((now - last) / 1000, 0, 0.15)
    last = now
    if (!lost && !dialog.open) {
      const orbit = key('KeyE') - key('KeyQ')
      if (orbit) r.guide = false
      g.yaw += orbit * dt * 2
      view.zoom = clamp(view.zoom + dt * (key('Minus') - key('Equal')), 0.72, 2)
      const x = side + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft')
      const y = forward + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown')
      g.flick.held = !!key('KeyB')
      const n = Math.ceil(dt * 90)
      for (let i = 0; i < n; i++) view.step(dt / n, x, y, boost || !!key('Space', 'ShiftLeft', 'ShiftRight'))
      view.draw(dt)
      hud()
    }
    raf = requestAnimationFrame(frame)
  }
  function resize() {
    if (!lost) {
      view.resize()
      view.draw(0)
    }
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = true
    pause()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    pause()
    resize()
    el('resume').focus()
  })
  addEventListener('resize', resize)
  addEventListener('blur', pause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  addEventListener('pagehide', (event) => {
    if (event.persisted) return
    cancelAnimationFrame(raf)
    void ac?.close()
    view.dispose()
  })
  frame(performance.now())
}
