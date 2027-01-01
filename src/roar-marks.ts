import type * as T from 'three'
import { floorAt } from './actors'
import { Beacon } from './beacon'
import type { Game } from './game'

// A gold pointer over each nearby lion that would bank on contact.
export class RoarMarks {
  private pointers = [new Beacon(), new Beacon(), new Beacon(), new Beacon()]
  update(root: T.Scene, g: Game) {
    const near = (g.roar?.lions(g) ?? [])
      .map((t) => ({ t, gap: Math.hypot(t.x - g.x, t.z - g.z) }))
      .filter((a) => a.gap < Math.max(90, g.d * 14))
      .sort((a, b) => a.gap - b.gap)
    this.pointers.forEach((p, i) => {
      const t = near[i]?.t
      if (t) p.point(root, g, t.x, t.z, (t.k >= 0 ? floorAt(t) : 0) + (t.height ?? t.s))
      else p.hide()
    })
  }
}
