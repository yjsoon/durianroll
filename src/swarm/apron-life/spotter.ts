import type { Aircraft } from '../../aviation'
import type { Game } from '../../game'
import './spotter.css'

function phase(a: Aircraft, departure: boolean, bags: boolean) {
  const t = a.age
  if (departure) return a.lift ? 'Airborne' : a.pitch ? 'Nose up' : 'Take-off roll'
  if (t < 0) return 'On approach'
  if (t < 52) return 'Touchdown'
  if (t < 86.4) return 'Taxi to A0'
  if (t < 90) return 'Stairs in'
  if (t < 94) return 'Belt loader'
  if (t < 100 && bags) return 'Bags arriving'
  if (t < 105) return bags ? 'Bags aboard' : 'Waiting for bags'
  if (t < 110) return 'Stand clear'
  if (t < 116) return 'Tug in'
  return t < 146 ? 'Pushback' : 'Tug clear'
}

// One panel per HUD. It follows actual traffic, never advances the clock
// or changes the player's position, inventory, pace or hunt objective.
export function spotter(hud: HTMLElement, g: Game) {
  const air = g.air!, apron = air.apron
  const panel = document.createElement('section')
  panel.id = 'apron-life'
  panel.innerHTML = `<button id="apron-open"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M10 9V4Q12 -2 14 4V9L23 15V17L14 14V19L17 21V23L12 22L7 23V21L10 19V14L1 17V15Z"/></svg>Apron cam</button>
    <div id="apron-live"><b></b><span></span></div>
    <div id="apron-desk"><div id="apron-lenses"><button>Gate A0</button><button>Landing</button><button>Take-off</button><button aria-label="Back to rolling">✕</button></div>
    <div id="apron-quiz"><span role="status"></span><button>Narrow</button><button>Wide</button></div></div>`
  hud.appendChild(panel)
  const [open, gate, land, depart, close, narrow, wide] = panel.querySelectorAll('button')
  const [title, speed, answer] = panel.querySelectorAll('b,span')
  const found = new Set<number>()
  const departure = () => air.moving.find(a => a.active && a.id.startsWith('air/depart/') && a.age >= 23 && a.age < 66)
  let selected = gate, feedback = '', previous: Aircraft | undefined
  function choose(button: HTMLButtonElement) {
    selected = button
    for (const lens of [gate, land, depart]) lens.setAttribute('aria-pressed', String(button === lens))
    apron.watching = button === gate ? apron.gate : button === land ? apron.incoming : departure()
    feedback = ''
  }
  open.onclick = gate.onclick = () => choose(gate.disabled ? land.disabled ? depart : land : gate)
  land.onclick = () => choose(land)
  depart.onclick = () => choose(depart)
  close.onclick = () => { apron.watching = undefined }
  for (const [i, button] of [narrow, wide].entries()) button.onclick = () => {
    const jet = apron.watching
    if (!jet || !jet.active || jet.idx > 1) return
    if (jet.idx !== i) feedback = 'Try again · ' + (jet.idx ? 'long nose' : 'split tips')
    else {
      found.add(i)
      feedback = (i ? 'Wide · 64.8 m span' : 'Narrow · 35.9 m span') + ' ✓'
    }
  }
  return (available: boolean) => {
    gate.disabled = !apron.gate.active
    land.disabled = !apron.incoming?.active || apron.incoming.age < -59
    depart.disabled = !departure()
    panel.hidden = !available || Math.hypot(g.vx, g.vz) > 0.2 || (gate.disabled && land.disabled && depart.disabled)
    let a = apron.watching
    if (panel.hidden || !a?.active) a = apron.watching = undefined
    if (a && selected === depart && a.age > 72) {
      choose(depart)
      a = apron.watching
    } else if (a && selected !== depart && (a.age > 155 || (selected === land && a === apron.gate))) {
      choose(gate)
      a = apron.watching
    }
    hud.classList.toggle('apron-view', !!a)
    if (!a) return
    if (a !== previous) feedback = ''
    previous = a
    title.textContent = phase(a, selected === depart, apron.train.active)
    speed.textContent = `${Math.round(a.speed * 3.6)} km/h`
    const done = found.size === 2
    answer.textContent = done ? 'Both spotted!  2/2 ✓' : a.idx === 2 ? 'Four engines · Superjumbo' :
      feedback || (found.has(a.idx) ? 'Spotted ✓' : `Which body?  ${found.size}/2`)
    narrow.hidden = wide.hidden = done || a.idx === 2 || found.has(a.idx)
  }
}
