import * as T from 'three'
import { Art, cream, gold, ink } from '../../art'
import type { Game } from '../../game'
import { bank, diagonal, fork, half, lanes, lip, origin, rise, toe, width, yaw, type Lane } from './course'

const base = 0.039
const mint = 0x8df2cd,
  pink = 0xff9782

// One painted batch in course coordinates, with no extra texture or sign atlas.
export function paint() {
  const a = new Art()
  type Point = [number, number, number]
  function face(colour: number, ...points: Point[]) {
    const i = a.p.length / 3,
      tint = new T.Color(colour)
    for (const [f, r, h] of points) {
      a.p.push(f, base + h, r)
      a.c.push(tint.r, tint.g, tint.b)
      a.n.push(0, 1, 0)
    }
    const [[x, z], [u, v], [w, b]] = points
    if ((u - x) * (b - z) > (v - z) * (w - x)) {
      a.i.push(i, i + 2, i + 1)
      if (points.length === 4) a.i.push(i, i + 3, i + 2)
    } else {
      a.i.push(i, i + 1, i + 2)
      if (points.length === 4) a.i.push(i, i + 2, i + 3)
    }
  }
  for (let i = -6; i < 6; i++) {
    a.ground(i % 2 ? ink : cream, -3.4, 0.05, (i + 0.5) * 0.2, 0.2, 0.2)
    a.ground(i % 2 ? gold : ink, 0, 0.097, (i + 0.5) * 0.2, 0.18, 0.2)
  }
  for (const lane of lanes) {
    const { side, paint, radius, reach } = lane
    const light = side > 0 ? mint : pink
    for (const [x, length] of [
      [-1.85, 2.9],
      [1.95, 3.3],
    ]) {
      a.ground(ink, x, 0.052, side * 0.77, length, 0.24)
      a.ground(paint, x, 0.055, side * 0.77, length, 0.17)
    }
    for (const x of [-2.6, -1.2, -0.65, 0.62, 1.15, 2.35])
      a.ground(gold, x, 0.06, 0.16 * side, 0.41, 0.092, side * 0.49)

    // Four faces with a shared high point. Echo the two rising edges
    // with a coloured fan and a gold diamond at the turn-in point.
    const p = (x: number, r: number, lift = 0): Point => [fork + x, r, bank(fork + x, r) + lift]
    for (const end of [-1, 1]) {
      const x = end * half,
        r = side * half
      face(paint, p(0, 0), p(x, r), p(0, r))
      face(ink, p(0, 0), p(x, r), p(x, 0))
      face(gold, p(0, 0, 0.006), p(0, side * 0.49, 0.006), p(0.24 * end, side * 0.24, 0.006))
      face(gold, p(0, 0, 0.006), p(0.24 * end, side * 0.24, 0.006), p(0.49 * end, 0, 0.006))
      for (const off of [0.6, 1]) {
        const tip = (u: number, v: number) => p(end * u, side * (v + off), 0.009)
        face(gold, tip(0, 0.43), tip(0.38, 0.15), tip(0.38, 0), tip(0, 0.28))
      }
    }
    // a = travel along a branch, b = cross-track offset.
    function point(at: number, b: number, lift = 0): Point {
      const f = fork + diagonal * (at + b),
        r = side * diagonal * (at - b)
      const h = at >= toe && at <= lip ? (rise * (at - toe)) / (lip - toe) : bank(f, r)
      return [f, r, h + lift]
    }
    function stripe(colour: number, lo: number, hi: number, l: number, r: number, h: number) {
      face(colour, point(lo, l, h), point(lo, r, h), point(hi, r, h), point(hi, l, h))
    }
    stripe(ink, toe, lip, -width, width, 0)
    stripe(paint, toe, lip, -0.78, 0.78, 0.003)
    stripe(gold, lip - 0.13, lip, -width, width, 0.007)
    face(ink, point(lip, -width), point(lip, width), point(lip, width, -rise), point(lip, -width, -rise))
    for (const n of [-1, 1]) {
      const edge = n * width
      face(ink, point(toe, edge), point(lip, edge), point(lip, edge, -rise))
      stripe(paint, 2.34, toe, edge, edge * 0.82, 0.008)
      stripe(light, toe, lip, edge * 0.92, edge * 0.84, 0.006)
      for (const at of [1.12, 1.75, 3.1, 4.06, 4.61, 5.07]) {
        const q = (u: number, v: number) => point(u, n * v, 0.014)
        face(cream, q(at, 0), q(at - 0.29, 0.49), q(at - 0.44, 0.49), q(at - 0.15, 0))
      }
    }
    const centre = lip + reach
    for (let i = 0; i < 32; i++) {
      function arc(j: number, r: number) {
        const phase = (j * Math.PI) / 16
        return point(centre + r * Math.cos(phase), r * Math.sin(phase), 0.01)
      }
      face(gold, arc(i, 0), arc(i, 0.21), arc(i + 1, 0.21))
      for (const [lo, hi, colour] of [
        [0.21, radius - 0.07, paint],
        [radius - 0.07, radius, cream],
        [radius, radius + 0.09, ink],
        [radius + 0.14, radius + 0.26, i % 2 ? light : ink],
      ])
        face(colour, arc(i, lo), arc(i, hi), arc(i + 1, hi), arc(i + 1, lo))
    }
  }
  const track = a.mesh(false)
  track.name = 'Padang trick lines'
  track.rotation.y = Math.PI / 2 - yaw
  track.position.set(origin.x, 0, origin.z)
  const sparks = new Art()
  for (let i = 0; i < 24; i++) {
    const angle = (i * Math.PI) / 12
    sparks.box(
      [gold, cream, mint, pink][i % 4],
      0.72 * Math.cos(angle),
      0.12 + 0.14 * (i % 3),
      0.72 * Math.sin(angle),
      0.14,
      0.045,
      0.065,
      -angle,
      i % 2 ? -0.8 : 0.7,
    )
  }
  const burst = sparks.mesh(false)
  burst.visible = false
  track.add(burst)
  let last = -10
  return {
    track,
    celebrate(lane: Lane, time: number) {
      last = time
      const offset = (lip + lane.reach) * diagonal
      burst.position.set(fork + offset, 0, lane.side * offset)
    },
    update(g: Game) {
      track.visible = g.d <= 2 && Math.abs(g.x - origin.x) < 65 && Math.abs(g.z - origin.z) < 65
      const t = (g.elapsed - last) / 0.78
      burst.visible = !g.steady && t >= 0 && t < 1
      if (burst.visible) {
        burst.position.y = 3.9 * t * (1 - t) - 0.5 * t
        burst.rotation.y = t * 1.5
        burst.scale.set(0.67 + t, 1 - t, 0.67 + t)
      }
    },
    dispose() {
      track.removeFromParent()
      track.geometry.dispose()
      burst.geometry.dispose()
    },
  }
}
