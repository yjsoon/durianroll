import { saves, session, savedObject } from './saves'
import { Game, trials, type Overview, type Sky } from './game'
import { Hud, setup, el } from './hud'
import { View } from './view'
import { load, IslandMap } from './map'
import { clamp } from './geo'
import { heading } from './market'
setup()
async function launch() {
  const game = new Game()
  const trial = new URLSearchParams(location.search).get('trial') ?? session.getItem('sgTrial')
  if (trial !== null) game.trial = trials[Number(trial)]
  const guide = savedObject('sgGuide') || {}
  const view = new View(game)
  const [data, { sky }] = await Promise.all([
    load<Overview>('overview'),
    load<{ sky: Sky[] }>('sky'),
    document.fonts.ready,
  ])
  const map = new IslandMap(view.scene, game, data, sky)
  view.map = map
  await map.init()
  const save = () => {
    saves.setItem('sgGuide', JSON.stringify(guide))
    if (game.won) {
      saves.removeItem('sgSave')
      return
    }
    if (game.trial || !game.moving) return
    const { x, z, d, bank, yaw, count, elapsed, landmarks, sea, collectedIslands, taken } = game
    const history = [...taken]
      .filter(
        (id) =>
          id[0] === 'b' ||
          id[0] === 'L' ||
          id[0] === 'i' ||
          id === '71' ||
          id === '58' ||
          id === 'market' ||
          (!sea && d < 180),
      )
      .slice(-160000)
    saves.setItem(
      'sgSave',
      JSON.stringify({
        x,
        z,
        d,
        bank,
        yaw,
        count,
        elapsed,
        landmarks,
        sea,
        collectedIslands,
        taken: history,
        rotation: view.shell.quaternion.toArray(),
        sticky: view.stickers.map((o) => ({
          item: o.userData.item,
          p: o.position.toArray(),
          q: o.quaternion.toArray(),
          d: o.userData.d,
          s: o.userData.original,
        })),
      }),
    )
  }
  let changing = false
  const restart = (mode?: number) => {
    if (changing) return
    changing = true
    if (mode === undefined) {
      if (!game.trial) saves.removeItem('sgSave')
      session.removeItem('sgTrial')
    } else {
      save()
      session.setItem('sgTrial', String(mode))
    }
    const url = new URL(location.href)
    if (mode === undefined) url.searchParams.delete('trial')
    else url.searchParams.set('trial', String(mode))
    location.replace(url.href)
  }
  const hud = new Hud(game, map, restart)
  game.pickup = (t) => {
    guide[t.name] = true
    view.attach(t)
    hud.picked(t)
    if (t.k === -3) save()
  }
  const restored = savedObject('sgSave')
  if (restored && Array.isArray(restored.taken) && Number.isFinite(restored.d) && !game.trial) {
    const state = restored
    Object.assign(game, state, { taken: new Set<string>(state.taken), moving: true })
    view.d = game.visual
    await map.request(Math.floor(game.x / 2048) + '_' + Math.floor(game.z / 2048))
    map.dirty = true
    if (state.rotation && state.sticky) {
      view.shell.quaternion.fromArray(state.rotation)
      for (const saved of state.sticky) {
        view.last = -1
        view.attach({ ...saved.item, x: game.x, z: game.z })
        const o = view.stickers.at(-1)!
        o.position.fromArray(saved.p)
        o.quaternion.fromArray(saved.q)
        o.userData.d = saved.d
        o.userData.original = saved.s
      }
      for (const p of view.particles) p.mesh.removeFromParent()
      view.particles = []
      view.pop = 0
    } else
      for (const id of state.taken.slice(-30)) {
        const it = [...map.startup, ...game.special].find((i) => i.id === id)
        if (it && it.s >= game.visual * 0.03) view.attach(it)
      }
    hud.notify('Welcome back to ' + (game.sea ? 'the islands!' : 'Singapore!'))
  }
  if (game.trial) hud.notify(game.trial.title + ' · Roll to start!')
  const keys = new Set<string>(),
    canvas = view.renderer.domElement
  let touchBoost = false,
    move: number | undefined,
    look: number | undefined,
    originX = 0,
    originY = 0,
    lx = 0,
    ly = 0,
    side = 0,
    forward = 0
  const clear = () => {
    keys.clear()
    move = look = undefined
    touchBoost = false
    side = forward = 0
    el('stick').hidden = true
  }
  const pause = () => {
    clear()
    hud.show('pause')
  }
  const toggle = (s: string) => {
    if (hud.paused) hud.close()
    else {
      clear()
      hud.show(s)
    }
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Escape') {
      if (!hud.paused) {
        e.preventDefault()
        pause()
      }
      return
    }
    if (!e.repeat && e.code === 'KeyM') {
      toggle('map')
      return
    }
    if (!e.repeat && e.code === 'KeyC') {
      toggle('book')
      return
    }
    if (hud.paused) return
    hud.enable()
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
    keys.add(e.code)
    if (e.code === 'KeyR') {
      game.yaw = heading
      view.zoom = 1
      view.tilt = 0
    }
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('pointerdown', () => hud.enable())
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    if (hud.paused) return
    canvas.setPointerCapture(e.pointerId)
    if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.55) {
      move = e.pointerId
      originX = e.clientX
      originY = e.clientY
      const stick = el('stick')
      stick.hidden = false
      stick.style.left = originX + 'px'
      stick.style.top = originY + 'px'
      stick.firstElementChild!.setAttribute('style', '')
    } else {
      look = e.pointerId
      lx = e.clientX
      ly = e.clientY
    }
  }
  canvas.onpointermove = (e) => {
    if (hud.paused) return
    if (move === e.pointerId) {
      const dx = e.clientX - originX,
        dy = e.clientY - originY,
        dist = Math.max(42, Math.hypot(dx, dy))
      side = dx / dist
      forward = -dy / dist
      touchBoost = dist > 110
      el('stick').firstElementChild!.setAttribute(
        'style',
        'transform:translate(' + side * 38 + 'px,' + -forward * 38 + 'px)',
      )
    }
    if (look === e.pointerId) {
      game.yaw += (e.clientX - lx) * 0.006
      view.tilt = clamp(view.tilt + (e.clientY - ly) * 0.004, -0.11, 0.74)
      lx = e.clientX
      ly = e.clientY
    }
  }
  canvas.onlostpointercapture = (e) => {
    if (move === e.pointerId) {
      move = undefined
      touchBoost = false
      side = forward = 0
      el('stick').hidden = true
    }
    if (look === e.pointerId) look = undefined
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    view.zoom = clamp(view.zoom * Math.exp(e.deltaY * 0.001), 0.66, 2.15)
  }
  addEventListener('blur', clear)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clear()
      if (!hud.paused && game.moving) pause()
      if (!changing) save()
    }
  })
  addEventListener('pagehide', () => {
    if (!changing) save()
  })
  const key = (...names: string[]) => Number(names.some((n) => keys.has(n)))
  let then = performance.now(),
    t = 0,
    lastSave = 0
  function frame(now: number) {
    const dt = Math.max(0, Math.min(0.12, (now - then) / 1000))
    then = now
    if (!hud.paused) {
      t += dt
      const a = side + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft')
      const b = forward + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown')
      game.yaw += (key('KeyE') - key('KeyQ')) * dt * 2
      view.zoom = clamp(view.zoom + dt * (key('Minus') - key('Equal')), 0.66, 2.15)
      const x = game.x,
        z = game.z,
        n = Math.ceil(dt * 90)
      for (let i = 0; i < n; i++)
        game.step(dt / n, a, b, touchBoost || !!key('ShiftLeft', 'ShiftRight', 'Space'))
      view.roll(game.x - x, game.z - z)
      view.draw(dt, t)
      hud.update(t)
      if (game.elapsed - lastSave > 6) {
        save()
        lastSave = game.elapsed
      }
    } else clear()
    requestAnimationFrame(frame)
  }
  hud.update(0)
  view.draw(0, 0)
  el('splash').hidden = true
  el('hud').hidden = false
  requestAnimationFrame(frame)
}
launch().catch((e) => {
  console.error(e)
  el('loadtext').textContent = String(e).includes('WebGL')
    ? 'Enable WebGL 2 in your browser to start rolling.'
    : 'Couldn’t load Singapore. Refresh to try again.'
})
