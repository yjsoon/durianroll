import { Controller } from '../controller'
import { leaveTrip, stampTrip } from '../day-trips'
import type { Overview, Sky } from '../game'
import { clamp } from '../geo'
import { icon } from '../hud'
import { LiteRenderer } from '../lite'
import { load } from '../map'
import { saves } from '../saves'
import { routeQuota } from '../swarm/trip-quota'
import { best, Recorder, saveBest } from './ghost'
import { clock, delta, LapHud } from './hud'
import { snacks } from './line'
import { Race } from './race'
import { NightScene } from './scene'
import { LapSound } from './sound'
import './night-lap.css'

const flag = `<svg class="chequer" aria-hidden="true" viewBox="0 0 32 32" width="26" height="26" fill="currentColor">
<g transform="rotate(12 16 16)"><path d="M4 4h3v26H4z"/><path d="M7 4H27V19H7z" fill="#fffbea" stroke="currentColor" stroke-width="2"/>
<path d="M7 4h5v5H7zM17 4h5v5h-5zM12 9h5v5h-5zM22 9h5v5h-5zM7 14h5v5H7zM17 14h5v5h-5z"/></g></svg>`
const boostIcon =
  '<svg width="21" height="23" viewBox="0 0 18 24" aria-hidden="true"><path fill="currentColor" d="M8 1h9l-7 9h7L4 24l3-10H1Z"/></svg>'
const keys = 'Steer with A/D or ← →. Brake with S/↓. Space boosts.'
const padTips = 'Steer with the stick or D-pad. B or LT brakes. A or RT boosts.'
const fingerTips = 'Drag sideways to steer. Hold Brake to slow down. Tap Boost when charged.'
const markup = `<main id="nightLap" aria-label="Marina Bay Night Lap">
  <canvas class="readout" aria-hidden="true"></canvas>
  <nav aria-label="Race controls">
    <button class="mute" aria-label="Sound" title="Sound (M)" aria-keyshortcuts="M"></button>
    <button class="pause" aria-label="Pause and settings" title="Pause (Esc)" aria-keyshortcuts="Escape P">${icon('pause')}</button>
  </nav>
  <section class="grid">
    <div class="title"><b>Marina Bay Night Lap</b><span class="objective">Catch the slipstream. Grab snacks. Beat five cars.</span></div>
    <button class="start" aria-keyshortcuts="Enter W ArrowUp">${flag} Start lap <kbd>↵</kbd></button>
  </section>
  <div class="hint"><span></span><b hidden></b></div>
  <div class="stick" hidden><i></i></div>
  <div class="drive" hidden>
    <button class="brake" aria-label="Brake" aria-keyshortcuts="S ArrowDown">Brake</button>
    <button class="boost" aria-label="Boost" aria-keyshortcuts="Space">${boostIcon} Boost</button>
  </div>
  <a class="credit" target="_blank" rel="noopener" href="/map/LAP.txt">© OpenStreetMap contributors</a>
  <output role="status" aria-live="polite"></output>
  <dialog aria-labelledby="lapTitle">
    <div class="strap">Marina Bay <span>·</span> Singapore</div>
    <h1 id="lapTitle">Night Lap</h1>
    <p class="report"></p>
    <div class="finish" hidden>
      <b class="time"></b>
      <div class="record"></div>
      <div class="stats"></div>
      <div class="splits"></div>
    </div>
    <div class="actions">
      <button class="resume primary">Resume</button>
      <button class="again">${icon('replay')} Race again</button>
      <button class="exit">Back to my roll</button>
    </div>
    <div class="lesson">
      <p>Forward is automatic. Steer through trios of snacks and tuck behind cars to charge a burst of speed.</p>
      <p class="input"></p>
      <p class="bestHelp" hidden>The mint durian is your best lap. A minus sign means you’re ahead.</p>
    </div>
    <div class="options">
      <button class="steady">Steady view</button>
      <button class="ghost">Best lap ghost</button>
      <button class="sfx">Sound</button>
    </div>
    <a class="source" target="_blank" rel="noopener" href="/map/LAP.txt">Circuit map and credits</a>
  </dialog>
</main>`

