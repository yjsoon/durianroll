import { WebGLRenderer } from 'three'
import { mixer } from '../../audio'
import { Ambience } from '../../ambience'
import { Controller } from '../../controller'
import { stampTrip, leaveTrip, restartTrip, changeSize } from '../../day-trips'
import { routeQuota } from '../trip-quota'
import { clamp } from '../../geo'
import { icon } from '../../hud'
import { LiteRenderer } from '../../lite'
import { saves } from '../../saves'
import { Yard, labels, giantGate } from './yard'
import { PortView } from './view'
import './port.css'
import '../trip-insets/trips.css'

export async function launchPort() {
  const url = new URL(location.href),
    params = url.searchParams
  const root = document.getElementById('root')!
  document.title = 'Container Shuffle · Durian Roll'
  document.getElementById('loadtext')!.textContent = 'Opening Pasir Panjang…'
  const response = await fetch('/swarm/container-port/quay.json')
  if (!response.ok) throw Error('Quay unavailable')
  const g = new Yard(params.get('return') === 'giant')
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
  const view = new PortView(g, renderer, (await response.json()).cranes),
    canvas = renderer.domElement
  canvas.id = 'view'
  canvas.tabIndex = -1
  document.body.prepend(canvas)
  const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0
  root.innerHTML = `<main id="port" class="${touch ? 'touch' : ''}">
    <header><button id="pt-info"><b>Pasir Panjang</b><span id="pt-score"></span></button>
    <button id="pt-sound" aria-label="Toggle sound"></button><button id="pt-pause" aria-label="Pause">${icon('pause')}</button></header>
    <div id="pt-mission"><div id="pt-tip" role="status"></div>
    <div id="pt-panel">${labels.map((l, i) => `<button id="pt-${i}"><b>${touch ? '' : i + 1 + ' · '}${l}</b><span></span></button>`).join('')}</div>
    <button id="pt-sail">Cast off${touch ? '' : ' (F)'}</button><button id="pt-home">Back to my roll</button></div>
    <div id="pt-stick"><i></i></div><button id="pt-boost">Boost</button>
    <small>© OpenStreetMap contributors</small>
    <dialog aria-label="Container Shuffle"><h2>Container Shuffle</h2>
      <div><button id="pt-resume">Resume</button><button id="pt-exit">Back to my roll</button></div>
      <p id="pt-state"></p>
      <p>${
        g.giant
          ? 'Roll through the export rows. At 108 m, catch the working crane before it lets go!'
          : 'Stop on RIDE. Pick a stack, then a destination. Send 1 Gold to the ship for a stamp. For the full load, park 3 Blue in B or C, ship 2 Red, then 3 Blue. Pick Ship first to unload.'
      }</p>
      ${g.giant ? '' : '<p>Cast off with gold aboard. Back around the wheels, boost down either lane and catch the floating ring behind the tug. Missed it? The ship returns in 28 seconds.</p>'}
      <p>${touch ? 'Push the stick to roll. Drag to look. Hold Boost for speed.' : 'Arrows or WASD to roll · Q/E or drag to look · R resets view · Shift boosts · 1–4 pick bays · F casts off · Esc pauses'}</p>
      <div><button id="pt-new">Restart</button><button id="pt-giant">${g.giant ? 'Crane ride' : 'Giant return'}</button><button id="pt-steady"></button></div>
      <a href="/swarm/container-port/SOURCES.txt" target="_blank" rel="noopener">Toy yard · Map credits</a>
    </dialog></main>`
  const el = (id: string | number) => document.getElementById('pt-' + id)!
  const dialog = root.querySelector('dialog')!,
    resume = el('resume') as HTMLButtonElement
  const pad = new Controller(),
    keys = new Set<string>()
  pad.connect()
  let ambience: Ambience | undefined
  function listen() {
    if (dialog.open) return
    const audio = mixer.unlock()
    try {
      if (audio && !ambience) ambience = new Ambience(audio, mixer.bus('bed'))
    } catch {
      /* The port plays silently where audio is unavailable. */
    }
  }
  const notes = {
    lock: [185, 121],
    deck: [392, 523],
    horn: [123, 185],
    win: [392, 523, 659, 784],
    pop: [680],
    bump: [89],
  }
  g.cue = (name) => {
    const ctx = mixer.ctx,
      bus = name === 'lock' || name === 'horn' || name === 'bump' ? 'fx' : 'cue',
      out = mixer.voice(bus, notes[name].length * 0.075 + 0.72)
    if (!ctx || !out) return
    notes[name].forEach((hz, i) => {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        horn = name === 'horn'
      const start = ctx.currentTime + i * (horn ? 0.014 : 0.075),
        end = start + (horn ? 0.72 : 0.16)
      osc.type = horn || name === 'lock' ? 'triangle' : 'sine'
      osc.frequency.setValueAtTime(hz, start)
      osc.frequency.exponentialRampToValueAtTime(hz * (name === 'lock' ? 0.31 : 0.95), end)
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(0.072, start + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, end)
      osc.connect(gain).connect(out)
      osc.start(start)
      osc.stop(end)
    })
  }
  function settings() {
    el('sound').innerHTML = icon(mixer.on ? 'sound' : 'mute')
    el('sound').setAttribute('aria-pressed', String(mixer.on))
    el('steady').textContent = g.steady ? 'Steady camera' : 'Full motion'
  }
  settings()
  el('sound').onclick = () => {
    mixer.setOn(!mixer.on)
    listen()
    settings()
  }
  el('steady').onclick = () => {
    g.steady = !g.steady
    saves.setItem('sgSteady', g.steady ? 'on' : 'off')
    settings()
  }
  let lost = false,
    stamped = false,
    last = performance.now(),
    raf = 0
  let side = 0,
    forward = 0,
    boost = false,
    look = -1,
    lx = 0,
    ly = 0
  const stick = el('stick'),
    thumb = stick.firstElementChild as HTMLElement
  function pause() {
    keys.clear()
    pad.release()
    side = forward = 0
    look = -1
    boost = false
    thumb.style.transform = ''
    ambience?.quiet()
    mixer.suspend()
    resume.disabled = lost
    el('state').textContent = lost
      ? 'Paused until graphics recover.'
      : `${g.moves} lifts · ${g.count} pickups · ${g.points} points`
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
  }
  function play() {
    if (lost) return
    dialog.close()
    pad.leaveMenu()
    canvas.focus()
    last = performance.now()
    listen()
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    play()
  }
  resume.onclick = play
  el('info').onclick = el('pause').onclick = pause
  el('exit').onclick = () => leaveTrip()
  el('home').onclick = () => {
    pause()
    leaveTrip()
  }
  el('new').onclick = restartTrip
  el('giant').onclick = () => changeSize(g.giant)
  for (let i = 0; i < 4; i++) el(i).onclick = () => g.select(i)
  el('sail').onclick = () => g.depart()
  function keyCode({ code, key }: KeyboardEvent) {
    if (code) return code
    if (/^[a-z]$/i.test(key)) return 'Key' + key.toUpperCase()
    if (/^[1-4]$/.test(key)) return 'Digit' + key
    return key === ' ' ? 'Space' : key === 'Shift' ? 'ShiftLeft' : key
  }
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
    const code = keyCode(e)
    if (code === 'Escape') {
      e.preventDefault()
      dialog.open ? play() : pause()
      return
    }
    if (dialog.open) return
    listen()
    keys.add(code)
    if (code === 'KeyF') g.depart()
    if (code === 'KeyR') {
      g.yaw = view.tilt = 0
      view.zoom = 1
    }
    if (/^Digit[1-4]$/.test(code)) g.select(+code.slice(-1) - 1)
    if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault()
  })
  addEventListener('keyup', (e) => keys.delete(keyCode(e)))
  addEventListener('pointerdown', listen)
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    move(e)
  }
  function move(e: PointerEvent) {
    if (!stick.hasPointerCapture(e.pointerId) || dialog.open) return
    const rect = stick.getBoundingClientRect(),
      dx = e.clientX - rect.x - rect.width / 2,
      dy = e.clientY - rect.y - rect.height / 2
    const norm = Math.max(34, Math.hypot(dx, dy))
    side = Math.abs(dx) < 7 ? 0 : dx / norm
    forward = -dy / norm
    thumb.style.transform = `translate(${side * 33}px,${-forward * 33}px)`
  }
  stick.onpointermove = move
  stick.onlostpointercapture = () => {
    side = forward = 0
    thumb.style.transform = ''
  }
  el('boost').onpointerdown = (e) => {
    el('boost').setPointerCapture(e.pointerId)
    boost = true
  }
  el('boost').onlostpointercapture = () => (boost = false)
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    look = e.pointerId
    lx = e.clientX
    ly = e.clientY
  }
  canvas.onpointermove = (e) => {
    if (look !== e.pointerId) return
    g.yaw += (e.clientX - lx) * 0.006
    view.tilt = clamp(view.tilt + (e.clientY - ly) * 0.005, -0.22, 0.67)
    lx = e.clientX
    ly = e.clientY
  }
  canvas.onlostpointercapture = () => (look = -1)
  canvas.onwheel = (e) => (view.zoom = clamp(view.zoom + e.deltaY * 0.001, 0.7, 1.8))
  const key = (...codes: string[]) => +codes.some((code) => keys.has(code))
  function bearing(x: number, z: number) {
    const phi = Math.atan2(x - g.x, g.z - z) - g.yaw
    return (
      ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round((phi * 4) / Math.PI) % 8) + 8) % 8] +
      ' ' +
      Math.round(Math.hypot(x - g.x, z - g.z)) +
      ' m'
    )
  }
  function hud() {
    if (!stamped && g.matched && !g.giant) {
      stampTrip('container-port')
      stamped = true
    }
    const aboard = g.support === 'lift',
      dest = g.selected >= 0,
      ready = g.bays[3][0] === g.manifest[0]
    const home = g.atHome
    el('home').hidden = !home
    el('panel').hidden = g.giant || !aboard || !!g.job || g.sailing
    el('sail').hidden = home || g.giant || !ready || !!g.job || g.sailing || dest
    let tip: string
    if (home) tip = g.giant ? 'Crane aboard! · HOME reached' : 'Home channel · return or keep exploring'
    else if (g.giant)
      tip = g.taken.has(g.crane.id)
        ? 'Crane aboard! · HOME ' + bearing(0, giantGate)
        : g.d >= 108
          ? 'Catch the yard crane · ' + bearing(0, 5.5)
          : 'Roll through the rows · 108 m takes the crane'
    else if (g.job) {
      const box = g.hook ? ' ' + g.hook.split('/')[1] : ''
      tip = `${g.phase}${box} · ${labels[g.job.from]} → ${labels[g.job.to]} · ${g.lift.y.toFixed(1)} m`
    } else if (g.caught) tip = 'Wake caught! +500 · HOME ' + bearing(0, -24)
    else if (g.sailing) {
      if (g.z > 15 && Math.abs(g.x) < 6)
        tip = g.z < 19 ? 'Back up, then follow the yellow arrows' : 'Take the right lane · ' + bearing(8, 21)
      else if (g.z > 1) tip = 'Boost down the lane · ' + bearing(g.x > 0 ? 8 : -8, 0)
      else tip = 'Catch the gold ring · ' + bearing(g.ringX, g.ringZ)
    } else if (!aboard) {
      if (g.voyages && !g.caught) tip = 'The tug is back · cast off to retry'
      else if (g.z < 0) tip = 'HOME ' + bearing(0, -24) + ' · RIDE ' + bearing(0, 17)
      else tip = `Stop on RIDE · ${bearing(0, 17)}`
    } else if (dest) tip = `Move ${g.bays[g.selected].at(-1)!.split('/')[1]} to…`
    else if (!g.moves) tip = 'Pick A, then Ship to load 1 Gold'
    else if (g.sorted) tip = 'Sorted! Cast off and chase the tug'
    else if (!ready) tip = 'Load 1 Gold first · unload with Ship'
    else if (g.bays[3][1] === g.manifest[2]) tip = 'Lift 3 Blue off Ship to make room for 2 Red'
    else if (g.bays[3].length === 2) tip = 'Finish with 3 Blue on top'
    else
      tip =
        g.bays[0].at(-1) === g.manifest[2]
          ? 'Park 3 Blue in B or C · ship 2 Red next'
          : 'Gold aboard! Stack 2 Red, then 3 Blue'
    const score = `${g.d.toFixed(2)} m · ${g.points} pts${g.matched && !g.giant ? ' ✓' : ''}`
    if (el('tip').textContent !== tip) el('tip').textContent = tip
    if (el('score').textContent !== score) el('score').textContent = score
    if (!el('panel').hidden)
      for (const [i, bay] of g.bays.entries()) {
        const button = el(i) as HTMLButtonElement,
          strip = button.lastElementChild!
        button.disabled = !dest && !bay.length
        button.setAttribute('aria-pressed', String(g.selected === i))
        const text = bay.map((id) => g.manifest.indexOf(id) + 1).join(' ')
        if (strip.textContent !== (text || '–')) strip.textContent = text || '–'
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
    if (pad.edge(9)) dialog.open ? play() : pause()
    if (dialog.open) {
      if (pad.active) pad.menu(dialog, dt)
    } else if (!lost) {
      const x = side + pad.side + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft')
      const y = forward + pad.forward + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown')
      g.yaw += dt * 2 * (pad.yaw + key('KeyE') - key('KeyQ'))
      view.tilt = clamp(view.tilt + dt * pad.pitch, -0.22, 0.67)
      view.zoom = clamp(view.zoom + dt * (pad.zoom + key('Minus') - key('Equal')), 0.7, 1.8)
      const n = Math.ceil(dt * 90)
      for (let i = 0; i < n; i++)
        view.step(dt / n, x, y, boost || pad.boost || !!key('ShiftLeft', 'ShiftRight', 'Space'))
      view.draw(dt)
      hud()
      ambience?.update(g, mixer.on)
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
    resume.focus()
    view.resize()
    view.draw(0)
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
    if (e.persisted) return
    cancelAnimationFrame(raf)
    mixer.close()
    view.dispose()
  })
  frame(performance.now())
}
