import { leaveTrip, stampTrip } from '../../day-trips'
import type { Game } from '../../game'
import type { Hud } from '../../hud'
import type { View } from '../../view'
import { upcoming } from '../../road-level'
import { Rally } from './rally'
import { markers } from './markers'
import { hudDesk } from '../trip-quota'
import './rally.css'

export function prepare(params: URLSearchParams) {
  for (const key of [...params.keys()]) if (key !== 'save') params.delete(key)
  params.set('road', 'ECP Exit 14B City')
}

export function mount(g: Game, view: View, hud: Hud) {
  if (!g.outing || !g.carriage) throw new Error('Could not join the ECP')
  const rally = g.rally = new Rally(g, () => stampTrip('junction-rally'))
  const art = markers(view.map.highway!.root, rally)
  const root = document.getElementById('hud')!
  root.classList.add('rally')
  const card = document.createElement('section')
  card.id = 'rally'
  card.innerHTML = `
    <div class="route" role="status"><b></b><strong></strong></div>
    <div class="controls">
      <div class="detail"></div>
      <div class="boards">
        <button class="fork" aria-keyshortcuts="Z"><span></span><strong></strong><small></small></button>
        <button class="drive" aria-keyshortcuts="X"><strong></strong><small></small></button>
      </div>
    </div>
    <div class="return"><button>Retry</button><button>Leave</button></div>`
  root.append(card)
  const find = (selector: string) => card.querySelector<HTMLElement>(selector)!
  const [fork, drive, retry, leave] = Array.from(card.querySelectorAll('button'))
  fork.onclick = () => document.getElementById('slip')!.click()
  drive.onclick = () => document.getElementById('cruise')!.click()
  const desk = hudDesk(hud)
  retry.onclick = () => leaveTrip('junction-rally', desk)
  leave.onclick = () => leaveTrip(undefined, desk)
  rally.sound = hz => hud.beep(hz)
  const badge = find('.route b'), goal = find('.route strong'), detail = find('.detail')
  const ref = find('.fork span'), name = find('.fork strong'), select = find('.fork small')
  const speed = find('.drive strong'), toggle = find('.drive small')
  const set = (node: HTMLElement, value: string) => {
    if (node.textContent !== value) node.textContent = value
  }
  function frame() {
    art.draw(g)
    const p = g.carriage
    const sign = upcoming(g)
    set(badge, rally.badge)
    set(goal, rally.goal)
    card.classList.toggle('stamped', rally.won)
    fork.hidden = !p || !sign?.choice
    if (sign?.choice && p) {
      const armed = g.turnOff === sign.choice
      fork.setAttribute('aria-pressed', String(armed))
      set(ref, 'EXIT ' + sign.ref)
      set(name, (sign.choice.side === 1 ? '↗ ' : '↖ ') + sign.choice.name)
      set(select, `${Math.ceil(sign.at - p.at)} m · ${armed ? '✓ Cancel' : 'Take'} (Z)`)
    }
    drive.hidden = !p || g.d > 3.9
    drive.classList.toggle('start', !g.cruise)
    if (p && g.cruise) {
      set(speed, p.road.link ? `Exit ${p.road.link.ref} · ${p.road.link.label}` : `${p.road.code} (${p.road.to})`)
      set(toggle, `${Math.round(g.cruiseSpeed * 3.6)} km/h · Stop (X)`)
    } else {
      set(speed, g.moving ? 'Resume Cruise · X' : 'Start Cruise · X')
      set(toggle, 'Tap a sign or press Z to exit')
    }
    const route = rally.turns.join(' → ')
    const hint = !g.moving ? 'Pass MCE. Look for KPE.' : p?.road.link?.into
      ? `${Math.ceil(p.road.length - p.at)} m to ${p.road.link.into.road.code}`
      : route ? `Exits ${route}` : 'Steer for gold hoops'
    set(detail, `${hint}  ·  ${rally.snacks} ${rally.snacks === 1 ? 'snack' : 'snacks'}`)
  }
  frame()
  window.addEventListener('pagehide', event => {
    if (!event.persisted) art.dispose()
  })
  return frame
}
