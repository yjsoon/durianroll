import type { Game } from '../../../src/game'

export type Lens = 'gate' | 'climb' | 'approach' | 'play'
export const shots: { name: string; view: Lens; time: number; d: number }[] = [
  { name: 'Spotting: at the stand', view: 'gate', time: 1, d: 60 },
  { name: 'Spotting: take-off', view: 'climb', time: 5, d: 60 },
  { name: 'Spotting: approach', view: 'approach', time: 5, d: 60 },
  { name: 'Ordinary roll', view: 'play', time: 55, d: 40 },
]
export function watch(g: Game, view: Lens) {
  const { apron, moving } = g.air!
  const flying = (way: string) =>
    moving.find((t) => t.active && t.id.startsWith(`air/${way}/`) && t.speed > 60 && t.lift > 5 && t.lift < 400)
  apron.watching =
    view === 'gate' ? apron.gate : view === 'climb' ? flying('depart') : view === 'approach' ? flying('arrive') : undefined
}