export async function launch() {
  const [overview, skyline] = await Promise.all([
    load<Overview>('overview'),
    load<{ sky: Sky[] }>('sky'),
    document.fonts.ready,
  ])
  let race = new Race(),
    hud = new LapHud(),
    recorder = new Recorder(),
    record = best()
  race.sample = recorder.capture
  const view = new NightScene(
    race,
    overview,
    skyline.sky,
    new URLSearchParams(location.search).has('lite') ? new LiteRenderer() : undefined,
  )
  const { game } = view
  const canvas = view.v.renderer.domElement
  const motion = saves.getItem('sgSteady')
  game.steady =
    motion === null ? !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches : motion === 'on'
  let enabled = saves.getItem('sgSound') !== 'off',
    ghost = saves.getItem('sgLapGhost') !== 'off'
  let touch = !!window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0
  let usingPad = false
  const vibration = saves.getItem('sgRumble') === 'on'
  const sound = new LapSound(),
    pad = new Controller()
  pad.connect()
  const root = document.getElementById('root')!
  // Keep the load screen intact until the scene and timing display both work.
  const panel = document.createElement('div')
  panel.innerHTML = markup
  const el = (name: string) => panel.querySelector<HTMLElement>('.' + name)!
  const button = (name: string) => panel.querySelector<HTMLButtonElement>('button.' + name)!
  const readout = panel.querySelector('canvas')!
  function density() {
    return clamp(
      devicePixelRatio || 1,
      1,
      Math.max(1, Math.min(2, 2160 / innerWidth, Math.sqrt(2600000 / (innerWidth * innerHeight)))),
    )
  }
  readout.width = Math.round(innerWidth * density())
  readout.height = Math.round(innerHeight * density())
  const ctx = readout.getContext('2d')
  if (!ctx) {
    view.dispose()
    throw Error('Race display unavailable')
  }
  const pen = ctx
  const menu = panel.querySelector('dialog')!
  const head = panel.querySelector('h1')!,
    status = panel.querySelector('output')!
  const start = button('start'),
    resume = button('resume'),
    again = button('again'),
    exit = button('exit')
  const audio = button('mute'),
    steady = button('steady'),
    phantom = button('ghost'),
    sfx = button('sfx')
  const grid = el('grid'),
    hint = el('hint'),
    stick = el('stick'),
    grip = stick.querySelector('i')!
  const drive = el('drive'),
    boost = button('boost'),
    brake = button('brake')
  const down = new Set<string>()
  const life = new AbortController(),
    opt = { signal: life.signal }
  let handle = 0,
    last = 0,
    painted = 0,
    frozen = false,
    lost = false
  let pointer = -1,
    braking = -1,
    origin = 0,
    drag = 0,
    steer = 0,
    scale = 1
  let scored = false,
    result = false,
    saved: ReturnType<typeof saveBest> | undefined
  const feedback = () => (usingPad ? padTips : touch ? fingerTips : keys)
  function settings() {
    const hintText = hint.querySelector('span')!
    hintText.textContent = feedback()
    el('input').textContent = feedback()
    const mark = hint.querySelector('b')!
    mark.hidden = !record
    if (record) mark.textContent = 'Best  ' + clock(record.time, true)
    el('bestHelp').hidden = !ghost || !record
    start.querySelector('kbd')!.hidden = touch && !usingPad
    start.querySelector('kbd')!.textContent = usingPad ? 'A' : '↵'
    audio.innerHTML = icon(enabled ? 'sound' : 'mute')
    for (const [b, on] of [
      [audio, enabled],
      [sfx, enabled],
      [steady, game.steady],
      [phantom, ghost],
    ] as const)
      b.setAttribute('aria-pressed', String(on))
  }
  function size() {
    scale = density()
    const w = Math.round(innerWidth * scale),
      h = Math.round(innerHeight * scale)
    if (readout.width !== w) readout.width = w
    if (readout.height !== h) readout.height = h
    pen.setTransform(scale, 0, 0, scale, 0, 0)
  }
  function draw(dt: number) {
    if (lost || document.hidden) return
    const compare = ghost ? record : undefined
    view.update(race, dt, compare)
    view.draw()
    pen.clearRect(0, 0, innerWidth + 1, innerHeight + 1)
    hud.draw(
      pen,
      race,
      innerWidth,
      innerHeight,
      compare,
      touch && !usingPad,
      game.steady,
      usingPad ? 'A / RT' : touch ? 'TAP' : 'SPACE',
    )
    const onGrid = race.phase === 'grid'
    if (grid.hidden === onGrid) grid.hidden = !onGrid
    if (hint.hidden === onGrid) hint.hidden = !onGrid
    const driving = touch && !usingPad && (race.phase === 'lights' || race.phase === 'race')
    if (drive.hidden === driving) drive.hidden = !driving
    if (driving) {
      boost.classList.toggle('charged', race.canBoost)
      boost.classList.toggle('surging', race.surge > 0)
    }
  }

  function resetInput() {
    drag = steer = 0
    down.clear()
    pointer = braking = -1
    stick.hidden = true
    brake.classList.remove('held')
    pad.release()
  }
  function mute() {
    enabled = !enabled
    saves.setItem('sgSound', enabled ? 'on' : 'off')
    if (enabled && !frozen) sound.enable()
    else sound.quiet()
    settings()
  }
  function closeMenu() {
    if (lost) return
    frozen = false
    if (menu.open) menu.close()
    pad.leaveMenu()
    resetInput()
    last = painted = 0
    if (enabled) sound.enable()
    if (race.phase === 'grid') start.focus({ preventScroll: true })
    else canvas.focus({ preventScroll: true })
  }
  function go() {
    if (lost || frozen || race.phase !== 'grid') return
    resetInput()
    canvas.focus({ preventScroll: true })
    last = painted = 0
    if (enabled) sound.enable()
    race.start()
    grid.hidden = true
    status.textContent = 'Watch for lights out.'
  }
  function show() {
    frozen = true
    resetInput()
    sound.quiet()
    head.textContent = lost
      ? 'Restoring graphics…'
      : result
        ? race.rank === 1
          ? 'First across!'
          : 'Lap complete'
        : race.phase === 'grid'
          ? 'Marina Bay Night Lap'
          : 'Race paused'
    el('report').textContent = result
      ? 'Place ' + race.rank + ' of 6 · Night Lap stamp earned'
      : race.phase === 'grid'
        ? '19 turns · Five rivals · One lap'
        : 'Place ' + race.rank + ' of 6   ·   ' + clock(race.elapsed)
    el('finish').hidden = !result
    el('lesson').hidden = result
    resume.disabled = lost
    resume.hidden = result
    resume.textContent = race.phase === 'grid' ? 'Back to grid' : 'Resume'
    again.disabled = lost
    again.hidden = race.phase === 'grid'
    again.classList.toggle('primary', result)
    again.innerHTML = icon('replay') + (result ? ' Race again' : ' Restart lap')
    settings()
    if (!menu.open) menu.showModal()
    menu.scrollTop = 0
    if (!lost) (result ? again : resume).focus({ preventScroll: true })
  }
  function pause() {
    if (lost) return
    if (!frozen) show()
    else if (!result) closeMenu()
  }
  function retry() {
    if (lost) return
    record = best()
    race = new Race()
    hud = new LapHud()
    recorder = new Recorder()
    race.sample = recorder.capture
    result = scored = false
    saved = undefined
    view.reset(race)
    settings()
    closeMenu()
    go()
  }
  function finish() {
    scored = true
    stampTrip('night-lap')
    const lap = recorder.finish(race)
    if (lap) saved = saveBest(lap)
    el('time').textContent = clock(race.elapsed, true)
    const comparison = record ? delta(race.elapsed - record.time) + ' s vs best' : 'First lap'
    el('record').textContent =
      saved === 'saved'
        ? record
          ? 'New best  ·  ' + comparison
          : 'Best lap saved'
        : saved === 'session'
          ? 'Best lap kept until you leave'
          : saved === 'slower'
            ? comparison
            : 'Lap complete'
    el('stats').textContent =
      race.food +
      ' / ' +
      snacks.length +
      ' snacks  ·  ' +
      race.boosted +
      ' boost' +
      (race.boosted === 1 ? '' : 's') +
      '  ·  ' +
      Math.round(race.bestSpeed * 3.6) +
      ' km/h top speed'
    el('splits').innerHTML = race.sectors
      .map(
        (s, i) =>
          '<span>Sector ' + (i + 1) + '<b>' + clock(s - (race.sectors[i - 1] || 0), true) + '</b></span>',
      )
      .join('')
    status.textContent = 'Lap complete, place ' + race.rank + ' of 6, time ' + clock(race.elapsed, true)
    resetInput()
  }
  function controls(dt: number) {
    const has = (a: string, b: string) => down.has(a) || down.has(b)
    const arrows = Number(has('ArrowRight', 'KeyD')) - Number(has('ArrowLeft', 'KeyA'))
    const cross = pad.active ? Number(pad.push(15)) - Number(pad.push(14)) : 0
    const axis = cross || arrows
    const target = pointer >= 0 ? drag : axis || pad.side
    // A brief squeeze brings the steering smoothly to full lock. Releasing
    // the keys settles quickly enough to thread the next row of snacks.
    steer = axis ? steer + clamp(target - steer, -11 * dt, 11 * dt) : target
    return {
      steer,
      brake: braking >= 0 || has('ArrowDown', 'KeyS') || (pad.active && (pad.push(1) || pad.push(6))),
      boost: false,
    }
  }
  function frame(now: number) {
    handle = requestAnimationFrame(frame)
    let dt = last ? clamp((now - last) / 1000, 0, 1) : 0
    last = now
    if (document.hidden) return
    pad.poll()
    if (routeQuota(pad, dt) || lost) return
    if (pad.active && !usingPad) {
      usingPad = true
      settings()
    }
    if (pad.dropped) {
      usingPad = false
      settings()
      if (!frozen && race.phase !== 'grid') show()
      return
    }
    if (pad.edge(9)) {
      pause()
      return
    }
    if (frozen) {
      if (pad.connected) {
        if (pad.edge(1) && !result) closeMenu()
        else pad.menu(menu, dt)
      }
      return
    }
    if (pad.edge(0) || pad.edge(7)) {
      if (race.phase === 'grid') {
        go()
        dt = 0
      } else race.requestBoost()
    }
    const before = game.lastHit,
      count = game.count
    race.advance(dt, controls(dt))
    for (const e of race.events) {
      hud.event(e, race)
      sound.event(e)
      view.accept(e)
      if (e.event === 'go') status.textContent = 'Go!'
      if (e.event === 'full') status.textContent = 'Boost ready'
      if (e.event === 'burst') status.textContent = 'Boost!'
      if (e.event === 'pass') status.textContent = 'Place ' + e.rank + ' of 6'
      if (e.event === 'split' && e.sector < 2)
        status.textContent = 'Sector ' + (e.sector + 1) + ', ' + clock(e.clock)
    }
    race.events.length = 0
    if (race.finishTime && !scored) finish()
    sound.update(race)
    // The crowd, flags and skyline on the grid need no more than 24 fps.
    if (race.phase === 'grid' && painted && now - painted < 1000 / 24) return
    draw(painted ? Math.min((now - painted) * 0.001, 1) : 0)
    painted = now
    if (vibration && pad.capable && !game.steady && !scored) pad.feedback(game, before, count)
    if (race.parade >= 3.1) {
      result = true
      show()
    }
  }

  start.onpointerdown = input
  start.onclick = go
  resume.onclick = closeMenu
  again.onclick = retry
  button('pause').onclick = pause
  exit.onclick = () => leaveTrip()
  audio.onclick = () => {
    mute()
    audio.blur()
  }
  sfx.onclick = mute
  steady.onclick = () => {
    game.steady = !game.steady
    saves.setItem('sgSteady', game.steady ? 'on' : 'off')
    settings()
    draw(0)
  }
  phantom.onclick = () => {
    ghost = !ghost
    saves.setItem('sgLapGhost', ghost ? 'on' : 'off')
    settings()
    draw(0)
  }
  menu.oncancel = (e) => {
    e.preventDefault()
    if (!result) closeMenu()
  }
  function press(e: KeyboardEvent) {
    if (lost || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return
    if (
      usingPad ||
      (touch && ['KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].includes(e.code))
    ) {
      touch = false
      usingPad = false
      settings()
    }
    const code = e.code
    if (code === 'Escape' || code === 'KeyP' || code === 'KeyM') {
      e.preventDefault()
      if (!e.repeat) {
        if (code === 'KeyM') mute()
        else pause()
      }
      return
    }
    if (frozen) return
    if ((code === 'Space' || code === 'Enter') && (e.target as HTMLElement | null)?.closest?.('button,a'))
      return
    if (
      ![
        'ArrowLeft',
        'ArrowRight',
        'ArrowDown',
        'KeyA',
        'KeyS',
        'KeyD',
        'KeyW',
        'ArrowUp',
        'Enter',
        'Space',
      ].includes(code)
    )
      return
    e.preventDefault()
    if (e.repeat) return
    if (
      race.phase === 'grid' &&
      (code === 'Enter' || code === 'KeyW' || code === 'ArrowUp' || code === 'Space')
    )
      go()
    else if (code === 'Space') race.requestBoost()
    down.add(code)
  }
  window.addEventListener('keydown', press, opt)
  window.addEventListener('keyup', (e) => down.delete(e.code), opt)
  function input(e: PointerEvent) {
    const finger = e.pointerType === 'touch' || e.pointerType === 'pen'
    if (!usingPad && touch === finger) return
    touch = finger
    usingPad = false
    settings()
  }
  function capture(e: PointerEvent) {
    const target = e.currentTarget as HTMLElement
    target.setPointerCapture?.(e.pointerId)
    e.preventDefault()
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (frozen || e.button !== 0 || pointer >= 0 || scored) return
      input(e)
      if (race.phase === 'grid') return
      capture(e)
      pointer = e.pointerId
      drag = 0
      origin = e.clientX
      grip.style.transform = ''
      stick.style.left = clamp(origin, 55, innerWidth - 55) + 'px'
      stick.style.top = clamp(e.clientY, 65, innerHeight - 50) + 'px'
      stick.hidden = false
      if (enabled) sound.enable()
    },
    opt,
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId !== pointer) return
      const radius = clamp(innerWidth * 0.115, 39, 70)
      const x = e.clientX
      origin = clamp(origin, x - radius, x + radius)
      const offset = x - origin
      drag = Math.sign(offset) * clamp((Math.abs(offset) - 3) / (radius - 3), 0, 1)
      grip.style.transform = 'translateX(' + drag * 34 + 'px)'
    },
    opt,
  )
  brake.onpointerdown = (e) => {
    if (frozen || e.button !== 0 || braking >= 0) return
    capture(e)
    braking = e.pointerId
    brake.classList.add('held')
  }
  boost.onpointerdown = (e) => {
    if (frozen || e.button !== 0) return
    capture(e)
    race.requestBoost()
  }
  boost.onclick = (e) => {
    if (!e.detail && !frozen) race.requestBoost()
  }
  for (const key of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    const release = (e: PointerEvent) => {
      if (e.pointerId === pointer) {
        pointer = -1
        drag = 0
        stick.hidden = true
      }
      if (e.pointerId === braking) {
        braking = -1
        brake.classList.remove('held')
      }
    }
    window.addEventListener(key, release, opt)
  }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opt)
  const background = () => {
    if (!frozen && race.phase !== 'grid') show()
    else {
      resetInput()
      sound.quiet()
    }
  }
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) background()
      else {
        painted = last = 0
        draw(0)
      }
    },
    opt,
  )
  window.addEventListener('blur', background, opt)
  window.addEventListener(
    'resize',
    () => {
      size()
      draw(0)
    },
    opt,
  )
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault()
      lost = true
      view.release()
      show()
    },
    opt,
  )
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      lost = false
      view.v.resize()
      size()
      draw(0)
      show()
    },
    opt,
  )
  window.addEventListener(
    'pagehide',
    (e) => {
      if (e.persisted) {
        background()
        return
      }
      cancelAnimationFrame(handle)
      life.abort()
      sound.dispose()
      view.dispose()
    },
    opt,
  )
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', 'Marina Bay street circuit. Drag sideways to steer.')
  document.title = 'Marina Bay Night Lap · Durian Roll'
  settings()
  size()
  try {
    draw(0)
  } catch (e) {
    life.abort()
    sound.dispose()
    view.dispose()
    throw e
  }
  root.replaceChildren(panel)
  handle = requestAnimationFrame(frame)
}
