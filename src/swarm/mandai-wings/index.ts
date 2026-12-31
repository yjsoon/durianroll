import { WebGLRenderer } from 'three'
import { leaveTrip, stampTrip, visited, restartTrip } from '../../day-trips'
import { clamp } from '../../geo'
import { icon } from '../../hud'
import { LiteRenderer } from '../../lite'
import { saves } from '../../saves'
import { releaseBuffers } from '../phone-mile'
import { birds, Trail } from './trail'
import { Aviary } from './view'
import './style.css'

export function launch() {
  document.title = 'Feathers over Mandai · Durian Roll'
  const params = new URLSearchParams(location.search)
  let renderer: LiteRenderer | WebGLRenderer
  try {
    renderer = params.has('lite')
      ? new LiteRenderer()
      : new WebGLRenderer({ antialias: true, failIfMajorPerformanceCaveat: !params.has('webgl') })
  } catch {
    renderer = new LiteRenderer()
  }
  let stamped = visited('mandai-wings')
  const g = new Trail(stamped),
    view = new Aviary(g, renderer),
    canvas = renderer.domElement
  const steady = saves.getItem('sgSteady')
  g.steady = steady === null ? matchMedia('(prefers-reduced-motion: reduce)').matches : steady === 'on'
  canvas.id = 'view'
  canvas.tabIndex = -1
  canvas.setAttribute('aria-label', 'Bird Paradise low trail and canopy walk')
  document.body.prepend(canvas)
  const root = document.getElementById('root')!
  const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
  root.innerHTML = `<main id="mandai">
    <button class="log" aria-haspopup="dialog" aria-label="Bird log and trail map"><strong>Bird Paradise</strong><span></span>
      <div>${birds.map((b) => `<svg viewBox="0 0 40 24" aria-label="${b.name}" style="color:#${b.colour.toString(16)}"><path d="M6 19Q9 1 36 2L29 9H23L27 12Q20 20 6 19Z"/><path d="M2 22L22 11" stroke="#163649" stroke-width="2"/></svg>`).join('')}</div>
    </button>
    <div class="tools"><button class="sound" aria-label="Sound"></button><button class="pause" aria-label="Pause">${icon('pause')}</button></div>
    <button class="aim" aria-keyshortcuts="R"><i aria-hidden="true">↑</i><div><strong></strong><span></span></div></button>
    <button class="turn" aria-label="Turn around">${icon('replay')}</button><div class="thumb" hidden><i></i></div>
    <dialog aria-label="Feathers over Mandai"><h2>Feathers over Mandai</h2><p class="summary"></p>
      <div class="row"><button class="resume">Resume</button><button class="exit">Back to my roll</button></div>
      <div class="row"><svg viewBox="-9 -27 19 40" aria-label="Trail map, falls at the top">
        <path d="M0 9V-23H-5.5V5H0" stroke="#168984" stroke-width="2" fill="none"/>
        <path d="M0 5H6V-23H0M6 -6H-1.5" stroke="#ffb420" stroke-width="2" fill="none"/>
        ${birds.map((b) => `<circle cx="${b.x}" cy="${b.z}" r="1.6" fill="#${b.colour.toString(16)}" stroke="#163649" stroke-width=".3"/>`).join('')}
        <circle class="here" r="1.3" fill="#163649" stroke="white" stroke-width=".5"/></svg>
        <div><p>Keep each bird in view up close for a stamp. Missed one? Wait by its branch.</p>
        ${birds.map((b) => `<div class="species">${b.name}</div>`).join('')}<p>Teal: low loop<br>Gold: canopy and gust</p></div></div>
      <p>After the stamp, climb from the falls. Ride the pink gust back and steer through the hoop.</p>
      <p>${touch ? 'Drag left half to roll, farther to boost. Drag right half to look. Tap the arrow to face the next turn or perch.' : 'WASD / arrows to roll · Shift to boost · Q/E or drag to look · R to face the next turn or perch · T to turn · Esc to pause'}</p>
      <div class="row"><button class="steady"></button><button class="restart">Restart</button></div>
      <a href="/swarm/mandai-wings/SOURCES.txt" target="_blank" rel="noopener">Illustrated route · Sources and credits</a>
    </dialog></main>`
  const button = (name: string) => root.querySelector<HTMLButtonElement>('.' + name)!
  const menu = root.querySelector('dialog')!,
    thumb = root.querySelector<HTMLElement>('.thumb')!
  const keys = new Set<string>()
  let sound = saves.getItem('sgSound') !== 'off',
    audio: AudioContext | undefined
  function enable() {
    if (!sound || menu.open || !window.AudioContext) return
    try {
      audio ??= new AudioContext()
      if (audio.state === 'suspended') void audio.resume().catch(() => {})
    } catch {
      /* Keep steering in browsers that deny audio. */
    }
  }
  g.cue = (notes) => {
    const ctx = audio
    if (!sound || !ctx) return
    notes.forEach((hz, i) => {
      const tone = ctx.createOscillator(),
        gain = ctx.createGain(),
        t = ctx.currentTime + i * 0.085
      tone.frequency.value = hz
      tone.frequency.exponentialRampToValueAtTime(hz * 1.14, t + 0.08)
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.046, t + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
      tone.connect(gain).connect(ctx.destination)
      tone.start(t)
      tone.stop(t + 0.21)
    })
  }
  function settings() {
    button('sound').innerHTML = icon(sound ? 'sound' : 'mute')
    button('sound').setAttribute('aria-pressed', String(sound))
    button('steady').textContent = 'Steady camera: ' + (g.steady ? 'on' : 'off')
  }
  settings()
  button('sound').onclick = () => {
    sound = !sound
    saves.setItem('sgSound', sound ? 'on' : 'off')
    if (sound) enable()
    else void audio?.suspend()
    settings()
  }
  button('steady').onclick = () => {
    g.steady = !g.steady
    saves.setItem('sgSteady', g.steady ? 'on' : 'off')
    settings()
  }
  let last = performance.now(),
    raf = 0,
    lost = false
  let stick = -1,
    look = -1,
    sx = 0,
    sy = 0,
    lx = 0,
    ly = 0,
    side = 0,
    forward = 0,
    boost = false
  function pause() {
    keys.clear()
    stick = look = -1
    side = forward = 0
    boost = false
    thumb.hidden = true
    void audio?.suspend()
    menu.querySelector('.summary')!.textContent = lost
      ? 'Paused until graphics return.'
      : `${g.count} fruits · ${g.points} points · ${g.d.toFixed(2)} m across`
    menu.querySelector('.here')!.setAttribute('cx', String(g.x))
    menu.querySelector('.here')!.setAttribute('cy', String(g.z))
    menu.querySelectorAll('.species').forEach((el, i) => el.classList.toggle('seen', g.seen.has(i)))
    button('resume').disabled = lost
    if (!menu.open) menu.showModal()
    menu.scrollTop = 0
  }
  function resume() {
    if (lost) return
    menu.close()
    canvas.focus({ preventScroll: true })
    last = performance.now()
    enable()
  }
  menu.oncancel = (e) => {
    e.preventDefault()
    resume()
  }
  button('pause').onclick = button('log').onclick = pause
  button('resume').onclick = resume
  button('exit').onclick = () => leaveTrip()
  // A reload reads the stamp back from the browser, not from this tab.
  button('restart').onclick = restartTrip
  button('turn').onclick = () => {
    g.yaw += Math.PI
    view.tilt = 0
  }
  const aim = button('aim'),
    arrow = aim.querySelector('i')!,
    title = aim.querySelector('strong')!,
    tip = aim.querySelector('span')!
  const tally = button('log').querySelector('span')!,
    marks = button('log').querySelectorAll('svg')
  let bearing = 0
  aim.onclick = () => {
    g.yaw = bearing
    view.tilt = 0
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
    if (e.code === 'Escape') {
      e.preventDefault()
      return menu.open ? resume() : pause()
    }
    if (menu.open || (e.code === 'Space' && e.target instanceof HTMLButtonElement)) return
    enable()
    if (e.code === 'KeyT') button('turn').click()
    if (e.code === 'KeyR') aim.click()
    keys.add(e.code || e.key)
  })
  addEventListener('keyup', (e) => keys.delete(e.code || e.key))
  canvas.onpointerdown = (e) => {
    if (menu.open) return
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
    if (e.pointerId === stick) {
      const x = e.clientX - sx,
        y = sy - e.clientY,
        range = Math.max(42, Math.hypot(x, y))
      side = Math.abs(x) < 7 ? 0 : x / range
      forward = Math.abs(y) < 7 ? 0 : y / range
      boost = range > 69
      thumb.querySelector('i')!.style.transform = `translate(${side * 32}px,${-forward * 32}px)`
    } else if (e.pointerId === look) {
      g.yaw += (e.clientX - lx) * 0.006
      view.tilt = clamp(view.tilt + (e.clientY - ly) * 0.004, -0.31, 0.7)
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
          thumb.hidden = true
          boost = false
        }
        if (e.pointerId === look) look = -1
      }
  function hud() {
    if (g.stamped && !stamped) {
      stampTrip('mandai-wings')
      stamped = true
    }
    let distance = Infinity,
      next = -1
    birds.forEach((b, i) => {
      const gap = Math.hypot(g.x - b.x, g.z - b.z)
      if (!g.seen.has(i) && gap < distance) {
        distance = gap
        next = i
      }
      marks[i].classList.toggle('seen', g.seen.has(i))
    })
    const summary = `${stamped ? '✓ ' : ''}${g.seen.size}/3 birds · ${g.count} fruit`
    if (tally.textContent !== summary) {
      tally.textContent = summary
      button('log').setAttribute('aria-label', 'Bird log and trail map, ' + summary)
    }
    const bird = birds[next]
    const face = touch ? 'Tap' : 'R'
    const sight = g.sightline(next)
    let target: { x: number; z: number } = sight
    let heading = bird ? `${bird.name} · ${Math.round(distance)} m` : 'Mandai stamped!'
    let hint = sight.cue
    if (g.reverseWon) {
      heading = 'Reverse glide complete'
      hint = 'Keep exploring'
    } else if (!g.moving) hint = touch ? 'Drag up on the left to roll' : '↑ Roll · keep birds in view'
    else if (bird && g.focus[next] > 0) hint = 'Hold the bird in view…'
    else if (bird && sight.perch) hint = `Stop · ${face} to face the perch`
    else if (bird && !hint) hint = `${bird.cue} · ${face} to line up`
    if (g.streetTime < g.until) heading = g.notice
    if (g.streetTime < g.missedUntil) {
      heading = 'Missed the gust'
      hint = 'Back up and centre on the ring'
      target = { x: 6, z: g.missedRing }
    } else if (g.wind) {
      const bank = g.wind > 0 && g.z < -11
      if (bank) heading = 'Bank through pink!'
      if (g.wind < 0) heading = 'Above the canopy!'
      hint = 'Steer left or right'
      target = bank ? { x: 5.15, z: -11 } : { x: 6, z: g.wind > 0 ? -6 : -16 }
    }
    bearing = Math.atan2(target.x - g.x, g.z - target.z)
    arrow.style.transform = `rotate(${bearing - g.yaw}rad)`
    if (title.textContent !== heading) title.textContent = heading
    if (tip.textContent !== hint) tip.textContent = hint
    aim.style.setProperty('--focus', String(next < 0 ? 1 : g.focus[next] / 0.42))
  }
  const key = (...codes: string[]) => +codes.some((k) => keys.has(k))
  function frame(now: number) {
    const dt = clamp((now - last) / 1000, 0, 0.15)
    last = now
    if (!lost && !menu.open) {
      g.yaw += dt * 2 * (key('KeyE') - key('KeyQ'))
      const x = side + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft')
      const y = forward + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown')
      const n = Math.ceil(dt * 90)
      for (let i = 0; i < n; i++) view.step(dt / n, x, y, boost || !!key('ShiftLeft', 'ShiftRight', 'Space'))
      view.update(dt)
      renderer.render(view.scene, view.camera)
      hud()
    }
    raf = requestAnimationFrame(frame)
  }
  function resize() {
    if (lost) return
    view.resize()
    view.update(0)
    renderer.render(view.scene, view.camera)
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
    resize()
    button('resume').focus()
  })
  addEventListener('resize', resize)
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
  frame(performance.now())
}
