import { Vector3 } from 'three'
import type { Game, Item } from '../../game'
import { deck, hallLocal } from '../../market'
import type { View } from '../../view'
import { trayBonus } from './order'
import './strip.css'

// Small illustrations matching the loose food on the floor. Keep these in
// the ticket so the first roll needn't fetch and decode the collection atlas.
function picture(k: number) {
  if (k === 1)
    return '<rect x="2" y="10" width="28" height="15" rx="4" fill="#37d5e7"/><ellipse cx="16" cy="16" rx="9" ry="4" fill="#ff7ca7"/><path fill="white" d="m11 16-2-9 6 2 6-4-1 11z"/>'
  if (k === 3)
    return '<path fill="#eda026" d="M2 11 29 8Q31 19 22 23L18 23 15 25 11 23 8 23 5 19 3 18Z"/><path fill="#ffda60" d="M3 11Q15 1 29 8 25 16 4 14Z"/><path d="m9 17 2 4m4-4 1 5m5-6 1 4"/>'
  if (k === 25)
    return '<ellipse cx="16" cy="22" rx="15" ry="6" fill="#b1eedf"/><path d="m4 16 16-5 8 5-2 6-15 3-7-4Z" fill="#ae6634"/><path d="m4 10 6-5 17 3v8l-7 5-16-5z" fill="#eeae49"/><path d="m5 12 14 5 7-4M20 17v4" fill="none"/><path d="m5 10 14 4 7-6-15-4z" fill="#ffe4a6"/>'
  const colour = k === 27 ? '#99c743' : k === 24 ? '#ff719f' : '#773b27'
  return '<path d="M23 12Q34 11 26 20L22 22" fill="none" stroke-width="3"/>' +
    '<path d="M8 6 5 2M15 11 9 2" stroke-width="2.4"/>' +
    '<path d="M6 9 9 27Q15 30 21 27L24 9Z" fill="' + colour + '"/>' +
    '<path stroke="white" d="m10 13 1 10"/><ellipse cx="15" cy="9" rx="9" ry="3" fill="#fff4dc"/>'
}

const spot = new Vector3(), centre = new Vector3()

// A floor item can be completely hidden by the shell. Lift its pin clear
// of the fruit without drawing through a table, changing the scene, or
// paying for a second camera. Behind us, just use the ticket's bearing.
function position(view: View, t: Item, behind: boolean, pin: HTMLElement) {
  const { camera, shell } = view
  spot.set(t.x, deck + t.s * 0.9, t.z).project(camera)
  if (behind || !(spot.z > -1 && spot.z < 1 && Math.abs(spot.x) < 1 - 48 / innerWidth)) {
    if (!pin.hidden) pin.hidden = true
    return
  }
  const r = shell.scale.x * 0.59
  centre.copy(shell.position).project(camera)
  const radius = r * camera.projectionMatrix.elements[5] / Math.max(r, camera.position.distanceTo(shell.position))
  const clearance = radius + 44 / innerHeight
  const side = (spot.x - centre.x) * camera.aspect
  const height = Math.sqrt(Math.max(0, clearance * clearance - side * side))
  const y = Math.max(spot.y, centre.y + height - Math.max(0, Math.abs(side) - clearance) * 2)
  const xPx = Math.round(0.5 * innerWidth * (1 + spot.x))
  const yPx = Math.round(0.5 * innerHeight * (1 - y)) - 3
  const off = yPx < 65 || yPx > innerHeight - 65
  if (pin.hidden !== off) pin.hidden = off
  if (off) return
  const transform = 'translate(' + xPx + 'px, ' + yPx + 'px)'
  if (pin.style.transform !== transform) pin.style.transform = transform
}

function instruction(g: Game, t: Item, behind: boolean) {
  const m = g.meal
  if (!m.choped) return 'Chope with tissues'
  if (!m.dish) return t.k === 3 ? 'Choped! Find curry puff' : 'Choped! Kaya toast (veg)'
  if (!m.drink) {
    if (m.dish === 25) return 'Toast + sugarcane'
    if (m.cupChoice) return 'Puff + kopi or bandung'
    return t.k === 2 ? 'Puff + kopi' : 'Puff + bandung'
  }
  const pair = m.dish === 25 ? 'Toast + cane' : m.drink === 2 ? 'Puff + kopi' : 'Puff + bandung'
  return behind ? 'Back to TRAYS' : pair + ' · Find TRAYS'
}

const controls =
  '<small><span class="keys">WASD to roll · Shift to boost · Drag to look</span>' +
  '<span class="touch">Left to roll · Right to look · Drag far to boost</span>' +
  '<span class="pad">Left stick to roll · A to boost</span></small>'

// The selected position is also the minimap destination. Keep controls
// mounted across stage changes so holding a key never restarts the hint.
export function orderStrip(g: Game, row: HTMLElement, hints: boolean, view: View) {
  const m = g.meal
  const active = hints && g.indoors && !g.result && !g.showcase && hallLocal(g.x, g.z).u < 20
  const t = active ? m.target(g) : undefined
  const served = active && m.returned && g.elapsed - m.scored <= 3
  const hidden = !served && !t
  m.showing = !hidden
  if (row.hidden !== hidden) {
    row.hidden = hidden
    if (hidden && row.lastElementChild) (row.lastElementChild as HTMLElement).hidden = true
  }
  if (hidden) return
  const dx = t ? t.x - g.x : 0, dz = t ? g.z - t.z : 0
  const behind = dx * Math.sin(g.yaw) + dz * Math.cos(g.yaw) < -0.25
  const tag = t ? m.stage + 1 + '/4' : '✓ +' + trayBonus
  const next = t ? instruction(g, t, behind) : 'Tray returned!'
  if (!row.firstElementChild) {
    row.innerHTML = '<div class="step" role="status"><b></b> <span></span><i aria-hidden="true"></i></div>' +
      controls + '<div class="meal-pin" hidden aria-hidden="true"></div>'
  }
  const step = row.firstElementChild as HTMLElement
  const dial = step.lastElementChild as HTMLElement
  const pin = row.lastElementChild as HTMLElement
  if (row.dataset.order !== tag + next) {
    row.dataset.order = tag + next
    step.firstElementChild!.textContent = tag
    step.children[1].textContent = next
    row.classList.toggle('served', served)
    dial.hidden = !t
  }
  if (row.classList.contains('teaching') !== m.teaching) row.classList.toggle('teaching', m.teaching)
  if (t) {
    const angle = Math.atan2(dx, dz) - g.yaw
    const transform = 'rotate(' + Math.round(angle * 180 / Math.PI) + 'deg)'
    if (dial.style.transform !== transform) dial.style.transform = transform
  }
  if (t && !m.drink) {
    if (pin.dataset.item !== t.id) {
      pin.dataset.item = t.id
      pin.innerHTML = '<svg viewBox="0 0 32 32" stroke="#17364b" stroke-width="1.5" stroke-linejoin="round">' +
        picture(t.k) + '</svg>'
    }
    position(view, t, behind, pin)
  } else if (!pin.hidden) pin.hidden = true
  return t
}
