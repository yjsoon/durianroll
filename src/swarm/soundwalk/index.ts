import { stampTrip, visited } from '../../day-trips'
import type { Game } from '../../game'
import type { Hud } from '../../hud'
import { el } from '../../hud'
import { Mix } from './mix'
import { Walk, clues, type Find } from './walk'
import './walk.css'
import '../trip-insets/trips.css'
export { entry } from './walk'

// Original ink stamps. Keep outlines readable even on a small display.
const pictures: Record<Find, string> = {
  fan: '<circle cx="12" cy="12" r="10" fill="#6ddccc"/><path fill="white" d="M12 12Q4 7 10 4Q14 3 12 12Q21 5 20 12Q20 16 12 12Q14 21 9 20Q5 18 12 12Z"/><circle cx="12" cy="12" r="2" fill="#ffc63b"/>',
  gate: '<path d="M4 21V4H20V21Z" fill="#f78961"/><path d="M7 21V8H17V21M7 8L17 21M17 8L7 21M2 4H22"/>',
  tick: '<rect x="4" y="2" width="16" height="20" rx="5" fill="#163649"/><g stroke="#86ffba" stroke-width="2.3"><circle cx="13" cy="6" r="1"/><path d="M7 12L12 9L16 12M12 9L11 14L7 18M11 14L16 18"/></g>',
  echo: '<path d="M4 20V9H20V20M8 20V10H16V20"/><path d="M2 9L12 3L22 9Z" fill="#52cabc"/><path d="M2 20H22"/>',
  air: '<rect x="4" y="3" width="16" height="17" rx="4" fill="#acde49"/><path fill="#fff" d="M6 7H18V13H6Z"/><path d="M7 16H8M16 16H17M7 20V22M17 20V22"/>',
}
const stamp = (id: Find) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="#163649" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" aria-label="${clues[id][2]}">${pictures[id]}</svg>`

export function begin(game: Game) {
  // Start between departures. Don't advance, spawn or hold a coach during play.
  game.streetTime = 68
  return new Walk(visited('soundwalk'))
}
export function mount(game: Game, hud: Hud) {
  const walk = game.soundwalk!
  hud.showRoute = false
  const root = el('hud')
  root.classList.add('listening')
  const strip = document.createElement('section')
  strip.id = 'soundwalk'
  strip.innerHTML = `<div class="dial"><svg viewBox="0 0 40 40"><path fill="#173748" d="M20 4L33 33 20 27 7 33Z"/></svg></div>
    <div class="track"><span><b></b><strong></strong></span><small></small></div>
    <div class="album"><span></span><div>${walk.order.map(() => '<i></i>').join('')}</div></div>`
  root.append(strip)
  const dial = strip.querySelector<HTMLElement>('.dial')!,
    arrow = dial.firstElementChild as SVGElement
  const title = strip.querySelector('b')!,
    metres = strip.querySelector('strong')!,
    hint = strip.querySelector('small')!
  const count = strip.querySelector('.album span')!,
    badges = strip.querySelectorAll('i')
  let previous = -1,
    mix: Mix | undefined,
    silent = false
  const stop = () => {
    mix?.dispose()
    mix = undefined
  }
  window.addEventListener('pagehide', stop)
  function frame() {
    if (document.hidden) return
    walk.update(game)
    if (previous !== walk.count) {
      previous = walk.count
      if (previous) badges[previous - 1].innerHTML = stamp(walk.order[previous - 1])
      if (walk.done) stampTrip('soundwalk')
      count.textContent = `Soundwalk ${previous}/5`
    }
    const found = game.streetTime - walk.foundAt < 1.55
    const name = found ? clues[walk.order[walk.count - 1]][2] : ''
    const label = found ? name + ' ✓' : walk.done ? 'Walk complete!' : clues[walk.target][0]
    const place = walk.done ? 'Stamp earned · Roll on!' : walk.hint
    const waiting = walk.target === 'air' && walk.metres < 3 && !game.indoors
    const range = walk.done || found ? '' : waiting ? 'Wait' : walk.metres + ' m'
    if (title.textContent !== label) title.textContent = label
    if (metres.textContent !== range) metres.textContent = range
    if (hint.textContent !== place) hint.textContent = place
    if (!walk.done) {
      arrow.style.transform = `rotate(${walk.angle}rad)`
      dial.style.setProperty('--beat', walk.pulse.toFixed(2))
    } else if (arrow.isConnected) dial.innerHTML = '<b>✓</b>'
    if (hud.ctx && hud.ambient && hud.sound && !silent && hud.ctx.state === 'running') {
      try {
        mix ??= new Mix(hud.ctx, hud.ambient.master)
        mix.update(walk.voices, walk.room, game.elapsed - game.lastPickup < 0.15)
      } catch {
        silent = true
        stop()
      }
    } else if (mix) stop()
  }
  frame()
  return frame
}
