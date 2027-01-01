import { stampTrip } from '../../day-trips'
import { mixer } from '../../audio'
import type { Game } from '../../game'
import type { View } from '../../view'
import type { Hud } from '../../hud'
import type { Pile } from '../../cargo-draw'
import { Interior } from './interior'
import { Route, clearance, start } from './route'
import './station.css'

export { Route, start }

const notes = {
  gate: [932, 1397],
  lift: [440, 660],
  arrival: [784, 659, 523],
  closing: [1175, 1175, 1175],
  run: [146, 196, 220, 293],
  win: [523, 659, 784, 1047],
  miss: [220, 165],
}

function guide(g: Game, r: Route) {
  const to = r.reverse ? 'NS22' : 'TE14'
  const arrowFor = (heading: number) => '↑↗→↘↓↙←↖'[Math.round(((heading - g.yaw) * 4) / Math.PI) & 7]
  const ahead = arrowFor(r.reverse ? Math.PI : 0)
  if (!r.inside) {
    if (g.d > clearance || g.taken.has('mE:NS22:7')) return 'Too big for the gates · Pause to start over'
    if (r.distance(g) > 6) return `Exit 7 · ${Math.round(r.distance(g))} m to Orchard Turn`
    if (r.completed) return 'Round trip complete! Turn around for the other line'
    if (Math.cos(g.yaw - start.yaw) < -0.65) return 'Turn around for Exit 7 · Roll back to enter'
    return window.matchMedia?.('(pointer: coarse)').matches
      ? 'Roll on the left · Look on the right'
      : 'Roll ahead with W · Shift to boost'
  }
  if (r.lift) return 'Lift moving · Roll straight out at the chime'
  const side = r.s < 67 ? 'NS22' : 'TE14'
  const u = r.reverse ? 134 - r.s : r.s
  const onTrain = r.ride
  if (onTrain)
    return `${onTrain.line.code}  →  ${r.away ? 'Orchard' : onTrain.stop.next}  ·  ${Math.ceil(r.duration - r.travel)} s`
  if (r.away || Math.abs(r.s - (r.s < 67 ? 41 : 93)) < 8.95) {
    const right = Math.abs(g.x) < 0.8 ? !r.reverse : g.x > 0
    const t = r.away || r.services[(r.s < 67 ? 0 : 2) + Number(right)]
    const boarded = g.x * t.side > t.edge
    const arrow = arrowFor((t.side * Math.PI) / 2)
    const out = arrowFor((-t.side * Math.PI) / 2)
    const racing = u > 84 && !r.raced && r.raceEnd > r.time
    if (!r.away && r.rides && boarded && !racing) return `Orchard · Roll out ${out} through the doors`
    if (!r.away && r.rides && (!r.rush || u < 52 || r.raced || r.time > r.raceEnd))
      return u < 52 ? `Centre lane ${ahead}  Transfer to ${to}` : `Centre lane ${ahead}  Exit 7 to ION`
    const left = t.dwell - t.phase
    const clock = t.holding
      ? 'Door held'
      : left <= 0
        ? `Arrives in ${Math.ceil(t.period - t.phase)} s`
        : left < 1
          ? 'Closing'
          : `Doors ${Math.floor(left)} s`
    if (boarded) return `${r.away ? 'Stay for Orchard' : t.stop.next} · ${clock}`
    return `${arrow} ${t.letter}  ${r.away ? 'Return train' : 'Board to ' + t.stop.next} · ${clock}`
  }
  if (u < 18) return `${side} · Follow yellow to tap in`
  if (u < 32) return 'Ride a train · Take the stairs or lift'
  if (u < 84) {
    if (r.rush && r.raceEnd > r.time)
      return `Race to ${to} · ${r.reverse ? 'A' : 'C'} departs in ${Math.ceil(r.raceEnd - r.time)} s`
    return `Transfer ${ahead}  ${to}  ·  Follow yellow`
  }
  if (!r.rides) return `Still need a ride · Turn back to ${to}`
  return u < 116 ? `Tap out ${ahead}  Exit 7` : `Street ${ahead}  ION Orchard`
}

