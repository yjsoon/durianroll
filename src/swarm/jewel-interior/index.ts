import { Controller, Turn } from '../../controller'
import { clamp } from '../../geo'
import { leaveTrip, stampTrip } from '../../day-trips'
import { routeQuota } from '../trip-quota'
import { saves } from '../../saves'
import type { View } from '../../view'
import { Interior } from './scene'
import { ambience } from './sound'
import { trainX, type Jewel } from './trip'
import './jewel.css'
import '../trip-insets/trips.css'

// These hints follow the player, not a checklist. Rolling straight past a
// challenge never requires going back to it before the next one appears.
function guidance(trip: Jewel): [string, number, number] {
  const { game: g } = trip,
    { x, z } = g
  if (z > 77) {
    if (x > 8 && z > 91) return ['Taxis · Exit to T3', 12, 95]
    if (g.d < 1.24) return ['Roll up tarts & tags to reach 1.24 m', 0, 80]
    for (const side of [-1, 1])
      if (!trip.matched.has(side)) {
        const gold = trip.items.find((t) => t.kind === 'gold' && t.belt === side)!
        return [`Gold case · Belt ${side < 0 ? 41 : 42}`, gold.x, gold.z]
      }
  }
  if (z > 56) return ['Jewel · Up the ramp', 0, 56]
  if (z > 30) return ['Straight to the falls or right for orchids', 0, 26]
  if (Math.hypot(x - 9, z - 3) < 2.3 && !trip.goals.has('train')) {
    const seconds = Math.ceil(((116 - trainX(g.streetTime)) % 112) / 8)
    return [
      Math.cos(g.yaw) < 0.8 ? 'Turn to face the train ↑' : `Look up · Skytrain in ${seconds}s`,
      x,
      z - 1,
    ]
  }
  if (Math.hypot(x, z) > 21 && !trip.goals.has('orchids')) {
    const flower = trip.items.find((t) => t.kind === 'orchid' && !g.taken.has(t.id))!
    return [`Orchids ${trip.orchids}/3 · Follow the upper rim`, flower.x, flower.z]
  }
  if (!trip.goals.has('train')) return ['Watch the Skytrain from the blue circle', 9, 3]
  return ['Changi exit · Up the slope', 29, 0]
}

