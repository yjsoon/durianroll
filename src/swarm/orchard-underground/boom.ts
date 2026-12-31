import { smooth } from '../../geo'
import { doors, gates, height, liftX, partition, pillars, pillarX, ramps, screens, type Route } from './route'

const sides = [-1, 1]

// Sweep backwards in the route's horizontal (x, s) coordinates. A short
// fringe around each obstruction softens glancing turns at corners. Sample
// at 10 cm intervals with an 18 cm reserve around the lens.
export class StationBoom {
  private length = Infinity
  private last = -1
  y = 0

  resolve(r: Route, x: number, ux: number, us: number, d: number, pitch: number, zoom: number, dt: number) {
    const s = r.s,
      floor = r.floor(x)
    const platform = r.services.find((t) => Math.abs(s - t.centre) < 9 && x * t.side > 0)
    const cabin = r.lift ? 1 : platform ? smooth(platform.edge - 0.8, platform.edge + 0.8, Math.abs(x)) : 0
    const reach = (2.91 - 0.67 * cabin) * zoom * (0.56 + d * 0.54)
    const full = Math.min(4.4, reach * Math.cos(pitch))
    let dist = full
    const stop = (cx: number, cs: number, w: number, l: number) => {
      const dx = x - cx,
        ds = s - cs
      const gapX = Math.abs(dx) - w / 2,
        gapS = Math.abs(ds) - l / 2
      const initial = Math.max(gapX, gapS)
      if (initial > dist + 0.75 || (gapX >= 0.18 && ux * dx <= 0) || (gapS >= 0.18 && us * ds <= 0)) return
      // Sliding alongside a wall is fine. Ease in only as we face away from it.
      const fringe = Math.min(0.75, Math.max(0.19, initial))
      for (let at = Math.max(0.12, gapX - 0.8, gapS - 0.8); at < dist + 0.1; at += 0.1) {
        const gap = Math.max(Math.abs(dx - ux * at) - w / 2, Math.abs(ds - us * at) - l / 2)
        if (gap < fringe) dist = Math.min(dist, at - 0.05 + full * smooth(0.18, fringe, gap))
      }
    }

    if (r.lift) {
      for (const sign of sides) {
        stop(liftX + sign * 1.1, s, 0.06, 2.18)
        stop(liftX, s + sign * 1.03, 2.2, 0.1)
      }
    } else {
      if (!r.ride) {
        for (const sign of sides) {
          if (r.away) stop(0, r.away.centre + sign * 8.47, 12, 0.14)
          for (const p of pillars) stop(sign * pillarX(p), p, 0.76, 0.76)
          if (r.away) continue
          if (!platform) stop(sign * 6, s, 0.2, 20)
          if (s > 49 && s < 85) stop(sign * 5.9, 67, 0.54, 22)
          for (const at of gates) {
            stop(sign * 5.4, at - 4.85, 1.42, 4.8)
            stop(sign * 5.4, at + 4.85, 1.42, 4.8)
          }
        }
        if (!r.away) {
          stop(0, -3.9, 12, 0.2)
          stop(0, 137.9, 12, 0.2)
          for (const at of ramps) {
            if (Math.abs(s - at - 3) > dist + 4) continue
            for (const [px, w] of partition) stop(px, at + 3, w, 6.26)
            stop(liftX, at + 3, 2.2, 2.15)
          }
        }
      }
      // Lend the camera the full doorway during boarding and alighting.
      // The two lines have different platform widths.
      for (const t of r.services) {
        const { centre, side, edge } = t
        if (Math.abs(s - centre) > 9 + dist || (r.ride && r.ride !== t)) continue
        const opening = r.ride || (r.away && r.away !== t) ? 0 : t.open
        const screen = side * edge
        for (const [u, width] of screens) {
          stop(screen, centre + u, 0.4, width)
          if (x * side > edge - 3.1 && (r.ride || t.shift === 0)) {
            for (const sign of sides) {
              const post = centre + u + sign * (width / 2 - 0.18)
              stop(screen + side * 0.54, post, 0.1, 0.1)
              stop(screen + side * 2.66, post, 0.1, 0.1)
            }
          }
        }
        for (const sign of sides) {
          for (const u of doors) stop(screen, centre + u + sign * (0.45 + 0.9 * opening), 0.4, 0.9)
          stop(screen + side * 1.6, centre + sign * 8.47, 3.2, 0.2)
        }
        stop(screen + side * 3.12, centre, 0.2, 17)
      }
    }
    // Contract immediately; take a moment to ease back out after the wall.
    if (r.time >= this.last && r.time - this.last < 0.2)
      dist = Math.min(dist, this.length + (full - this.length) * (1 - Math.exp(-12 * dt)))
    this.last = r.time
    this.length = Math.max(0.12, dist)
    const eyeX = x - ux * this.length,
      eyeS = s - us * this.length
    const deck = r.lift || (eyeX > 2 && ramps.some((at) => eyeS > at && eyeS < at + 6)) ? floor : height(eyeS)
    // Ride above the ticket gates and handrails, below hanging wayfinding.
    const lift = smooth(1.9, 0.3, this.length)
    const overhead = platform ? smooth(platform.edge - 0.9, platform.edge - 0.15, Math.abs(eyeX)) : 0
    const high = 2.03 - overhead * 0.47
    this.y = Math.max(
      floor + 0.96,
      deck + Math.min(high, Math.max(1.35 + lift * (0.57 * d), 0.53 * d + reach * Math.sin(pitch))),
    )
    return this.length
  }
}
