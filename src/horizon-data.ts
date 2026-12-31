import type { Game } from './game'
import type { Relief } from './relief'
import type { RoofData } from './roof-data'
import { dimensions, paintedStyle } from './skyline'

// Store only values needed to repack the moving horizon. The source map
// uses integer metres east and south, whole-degree bearings and measured
// or estimated heights. At 32 bytes per block this takes 3.96 MiB for
// the current map. Heights retain their precision as the terrain rises.
export class HorizonData {
  readonly plan: Int16Array
  readonly y: Float64Array
  readonly finish: Uint16Array
  private relief?: Relief
  private roofs?: RoofData
  private housing?: Game['housing']
  private rows?: Game['rows']
  private cursor = 0
  constructor(private game: Game) {
    const n = game.sky.length
    this.plan = new Int16Array(n * 6)
    this.y = new Float64Array(n * 2)
    this.finish = new Uint16Array(n * 2)
  }

  sync(relief?: Relief, roofs?: RoofData) {
    const { housing, rows } = this.game
    if (relief !== this.relief || roofs !== this.roofs || housing !== this.housing || rows !== this.rows) {
      this.finish.fill(0)
      this.cursor = 0
      this.relief = relief
      this.roofs = roofs
      this.housing = housing
      this.rows = rows
    }
  }

  // A direct jump can prepare any building immediately. During normal
  // play, spread the remaining work over the approach to Marina Bay.
  warm() {
    const end = Math.min(this.cursor + 288, this.game.sky.length)
    for (let i = this.cursor; i < end; i++) if (!this.finish[i * 2]) this.add(i)
    this.cursor = end
  }

  add(i: number) {
    const b = this.game.sky[i],
      k = i * 6,
      j = i * 2
    const { plan, y, finish } = this
    plan[k] = b[0]
    plan[k + 1] = b[1]
    plan[k + 2] = b[5]
    plan[k + 3] = b[6]
    plan[k + 4] = Math.max(b[2], b[3])
    plan[k + 5] = b[7]
    y[j] = b[4]
    y[j + 1] = this.relief?.height(b[0], b[1]) ?? 0
    const tint = this.rows?.tint[i] ?? 0
    const [style, rows, cols, side] = dimensions(b, tint ? 15 : undefined)
    const floors = style >= 4 && style <= 7 ? this.housing?.byIndex.get(i)?.[4] : undefined
    const panel = paintedStyle(style, i, this.roofs?.flags[i] ?? 0)
    const hue = tint ? 13 + tint : (style === 7 ? 7 : 0) + (i % 7)
    // Painted style needs ten bits and is nonzero by construction.
    // The other field stores storeys, front bays and side bays in five
    // bits apiece. Atlas limits are 21 storeys by 16 bays.
    finish[j] = panel | (hue << 10)
    finish[j + 1] = (floors ? Math.min(21, floors) : rows) | (cols << 5) | (side << 10)
  }
}
