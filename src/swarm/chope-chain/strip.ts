import type { Game } from '../../game'
import { hallLocal } from '../../market'
import { specs } from '../../props'
import { trayBonus } from './order'
import './strip.css'

export function orderStrip(g: Game, row: HTMLElement, hints: boolean) {
  const m = g.meal, stage = m.stage
  row.hidden = !g.indoors || hallLocal(g.x, g.z).u > 20 || (!stage && g.elapsed <= 0.25) ||
    (stage === 4 ? g.elapsed - m.scored > 3 : !hints)
  if (row.hidden) return
  const target = stage === 3 || (stage === 2 && m.spare) ? m.target(g) : undefined
  let tag = '1 free', next = 'Find tissues'
  if (stage === 1) {
    tag = 'Choped'
    next = 'Kaya toast (veg) or puff'
  } else if (stage === 2) {
    tag = m.spare ? 'Extra drink' : specs[m.dish][0]
    next = m.dish === 3 ? 'Kopi or bandung' : 'Sugarcane juice'
  } else if (stage === 3) {
    tag = m.dish === 25 ? 'Toast + cane' : m.drink === 2 ? 'Puff + kopi' : 'Puff + bandung'
    next = 'Roll by TRAYS'
  } else if (stage === 4) {
    tag = '✓ +' + trayBonus
    next = 'Tray returned!'
  }
  if (row.dataset.order !== tag + next) {
    row.dataset.order = tag + next
    row.innerHTML = `<b>${tag}</b><span>${next}</span><i aria-hidden="true"></i>`
    row.classList.toggle('served', stage === 4)
  }
  const dial = row.querySelector('i')!
  dial.hidden = !target
  if (target) {
    const angle = Math.atan2(target.x - g.x, g.z - target.z) - g.yaw
    dial.style.transform = `rotate(${angle}rad)`
  }
}
