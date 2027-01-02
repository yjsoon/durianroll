import { format, requirement, type Game } from './game'
import { isSite } from './districts'
import { aboard } from './neighbours'
import { slip, type Facts } from './order-slip'

/** Collect what the finished Countdown can prove about itself. */
export function facts(g: Game): Facts {
  // Someone still walking or driving beside the durian that it almost fits.
  let near: { name: string; need: number } | undefined
  if (!g.sea)
    for (const actor of g.actors) {
      if (actor.k < 0 && actor.k !== -4) continue
      const t = aboard(actor)
      const need = t.s * 4
      if (need <= g.d + 1e-7 || g.d < need * 0.93 || (near && need >= near.need)) continue
      if (!g.taken.has(t.id) && Math.hypot(t.x - g.x, t.z - g.z) < 120) near = { name: t.name, need }
    }
  return {
    size: format(g.d),
    count: g.count,
    bestChain: g.bestChain,
    order: g.order,
    site: g.finds.find(isSite)?.name,
    market: g.taken.has('LTiong Bahru Market'),
    near: near && { name: near.name, at: requirement(near.need) },
  }
}

const text = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
// Auntie Gao: visor, bun, an order pencil behind the ear and a stall towel.
export const face =
  '<svg viewBox="0 0 64 64" aria-hidden="true">' +
  '<g stroke="#163649" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">' +
  '<circle cx="32" cy="11" r="7.5" fill="#4a3f4d"/>' +
  '<path d="M24 8l16 6" stroke="#e5484d" stroke-width="2.6"/>' +
  '<path d="M11 58q2-11 21-11t21 11v4H11Z" fill="#fff"/>' +
  '<path d="M17 56h30M20 51.5h24" stroke="#e5484d" stroke-width="2"/>' +
  '<circle cx="32" cy="34" r="17.5" fill="#f4c9a0"/>' +
  '<path d="M15.5 30Q17 15 32 15t16.5 15q-16.5-8-33 0Z" fill="#4a3f4d"/>' +
  '<path d="M11 31q21-12 42 0l-1.5 4.5q-19.5-9.5-39 0Z" fill="#1fa39a"/>' +
  '<path d="M50 24l7-9" stroke="#f6b73c" stroke-width="3.4"/>' +
  '<path d="M21.5 38.5q3-3.5 6 0M36.5 38.5q3-3.5 6 0" fill="none"/>' +
  '<path d="M25 44q7 7.5 14 0Z" fill="#9c2f3b"/>' +
  '</g><circle cx="20.5" cy="43" r="3" fill="#f58b7b" opacity=".75"/>' +
  '<circle cx="43.5" cy="43" r="3" fill="#f58b7b" opacity=".75"/></svg>'

/** The chit beside the Countdown result. It never takes focus or blocks the two buttons. */
export function chit(g: Game) {
  const { line, items, hint } = slip(facts(g))
  return (
    '<aside class="chit" aria-label="Order chit from Auntie Gao">' +
    face +
    '<div><small>Auntie Gao · Order ' +
    String(g.count % 10000).padStart(4, '0') +
    '</small><q>' +
    text(line) +
    '</q>' +
    (items.length ? '<span>' + items.join(' · ') + '</span>' : '') +
    (hint ? '<em>' + text(hint) + '</em>' : '') +
    '</div></aside>'
  )
}
