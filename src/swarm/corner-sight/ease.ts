/** A critically damped follower with a speed limit: it starts and stops
 * without a kink and never overshoots a target that holds still. After
 * Thomas Lowe, "Critically Damped Ease-In/Ease-Out Smoothing", Game
 * Programming Gems 4 (2004), chapter 1.10. */
export class Eased {
  velocity = 0
  constructor(public value: number) {}
  set(value: number) {
    this.value = value
    this.velocity = 0
  }
  /** Move towards `target`, arriving in about `time` seconds, no faster than `limit` per second. */
  step(target: number, time: number, limit: number, dt: number) {
    const omega = 2 / Math.max(1e-4, time)
    const x = omega * dt
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
    const reach = limit * time
    const change = Math.max(-reach, Math.min(reach, this.value - target))
    const goal = this.value - change
    const temp = (this.velocity + omega * change) * dt
    this.velocity = (this.velocity - omega * temp) * decay
    let next = goal + (change + temp) * decay
    // A long frame must not carry the value past the target.
    if (target - this.value > 0 === next > target) {
      next = target
      this.velocity = 0
    }
    this.value = next
    return next
  }
}