export function mount(g: Game, v: View, hud: Hud, r: Route, pile?: Pile) {
  const bar = document.getElementById('hud')!
  bar.classList.add('orchard')
  const panel = document.createElement('section')
  panel.id = 'orchard'
  panel.innerHTML = `<div class="stop"><strong></strong><b></b><span></span></div>
    <div class="notice" role="status"></div><div class="next"></div>
    <div class="options"><button title="Swap starting line"></button><button>Rush hour</button></div>
    <button class="orient" aria-label="Face along the route" title="Reset view (R)">↑</button>`
  bar.append(panel)
  const [swap, rush, orient] = Array.from(panel.querySelectorAll('button'))
  const options = panel.querySelector<HTMLElement>('.options')!
  swap.onclick = () => {
    r.reverse = !r.reverse
    swap.blur()
  }
  rush.onclick = () => {
    r.rush = !r.rush
    rush.blur()
  }
  // A tap straight after dragging the camera may finish without a synthetic click.
  orient.onpointerdown = () => v.centreCamera()
  orient.onclick = (e) => {
    if (e.detail === 0) v.centreCamera()
    orient.blur()
  }
  const code = panel.querySelector('strong')!,
    title = panel.querySelector('b')!,
    stats = panel.querySelector('span')!
  const next = panel.querySelector<HTMLElement>('.next')!,
    notice = panel.querySelector<HTMLElement>('.notice')!
  r.sound = (key) => {
    const ctx = hud.ctx,
      out = !hud.paused && mixer.voice('cue', notes[key].length * 0.105 + 0.12)
    if (!ctx || !out) return
    notes[key].forEach((f, i) => {
      const tone = ctx.createOscillator(),
        gain = ctx.createGain(),
        at = ctx.currentTime + i * 0.105
      tone.type = key === 'run' ? 'triangle' : 'sine'
      tone.frequency.value = f
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(0.053, at + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.21)
      tone.connect(gain).connect(out)
      tone.start(at)
      tone.stop(at + 0.22)
    })
  }
  let underground = false,
    interior: Interior | undefined,
    last = -1,
    returned = -3
  return {
    frame(dt: number, time: number, realFrame: number) {
      if (underground !== r.inside) {
        underground = r.inside
        if (underground) {
          interior ??= new Interior(r)
          hud.ambient?.quiet()
        }
        const scene = underground ? interior!.scene : v.scene
        scene.add(v.shell, v.shadow, v.sparks.mesh, v.ride.burst)
        const q = v.shell.quaternion.clone()
        v.arrive()
        v.shell.quaternion.copy(q)
        if (!underground) {
          returned = time
          if (r.completed) stampTrip('orchard-underground')
        }
        last = -1
      }
      if (underground) interior!.draw(v, r, dt, time, pile)
      else {
        v.draw(dt, time, realFrame)
        hud.update(time)
      }
      if (time - last < 0.08 && dt > 0) return
      last = time
      const s = Math.min(r.s, 134 - r.s),
        link = s >= 53,
        line = r.s < 67 ? 'NS22' : 'TE14'
      const platform = s >= 32 && s <= 50
      const tag = !underground ? '7' : link ? 'B4' : line
      panel.dataset.line = tag
      code.textContent = tag
      title.textContent = !underground
        ? 'ION Orchard'
        : r.ride
          ? 'Shuttle'
          : r.away
            ? r.away.stop.next
            : link
              ? 'Transfer'
              : platform
                ? 'B3 Orchard'
                : s < 7
                  ? 'B1 Exit 7'
                  : 'B2 Concourse'
      stats.textContent = `${Math.round(g.d * 100)} cm  ·  ${r.found.size}/4 found  ·  ${g.points} pts`
      options.hidden = underground || r.distance(g) > 6 || g.d > clearance
      swap.textContent = r.reverse ? 'TE14 → NS22' : 'NS22 → TE14'
      rush.setAttribute('aria-pressed', String(r.rush))
      const alert = r.time < r.until && (underground || time - returned < 2) ? r.message : ''
      if (notice.textContent !== alert) notice.textContent = alert
      next.textContent = guide(g, r)
    },
  }
}
