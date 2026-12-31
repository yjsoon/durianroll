// Diameter, Free Play seconds, Turbo seconds. Each leg starts on crossing
// the previous size, even when the player took a detour and missed it.
const legs = [
  [2, 12, 8],
  [4, 14, 9],
  [8, 20, 13],
  [16, 18, 10],
  [48, 44, 27],
  [100, 36, 19],
  [500, 78, 41],
  [1360, 48, 26],
]

export class SizeRally {
  // Keep a fraction so switching pace neither refills nor forfeits a leg.
  left = 1
  hits = 0
  attempts = 0
  last = ''
  until = 0
  private index: number
  constructor(d: number) {
    this.index = legs.findIndex(([size]) => size > d)
  }
  get target() {
    return legs[this.index]?.[0]
  }
  budget(quick: boolean) {
    return legs[this.index][quick ? 2 : 1]
  }
  step(dt: number, d: number, quick: boolean, elapsed: number) {
    if (!this.target) return
    const remaining = this.left - dt / this.budget(quick)
    if (d < this.target) {
      this.left = Math.max(0, remaining)
      return
    }
    const hit = this.left > 0 && remaining >= -1e-9
    if (hit) this.hits++
    this.attempts++
    this.last = (hit ? '✓ ' : 'Missed ') + this.target + ' m'
    this.until = elapsed + 3
    this.index++
    this.left = 1
  }
  toJSON() {
    return { left: this.left, hits: this.hits, attempts: this.attempts }
  }
  static restore(d: number, saved?: ReturnType<SizeRally['toJSON']>) {
    if (!saved) return
    const { left, hits, attempts } = saved
    if (!Number.isFinite(left) || left < 0 || left > 1) return
    if (!Number.isInteger(hits) || !Number.isInteger(attempts)) return
    if (hits < 0 || hits > attempts || attempts > legs.length) return
    return Object.assign(new SizeRally(d), { left, hits, attempts })
  }
}