export async function play(view: View) {
  const { game: g, renderer } = view,
    canvas = renderer.domElement
  canvas.tabIndex = -1
  const splash = document.getElementById('splash')!,
    tip = document.getElementById('firstTip')!
  document.getElementById('loadtext')!.textContent = 'Jewel after landing'
  tip.textContent = 'Follow the tarts to baggage claim. Pick up things at a quarter of your size.'
  await document.fonts.ready
  const scene = new Interior(view),
    { trip } = scene
  const hud = document.createElement('div')
  hud.id = 'jewel'
  hud.innerHTML = `
    <div class="ticket"><img src="/durian.svg" alt=""><div><strong></strong><small></small></div></div>
    <div class="route"><b></b><div><i>↑</i><span></span></div></div>
    <div class="controls"><button class="audio" aria-label="Toggle sound"></button>
      <button class="pause" aria-label="Pause Jewel" aria-keyshortcuts="Escape">Ⅱ</button></div>
    <output></output><div class="help"></div><div class="thumb" hidden><i></i></div>
    <a class="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>
    <dialog aria-label="Jewel after landing"><h2>Jewel after landing</h2>
      <p aria-live="polite"></p><ol><li>Catch a gold bag on each belt.</li><li>Collect three orchids on the upper rim.</li>
      <li>Stop on the blue circle and face the Skytrain.</li></ol>
      <small>All three earn the Jewel stamp in Day trips. You can leave at any time.</small>
      <button class="primary">Resume</button><button class="exit">Exit to Changi with my finds</button>
      <button class="steady"></button><button class="back">Back to my saved roll</button>
      <small>WASD / arrows to roll · Shift or Space to boost · Hold B to flick · Q/E to turn · T to reverse view · R to reset · +/− to zoom</small>
      <small>Drag on the left to roll and farther to boost. Drag on the right to look, hold to flick or double-tap to turn.</small></dialog>`
  const find = (selector: string) => hud.querySelector<HTMLElement>(selector)!
  const menu = hud.querySelector('dialog')!,
    thumb = find('.thumb'),
    help = find('.help')
  const size = find('strong'),
    tally = find('.ticket small'),
    area = find('.route b'),
    arrow = find('.route i')
  const hint = find('.route span'),
    notice = find('output'),
    audio = find('.audio')
  const keys = new Set<string>(),
    pad = new Controller(),
    turn = new Turn()
  const events = new AbortController(),
    { signal } = events
  let sound = saves.getItem('sgSound') !== 'off',
    bed: ReturnType<typeof ambience> | undefined
  const steady = saves.getItem('sgSteady')
  g.steady =
    steady === null ? !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches : steady === 'on'
  view.homeYaw = 0
  let move = -1,
    look = -1,
    ox = 0,
    oy = 0,
    lx = 0,
    ly = 0,
    side = 0,
    forward = 0,
    boost = false
  let press = -1,
    tap = -1,
    tapX = 0,
    tapY = 0,
    lost = false,
    last = 0,
    slow = 0,
    lastInput = -Infinity,
    complete = false
  const enable = () => {
    if (!sound || !window.AudioContext) return
    try {
      bed ??= ambience(trip)
      void bed.enable().catch(() => {})
    } catch {
      /* Audio can be denied in embedded browsers. */
    }
  }
  function setSound() {
    audio.textContent = sound ? '♫' : '×♪'
    audio.setAttribute('aria-pressed', String(sound))
    bed?.update(sound)
  }
  function pause(on: boolean) {
    if (lost && !on) return
    keys.clear()
    move = look = press = tap = -1
    side = forward = 0
    boost = false
    thumb.hidden = true
    turn.cancel()
    g.flick.cancel()
    pad.release()
    trip.paused = on
    bed?.update(sound)
    if (on) {
      for (const btn of menu.querySelectorAll<HTMLButtonElement>('.primary, .exit, .steady'))
        btn.disabled = lost
      find('dialog p').textContent = lost
        ? 'Waiting for graphics to recover. Your trip is paused. You can also go back to your saved roll.'
        : `${trip.goals.size}/3 stamps · ${g.count} finds · ${g.points} points`
      hud
        .querySelectorAll('li')
        .forEach((el, i) =>
          el.classList.toggle(
            'done',
            [trip.goals.has('cases'), trip.goals.has('orchids'), trip.goals.has('train')][i],
          ),
        )
      find('.steady').textContent = g.steady ? 'Enable boost camera' : 'Use steady camera'
      if (!menu.open) menu.showModal()
    } else {
      menu.close()
      pad.leaveMenu()
      last = performance.now()
      canvas.focus({ preventScroll: true })
    }
  }
  const write = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text
  }
  function update() {
    const { x, z, d } = g
    write(size, d < 1 ? `${Math.round(d * 100)} cm` : `${d.toFixed(2)} m`)
    write(tally, `${g.count} finds · ${trip.goals.size}/3 ★`)
    write(
      area,
      z > 72
        ? 'T3  /  Arrivals'
        : z > 30
          ? 'Link bridge'
          : Math.hypot(x, z) < 12
            ? 'Rain Vortex'
            : 'Forest Valley',
    )
    const [text, tx, tz] = guidance(trip)
    write(hint, text)
    arrow.style.transform = `rotate(${Math.atan2(tx - x, z - tz) - g.yaw}rad)`
    write(
      notice,
      g.flick.drawing
        ? `Flick ${Math.round(g.flick.fill * 100)}%`
        : g.streetTime < trip.until
          ? trip.notice
          : '',
    )
    if (!complete && trip.goals.size === 3) {
      stampTrip('jewel-interior')
      complete = true
    }
    if (Math.hypot(g.vx, g.vz) > 0.1) lastInput = g.streetTime
    write(
      help,
      notice.textContent || g.streetTime - lastInput < 8 || trip.goals.has('train')
        ? ''
        : pad.active
          ? 'Left stick to roll · Right to look'
          : window.matchMedia?.('(pointer: coarse)').matches
            ? 'Roll on the left · Look on the right'
            : 'WASD to roll · Shift to boost · Drag to look',
    )
    bed?.update(sound)
  }
  audio.onclick = () => {
    sound = !sound
    saves.setItem('sgSound', sound ? 'on' : 'off')
    enable()
    setSound()
  }
  find('.pause').onclick = () => pause(true)
  find('.primary').onclick = () => pause(false)
  find('.exit').onclick = () => {
    if (!lost) trip.departed = true
  }
  find('.back').onclick = () => leaveTrip()
  find('.steady').onclick = () => {
    if (lost) return
    g.steady = !g.steady
    saves.setItem('sgSteady', g.steady ? 'on' : 'off')
    pause(false)
  }
  menu.oncancel = (e) => {
    e.preventDefault()
    pause(false)
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (lost || e.ctrlKey || e.altKey || e.metaKey) return
      enable()
      if (!e.repeat && e.code === 'Escape') {
        e.preventDefault()
        pause(!trip.paused)
        return
      }
      if (trip.paused || (e.target instanceof HTMLButtonElement && e.code === 'Space')) return
      if (e.code === 'KeyR') {
        turn.cancel()
        view.centreCamera()
      }
      if (e.code === 'KeyT' && !e.repeat) turn.start(!keys.has('KeyQ'))
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
      keys.add(e.code)
    },
    { signal },
  )
  window.addEventListener('keyup', (e) => keys.delete(e.code), { signal })
  window.addEventListener('blur', () => pause(true), { signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) pause(true)
    },
    { signal },
  )
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault()
      lost = true
      pause(true)
    },
    { signal },
  )
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      lost = false
      pause(true)
      pad.leaveMenu()
      find('.primary').focus({ preventScroll: true })
      scene.draw(0)
    },
    { signal },
  )
  window.addEventListener(
    'resize',
    () => {
      if (trip.paused && !lost) scene.draw(0)
    },
    { signal },
  )
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (trip.paused || lost) return
      view.zoom = clamp(view.zoom + e.deltaY * 0.001, 0.66, 2.15)
    },
    { signal },
  )
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (trip.paused) return
      enable()
      canvas.setPointerCapture(e.pointerId)
      if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.55) {
        if (move >= 0) return
        tap = -1
        move = e.pointerId
        ox = e.clientX
        oy = e.clientY
        thumb.style.left = `${ox}px`
        thumb.style.top = `${oy}px`
        find('.thumb i').style.transform = ''
        thumb.hidden = false
        if (press < 0.235) press = -1
      } else if (look < 0) {
        look = e.pointerId
        lx = e.clientX
        ly = e.clientY
        press = e.pointerType === 'touch' && move < 0 ? 0 : -1
      }
    },
    { signal },
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId === move) {
        const a = e.clientX - ox,
          b = oy - e.clientY,
          mag = Math.max(42, Math.hypot(a, b))
        side = a / mag
        forward = b / mag
        boost = mag > 110
        find('.thumb i').style.transform = `translate(${side * 38}px,${-forward * 38}px)`
      } else if (e.pointerId === look) {
        if (press >= 0 && press < 0.235) {
          if (Math.hypot(e.clientX - lx, e.clientY - ly) < 8) return
          press = -1
        }
        g.yaw += (e.clientX - lx) * 0.006
        view.tilt = clamp(view.tilt + (e.clientY - ly) * 0.004, -0.46, 0.74)
        lx = e.clientX
        ly = e.clientY
      }
    },
    { signal },
  )
  canvas.addEventListener(
    'pointercancel',
    () => {
      tap = press = -1
      g.flick.cancel()
    },
    { signal },
  )
  canvas.addEventListener(
    'lostpointercapture',
    (e) => {
      if (e.pointerId === move) {
        move = -1
        side = forward = 0
        boost = false
        thumb.hidden = true
      }
      if (e.pointerId === look) {
        if (press >= 0 && press < 0.19 && move === -1 && !trip.paused) {
          if (g.streetTime - tap <= 0.33 && Math.hypot(lx - tapX, ly - tapY) < 42) {
            turn.start()
            tap = -1
          } else {
            tap = g.streetTime
            tapX = lx
            tapY = ly
          }
        } else tap = -1
        look = press = -1
      }
    },
    { signal },
  )
  const key = (...codes: string[]) => Number(codes.some((k) => keys.has(k)))
  setSound()
  update()
  scene.draw(0)
  document.body.append(hud)
  splash.hidden = true
  await new Promise<void>((resolve) => {
    function frame(now: number) {
      const dt = clamp((now - last) / 1000, 0, 0.1)
      last = now
      if (trip.departed && !lost) return resolve()
      try {
        if (navigator.getGamepads) pad.read(navigator.getGamepads())
      } catch {
        pad.read([])
      }
      if (routeQuota(pad, dt)) {
        requestAnimationFrame(frame)
        return
      }
      if (pad.edge(9) || pad.dropped) pause(pad.dropped || !trip.paused)
      if (trip.paused) {
        if (pad.edge(1)) pause(false)
        else if (pad.connected) pad.menu(menu, dt)
      } else if (!lost) {
        // The street's adaptive loop isn't running yet. Only lower the
        // backing resolution after sustained misses, never on a single stall.
        slow = dt > 1 / 26 ? slow + 1 : 0
        const ratio = renderer.getPixelRatio()
        if (slow >= 12 && ratio > 0.64) {
          renderer.setPixelRatio(Math.max(0.64, ratio * 0.72))
          slow = 0
        }
        if (pad.edge(1)) turn.start()
        if (pad.edge(11)) view.centreCamera()
        g.yaw += (key('KeyE') - key('KeyQ') + pad.yaw * 1.27) * dt * 2 + turn.advance(dt, g.steady)
        view.tilt = clamp(view.tilt + pad.pitch * dt * 1.54, -0.46, 0.74)
        view.zoom = clamp(view.zoom + (pad.zoom + key('Minus') - key('Equal')) * dt, 0.66, 2.15)
        if (press >= 0) press += dt
        g.flick.held = keys.has('KeyB') || pad.wind || press >= 0.235
        scene.step(
          dt,
          side + pad.side + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'),
          forward + pad.forward + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown'),
          boost || pad.boost || !!key('ShiftLeft', 'ShiftRight', 'Space'),
        )
        scene.draw(dt)
        update()
      }
      requestAnimationFrame(frame)
    }
    last = performance.now()
    requestAnimationFrame(frame)
  })
  if (trip.goals.size === 3 && !complete) stampTrip('jewel-interior')
  events.abort()
  void bed?.close().catch(() => {})
  if (menu.open) menu.close()
  hud.remove()
  scene.dispose()
  view.resize()
  document.getElementById('loadtext')!.textContent = 'Opening Changi Airport…'
  tip.textContent = `${g.count} finds aboard · This untimed outing keeps your saved roll separate.`
  splash.hidden = false
}
