import type { Hud } from '../../hud'
import { mixer } from '../../audio'
import type { View } from '../../view'
import { stampTrip } from '../../day-trips'
import { KopiLab } from './lab'
import './ticket.css'
import '../trip-insets/trips.css'

export function openCounter(view: View, hud: Hud) {
  const ticket = document.createElement('div')
  ticket.id = 'kopiOrder'
  ticket.hidden = true
  ticket.setAttribute('role', 'status')
  ticket.setAttribute('aria-atomic', 'true')
  ticket.innerHTML = `<svg viewBox="0 0 40 49" aria-hidden="true">
    <path class="straw" d="M22 24 27 4h8" stroke="#f7484b" stroke-width="5" fill="none"/>
    <path class="steam" d="M13 11Q9 8 13 5T13 0 M22 11Q18 8 22 5T22 0 M31 11Q27 8 31 5T31 0" stroke="#f7484b" stroke-width="3" fill="none"/>
    <path d="M6 16h28l-4 29H10Z" fill="#dff6fa"/>
    <path class="pour" fill="var(--juice)"/>
    <path d="M6 16h28l-4 29H10Z" fill="none" stroke="currentColor" stroke-width="3"/>
    <path d="M4 12h32v6H4z" fill="var(--juice)" stroke="currentColor" stroke-width="3"/>
    <path d="M12 22l1 9" stroke="white" stroke-width="3"/></svg>
    <small><span></span><span aria-hidden="true"></span></small><strong></strong><em hidden></em><span><i aria-hidden="true"></i><b></b></span>`
  document.getElementById('hud')!.append(ticket)
  const arrow = ticket.querySelector('i')!
  const lab = new KopiLab(view, (_, part, complete) => {
    if (complete && lab.total === 3) stampTrip('kopi-lab')
    const c = hud.ctx,
      out = mixer.voice('cue', complete ? 0.33 : 0.16)
    if (!c || !out) return
    // A rising bubble followed by a bright two-note clink on service.
    const hz = part === 'Ice' ? 740 : part === 'Milk' ? 494 : 587
    for (const n of complete ? [0, 1, 2] : [0]) {
      const at = c.currentTime + 0.085 * n
      const o = c.createOscillator(),
        gain = c.createGain()
      o.frequency.setValueAtTime(n ? 988 : hz / 2, at)
      o.frequency.exponentialRampToValueAtTime(n ? 988 * n : hz, at + 0.05)
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(0.08, at + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.15)
      o.connect(gain).connect(out)
      o.start(at)
      o.stop(at + 0.16)
    }
  })
  const distance = ticket.querySelector('small span:last-child')!
  let last = '', metres = 0
  lab.ticket = (value) => {
    if (!value) {
      ticket.hidden = true
      return
    }
    const { title, hint, angle, fill, tint, served, note, bonus } = value
    ticket.hidden = false
    arrow.style.transform = `rotate(${angle}rad)`
    if (metres !== (value.metres ?? 0)) {
      metres = value.metres ?? 0
      distance.textContent = metres ? ' · ' + metres + ' m' : ''
    }
    const key = title + hint + fill + served + tint + note
    if (last === key) return
    last = key
    ticket.style.setProperty('--juice', '#' + tint.toString(16).padStart(6, '0'))
    ticket.classList.toggle('served', fill === 1)
    ticket.classList.toggle('hot', !!bonus)
    ticket.querySelector('small span')!.textContent = `${bonus ? 'Bonus' : 'Orders'}  ${served}/3`
    const detail = ticket.querySelector('em')!
    detail.hidden = !note
    detail.textContent = note ?? ''
    ticket.querySelector('strong')!.textContent = title
    ticket.querySelector('b')!.textContent = hint
    arrow.textContent = fill === 1 ? '✓' : '➤'
    const y = 44 - 23 * fill
    ticket.querySelector('.pour')!.setAttribute('d', `M${10 - 3 * fill} ${y}H${30 + 3 * fill}L30 44H10Z`)
  }
  return lab
}
