// Original miniatures of three familiar Singapore profiles. Work in metres
// here, then normalise to the same 12 m gameplay length as the route solver.
// Local +X is the nose and -Z faces the kerb in left-hand traffic.
import * as T from 'three'
import { Body, front, side, type Face, type P, type Section } from './coachwork'
import { batteryBus, sgBus, singleDeck } from './fleet'
import { white, gold, cream, mat } from './art'
import { hash, smooth } from './geo'
import { skirt } from './swarm/bus-bends/trim'
const lime = sgBus,
  high = 0xaff03a,
  low = 0x70b426
const jet = 0x121d31,
  mask = 0x0c1725,
  tyre = 0x172239,
  shade = 0x263451
const marine = 0x265471,
  glass = 0x234960,
  ink = 0x15243c,
  blue = 0x699fba
const red = 0xf23148,
  amber = 0xffb52e,
  steel = 0x9eabb1,
  lamp = 0xfff4c2
const sides = [-1, 1] as const
const w = 1.273
const cabDoor = 4.932
const cityDoors = [cabDoor, -0.825],
  electricDoors = [cabDoor, -0.52, -4.595]
export function exitDoor(route: string) {
  return bays(batteryBus(route))[1]
}
function bays(electric: boolean) {
  return electric ? electricDoors : cityDoors
}
const numberPlate = (service: string, prefix: number) => {
  const n = hash(service),
    letters = 'ABCEGHJKLMPRSTUXYZ'
  return 'SG' + (prefix + (n % 292)) + letters[n % letters.length]
}

function trim(b: Body, f: Face, value: string, at: number, rear: boolean) {
  b.rect(f, jet, 0, at, 0.602, 0.179, 0.048)
  b.rect(f, rear ? 0xffdf4a : 0xe9efea, 0, at, 0.567, 0.146, 0.054)
  b.text(f, ink, value, 0, at, 0.48, 0.094, 0.061)
}
function dot(b: Body, f: Face, color: number, x: number, y: number, r: number, e: number, n = 8) {
  const ring: P[] = []
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n
    ring.push(f(x + Math.cos(a) * r, y + Math.sin(a) * r, e))
  }
  b.face(color, ...ring)
}

// The rounded red heart is part of the common civic colour scheme. Leave
// the operator blank. Neither the body type nor a plate assigns ownership.
function livery(b: Body, face: Face, x: number, y: number, scale = 1, level = 0.032, paint = mask) {
  const f: Face = (u, v, t = 0) => face(x + u * scale, y + v * scale, level + t)
  b.text(f, paint, 'SG', -0.616, 0, 0.547, 0.323, 0.004)
  b.text(f, paint, 'BUS', 0.504, 0, 0.815, 0.323, 0.004)
  for (const s of sides) {
    dot(b, f, red, -0.132 + 0.089 * s, 0.059, 0.114, 0.008)
    b.face(
      red,
      f(-0.132, -0.219, 0.008),
      f(-0.132 + s * 0.198, 0.05, 0.008),
      f(-0.132 + s * 0.06, 0.09, 0.008),
      f(-0.132, 0.045, 0.008),
    )
  }
  b.rect(f, low, 0, -0.237, 1.78, 0.017, 0.005)
}

function wheels(b: Body, f: Face, x: number, y = 0.497) {
  // The black surround cuts through the broad lime skirt. Silver rings and
  // dark hubs give wide single front tyres and twin rear wheels distinct depth.
  const rear = x < 0
  const n = 16
  const ring = (r: number, e: number, start = 0, count = n) =>
    Array.from({ length: count }, (_, i) => {
      const a = ((start + i) * 2 * Math.PI) / n
      return f(x + r * Math.sin(a), y + r * Math.cos(a), e)
    })
  const arch = ring(0.563, 0.013, -5, 11)
  b.face(jet, ...arch)
  const tread = ring(y, 0.021)
  b.connect(ring(y, -0.28), tread, tyre)
  b.face(tyre, ...tread)
  const bead = ring(0.369, 0.053),
    bright = ring(0.318, 0.066)
  b.connect(tread, bead, 0x202837)
  b.connect(bead, bright, 0x34424a)
  b.face(white, ...bright)
  const rim = ring(0.287, 0.071)
  b.connect(bright, rim, steel)
  b.face(rear ? 0x788894 : 0xc3cbd0, ...rim)
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI * 0.25
    dot(b, f, jet, x + Math.sin(a) * 0.223, y + Math.cos(a) * 0.223, rear ? 0.044 : 0.035, 0.084, 5)
  }
  dot(b, f, rear ? ink : steel, x, y, 0.146, 0.087)
  dot(b, f, rear ? steel : 0xecf2ef, x, y, 0.105, 0.094)
  dot(b, f, shade, x, y, 0.046, 0.099, 6)
}
function passenger(b: Body, f: Face, x: number, y: number, variant: number, e: number) {
  const hair = [0x16253a, 0x27324a, 0x122434, 0x594135][variant % 4]
  const shirt = [0x207e8b, 0xad8169, 0xb9c8ba, 0x3d849d, 0x824967, 0x27558b][variant % 6]
  const face = [0xbc9376, 0x966e5b, 0xc3a182, 0x856156][variant % 4]
  b.face(
    shirt,
    f(x - 0.185, y, e),
    f(x - 0.151, y + 0.124, e),
    f(x - 0.072, y + 0.172, e),
    f(x + 0.092, y + 0.172, e),
    f(x + 0.162, y + 0.118, e),
    f(x + 0.192, y, e),
  )
  dot(b, f, hair, x, y + 0.278, 0.128, e + 0.003, 7)
  dot(b, f, face, x + 0.031, y + 0.256, 0.091, e + 0.006, 7)
  b.rect(f, hair, x - 0.012, y + 0.337, 0.193, 0.051, e + 0.009)
}
function pane(b: Body, f: Face, lo: number, hi: number, bottom: number, top: number, key: number) {
  const span = hi - lo,
    x = (hi + lo) * 0.5,
    h = top - bottom,
    y = bottom + h * 0.5
  b.rect(f, glass, x, y, span, h, 0.016)
  b.rect(f, 0x3e708a, x, top - 0.14, span, 0.26, 0.019)
  b.rect(f, marine, x, top - 0.298, span, 0.055, 0.021)
  b.rect(f, 0x6e9ba5, x, top - 0.03, span, 0.037, 0.022)
  if (span > 0.7) {
    b.rect(f, 0x92ac99, lo + 0.117, y, 0.026, h * 0.95, 0.024)
    b.rect(f, 0x608697, x, top - 0.18, span, 0.023, 0.025)
    if (key % 3 !== 0) passenger(b, f, x - 0.12, bottom + 0.026, key, 0.026)
    if (key % 3 !== 2) b.rect(f, ink, hi - 0.15, bottom + 0.114, 0.17, 0.224, 0.043)
  }
  if (key % 4 !== 1) {
    // Faceted reflections across tinted windows, varied between bays.
    const l = lo + span * (key % 2 ? 0.53 : 0.29),
      r = l - Math.min(0.28, span * 0.27),
      pw = 0.14 * span
    b.face(
      0x4d869e,
      f(l, top - 0.016, 0.048),
      f(l + pw, top - 0.016, 0.048),
      f(r + pw, bottom + 0.008, 0.048),
      f(r, bottom + 0.008, 0.048),
    )
    b.stroke(f, 0x87c5cd, l, top - 0.011, r, bottom + 0.012, 0.024, 0.05)
  }
}
function windowRow(
  b: Body,
  f: Face,
  from: number,
  to: number,
  n: number,
  lower: number,
  upper: number,
  seed: number,
) {
  b.rect(f, mask, (from + to) * 0.5, (lower + upper) * 0.5, to - from + 0.06, upper - lower + 0.094, 0.008)
  const bay = (to - from) / n
  for (let i = 0; i < n; i++)
    pane(b, f, from + i * bay + 0.023, from + (i + 1) * bay - 0.023, lower, upper, seed + i)
}

// Accessibility pictogram, placed by the door on the passenger side.
function wheelchair(b: Body, f: Face, x: number, y: number, e: number) {
  b.rect(f, 0x0859ab, x, y, 0.225, 0.225, e)
  dot(b, f, white, x - 0.03, y + 0.068, 0.022, e + 0.008, 6)
  dot(b, f, white, x - 0.018, y - 0.026, 0.056, e + 0.005)
  dot(b, f, 0x0859ab, x - 0.018, y - 0.026, 0.038, e + 0.01)
  b.stroke(f, white, x - 0.031, y + 0.049, x - 0.013, y - 0.008, 0.022, e + 0.011)
  b.stroke(f, white, x - 0.017, y, x + 0.042, y, 0.021, e + 0.011)
  b.stroke(f, white, x + 0.042, y, x + 0.066, y - 0.05, 0.02, e + 0.011)
}
function portal(b: Body, f: Face, x: number, entry: boolean) {
  b.rect(f, jet, x, 1.287, 1.454, 2.198, 0.059)
  b.rect(f, 0x283951, x, 1.243, 1.268, 1.944, 0.064)
  b.rect(f, steel, x, 0.314, 1.32, 0.128, 0.066)
  b.rect(f, gold, x, 0.354, 1.32, 0.039, 0.068)
  for (const s of sides) {
    b.rect(f, mask, x + s * 0.55, 1.34, 0.21, 1.917, 0.07)
    b.rect(f, 0xf6b732, x + s * 0.48, 1.318, 0.035, 1.721, 0.076)
    b.stroke(f, gold, x + s * 0.48, 2.08, x + s * 0.54, 2.166, 0.033, 0.077)
  }
  if (!entry) b.rect(f, low, x, 0.235, 1.41, 0.027, 0.072)
}
const leafWidth = 0.666
function leaf(b: Body, x: number, sgn: number, level: number) {
  const f: Face = (u, v, e = 0) => [x + sgn * u, v, -(e + level)]
  b.rect(f, mask, 0, 1.295, leafWidth, 2.114)
  b.rect(f, 0x2d5367, 0, 1.292, leafWidth - 0.089, 1.908, 0.008)
  b.rect(f, 0x182c41, 0, 0.617, 0.548, 0.44, 0.011)
  b.stroke(f, 0x78a3b4, -0.245, 1.76, 0.178, 2.213, 0.099, 0.015)
  b.rect(f, 0x903a44, 0, 2.12, 0.464, 0.075, 0.017)
  b.rect(f, 0xe4c9aa, 0, 2.12, 0.366, 0.018, 0.022)
  b.rect(f, 0xe4bf52, 0.171, 1.14, 0.031, 1.173, 0.024)
  b.stroke(f, gold, 0.171, 1.68, 0.294, 1.748, 0.03, 0.025)
  b.rect(f, steel, 0, 0.322, leafWidth - 0.04, 0.037, 0.026)
}

function flanks(b: Body, deck: boolean, ev: boolean, route: string, dest: string, open: boolean) {
  const seed = hash(route + dest) % 53
  for (const s of sides) {
    const f = side(s, w),
      letter: Face = (u, h, e = 0) => f(u * s, h, e)
    const lo = deck ? 1.156 : 1.067,
      hi = deck ? 2.235 : 2.274
    const x = s === -1 ? 1.618 : 0.49
    if (deck) {
      windowRow(b, f, -5.62, 5.59, 9, 2.87, 3.906, seed + 7)
      b.rect(f, mask, 0, 3.975, 11.51, 0.115, 0.012)
      b.rect(f, high, 0, 4.064, 11.48, 0.037, 0.012)
      livery(b, letter, s * 0.05, 2.547, 1.04)
    } else {
      b.rect(f, jet, 0, 2.363, 11.52, 0.177, 0.012)
      b.rect(f, high, 0, 2.526, 11.56, 0.052, 0.012)
      livery(b, letter, s * x, 0.732, 0.994)
    }
    b.rect(f, low, 0, 0.242, 11.52, 0.085, 0.012)
    b.rect(f, high, 0, lo - 0.123, 11.42, 0.055, 0.013)
    b.rect(f, 0xd6e7bb, 0, lo - 0.072, 11.34, 0.024, 0.014)
    const back = ev ? -5.153 : -4.955
    if (s === -1) {
      const middle = bays(ev)[1]
      windowRow(b, f, ev ? -3.846 : back, middle - 0.74, ev ? 2 : 3, lo, hi, seed + 2)
      windowRow(b, f, middle + 0.744, 4.187, 3, lo, hi, seed + 5)
      for (const u of bays(ev)) {
        portal(b, f, u, u === cabDoor)
        if (!open) for (const sign of sides) leaf(b, u + sign * 0.334, sign, w + 0.086)
      }
      wheelchair(b, letter, ev ? -4.046 : -3.956, 0.806, 0.08)
      wheelchair(b, letter, -(middle + 0.94), 0.798, 0.078)
      // Keep the decal and step clear of both the swept wheel arch and
      // the door jamb. The EV has a shorter front overhang.
      const badge = deck ? 1.857 : 1.58
      b.rect(f, 0x147a79, badge, 0.379, 0.524, 0.131, 0.078)
      b.rect(f, red, badge + 0.218, 0.379, 0.108, 0.131, 0.079)
      // The route strip has its own black backing in the first window.
      b.rect(f, mask, 3.012, 2.024, 2.044, 0.374, 0.065)
      b.text(letter, amber, route, -3.696, 2.024, 0.521, 0.261, 0.071)
      b.text(letter, amber, dest, -2.724, 2.024, 1.266, 0.161, 0.071)
    } else {
      windowRow(b, f, back, 4.43, 8, lo, hi, seed + 3)
      windowRow(b, f, 4.437, 5.63, 1, 0.899, 2.215, seed)
      b.rect(f, jet, 4.97, 1.535, 1.14, 0.033, 0.064)
      b.rect(f, jet, 5.116, 1.873, 0.033, 0.666, 0.064)
      b.rect(f, low, -1.608, 0.649, 0.027, 0.642, 0.021)
      b.rect(f, low, 2.408, 0.649, 0.027, 0.642, 0.021)
      b.rect(f, 0xb5e448, 2.122, 0.764, 0.23, 0.191, 0.02)
      if (ev) {
        dot(b, f, low, 2.034, 0.624, 0.138, 0.027)
        dot(b, f, jet, 2.034, 0.624, 0.092, 0.032)
      }
    }
    if (ev) {
      for (const x of s < 0 ? [-1.87] : [-3.96, -2.13, 3.46]) {
        b.rect(f, low, x, 0.56, 0.036, 0.598, 0.021)
        b.rect(f, high, x + 0.042, 0.555, 0.029, 0.592, 0.022)
      }
      for (let j = 0; j < 5; j++) b.rect(f, 0x4a862e, -5.515, 0.5 + 0.062 * j, 0.33, 0.03, 0.021)
      b.rect(f, jet, 0, 2.731, 11.43, 0.108, 0.017)
      b.rect(f, 0x497b46, 0, 2.671, 11.4, 0.014, 0.021)
    } else {
      b.rect(f, 0x35573b, -5.37, 1.244, 0.629, 1.487, 0.014)
      for (let j = 0; j < 16; j++) b.rect(f, 0x15282c, -5.37, 0.575 + 0.089 * j, 0.61, 0.055, 0.021)
      for (let j = 0; j < 5; j++)
        b.rect(f, jet, -(deck ? 4.947 : 4.58), 0.404 + j * 0.062, deck ? 0.457 : 1.056, 0.032, 0.02)
    }
    const axles = deck ? [-4.107, -2.861, 3.11] : ev ? [-3.06, 3.35] : [-2.872, 3.284]
    for (const x of axles) wheels(b, f, x)
    for (const at of [-5.53, -1.68, 2.29, 5.713]) {
      b.rect(f, ink, at, 0.488, 0.138, 0.084, 0.079)
      b.rect(f, amber, at, 0.488, 0.11, 0.049, 0.084)
    }
    if (deck || !ev) {
      b.tube([5.352, 2.269, s * 1.159], [6.046, 2.248, s * 1.494], 0.04, mask, 5)
      b.tube([6.046, 2.248, s * 1.494], [6.087, 2.0, s * 1.494], 0.036, mask, 5)
      b.box(jet, 6.061, 1.894, s * 1.492, 0.146, 0.452, 0.182)
      b.box(blue, 5.98, 1.9, s * 1.492, 0.026, 0.382, 0.136)
    } else {
      // Camera arms replace the long hanging mirrors on the EV.
      b.tube([5.551, 2.631, s * 1.177], [5.751, 2.603, s * 1.438], 0.046, jet, 5)
      b.box(ink, 5.768, 2.596, s * 1.438, 0.225, 0.13, 0.099)
      b.box(blue, 5.646, 2.59, s * 1.438, 0.019, 0.061, 0.056)
    }
  }
}
function roof(b: Body, deck: boolean, ev: boolean, base: number) {
  const f: Face = (u, h, e = 0) => [u, base + e, h]
  if (ev) {
    const pod: Section = [-0.482, 4.472, base, 0.85, 0.152]
    b.shell(
      pod,
      [
        [[-0.382, 4.371, base + 0.186, 0.8, 0.118], lime],
        [[-0.266, 4.218, 3.25, 0.728, 0.137], high],
      ],
      lime,
    )
    b.rect(f, low, 1.98, 0, 3.87, 1.173, 3.251 - base)
    for (let j = 0; j < 8; j++) b.rect(f, lime, 0.268 + j * 0.473, 0, 0.44, 1.07, 3.256 - base)
    b.rect(f, jet, -5.151, 0, 0.087, 1.818, 0.007)
  }
  const x = ev ? -2.608 : -1.726
  const h = deck ? 4.38 : ev ? 3.206 : 3.24
  const top = (u: number, v: number, e = 0): P => [x + u, h + e, v]
  b.shell(
    [x - 1.879, x + 1.817, base - 0.012, 0.862, 0.123],
    [
      [[x - 1.78, x + 1.732, h - 0.036, 0.829, 0.146], ev ? high : steel],
      [[x - 1.741, x + 1.68, h, 0.81, 0.138], ev ? lime : cream],
    ],
    0xb2ccca,
  )
  for (const u of [-0.966, -0.146, 0.675]) {
    dot(b, top, jet, u, 0, 0.382, 0.008, 12)
    dot(b, top, steel, u, 0, 0.302, 0.018, 10)
    dot(b, top, jet, u, 0, 0.223, 0.022, 8)
    dot(b, top, steel, u, 0, 0.117, 0.028)
  }
  for (const s of sides)
    for (let i = 0; i < 13; i++) {
      b.rect(top, ink, -1.491 + 0.236 * i, 0.6 * s, 0.079, 0.213, 0.015)
    }
  for (const u of ev ? [-5.007] : [2.662, -4.603]) {
    b.rect(f, steel, u, 0, 0.924, 0.806, 0.019)
    b.rect(f, cream, u, 0, 0.845, 0.752, 0.032)
    b.rect(f, jet, u, 0, 0.684, 0.622, 0.038)
  }
}

function led(b: Body, f: Face, route: string, dest: string, x: number, y: number, ev: boolean) {
  b.rect(f, mask, x, y, 2.268, 0.47, 0.036)
  // A short display needs air either side of the letters. Split a longer
  // interchange name at a word boundary, as on the actual front LED.
  const stop = dest.replace(/\s+/g, ' ').toUpperCase()
  const split = Array.from(stop.matchAll(/[ /]/g), (m) => m.index!).sort(
    (a, b) => Math.abs(a - stop.length * 0.5) - Math.abs(b - stop.length * 0.5),
  )[0]
  const numWidth = route.length > 3 ? 0.722 : route.length > 2 ? 0.67 : 0.558
  const rest = 2.12 - numWidth - 0.096
  const location = x + (ev ? -1 : 1) * (numWidth + 0.096) * 0.5
  const number = x + (ev ? 1 : -1) * (2.12 - numWidth) * 0.5
  const glow = 0xffb425
  b.text(f, glow, route, number, y, numWidth, 0.337, 0.052)
  if (stop.length > 12 && split) {
    b.text(f, glow, stop.slice(0, split), location, y + 0.097, Math.min(split * 0.168, rest), 0.143, 0.052)
    b.text(
      f,
      glow,
      stop.slice(split + 1),
      location,
      y - 0.097,
      Math.min((stop.length - split - 1) * 0.168, rest),
      0.143,
      0.052,
    )
  } else
    b.text(
      f,
      glow,
      stop,
      location,
      y,
      Math.min(stop.length * 0.218, rest),
      stop.length > 10 ? 0.208 : 0.252,
      0.052,
    )
}
function nose(b: Body, deck: boolean, ev: boolean, route: string, dest: string, plate: string) {
  const y = deck ? 2.467 : ev ? 2.659 : 2.508
  // Continuous curved windscreen, with a few degrees of rake above the
  // driver. The upper window on an A95 shares the lower screen's surround.
  const f: Face = (u, v, e = 0) => [5.997 - 0.051 * u * u - 0.06 * Math.max(0, v - 1.04) + e, v, -u]
  const arc = [-1.19, -0.785, -0.404, 0, 0.404, 0.785, 1.19]
  for (let i = 1; i < arc.length; i++) {
    const l = arc[i - 1],
      r = arc[i]
    const curve = (u: number) => u * u * 0.186
    const panel = (a: number, c: number, base: number, top: number, e: number, color: number, bend = 0) => {
      b.face(
        color,
        f(a, base + bend * curve(a), e),
        f(c, base + bend * curve(c), e),
        f(c, top + curve(c) * 0.09, e),
        f(a, top + curve(a) * 0.09, e),
      )
    }
    panel(l, r, ev ? 0.812 : 0.757, deck ? 4.08 : y + 0.293, 0.017, mask, ev ? 0.64 : 0.45)
    panel(l * 0.935, r * 0.935, 1.037, y - 0.255, 0.028, glass, 0.468)
    panel(l * 0.935, r * 0.935, y - 0.526, y - 0.27, 0.033, marine)
    panel(l * 0.936, r * 0.936, y - 0.313, y - 0.27, 0.034, 0x5791a6)
    if (deck) {
      panel(l * 0.943, r * 0.943, 2.786, 3.96, 0.03, 0x1c405e, 0.126)
      panel(l * 0.943, r * 0.943, 3.6, 3.941, 0.031, 0x325976, 0.21)
      panel(l * 0.943, r * 0.943, 3.911, 3.964, 0.032, blue)
    }
  }
  b.rect(f, shade, 0, 1.129, 2.04, 0.185, 0.051)
  b.rect(f, jet, 0, 1.032, 1.973, 0.133, 0.053)
  b.rect(f, gold, 0.43, 1.71, 0.032, 1.12, 0.043)
  b.rect(f, jet, -0.531, 1.389, 0.425, 0.386, 0.04)
  // Bus captain behind the right-hand wheel.
  passenger(b, f, -0.584, 1.315, 9, 0.048)
  dot(b, f, mask, -0.582, 1.354, 0.177, 0.073)
  dot(b, f, 0x42617c, -0.582, 1.354, 0.143, 0.078)
  dot(b, f, jet, -0.582, 1.354, 0.059, 0.082)
  for (const s of sides) {
    if (deck) {
      b.rect(f, ink, s * 0.797, 2.997, 0.283, 0.294, 0.051)
      b.rect(f, ink, s * 0.38, 2.997, 0.27, 0.294, 0.051)
      b.stroke(f, 0x82b8c7, s * 0.144, 3.004, s * 0.954, 3.004, 0.026, 0.061)
      passenger(b, f, s * 0.557, 2.977, 4 + s, 0.063)
    }
    b.stroke(f, ink, s * 0.027, 1.152, s * 0.707, 1.407, 0.038, 0.104)
    b.stroke(f, tyre, s * 0.375, 1.303, s * 0.974, 1.538, 0.055, 0.111)
    b.stroke(f, steel, s * 0.392, 1.281, s * 0.946, 1.506, 0.012, 0.118)
    b.stroke(f, blue, s * 0.956, 1.288, s * 0.997, y - 0.31, 0.037, 0.071)
    // Black mask bends up to the corners. A chrome edge separates the
    // painted nose and the cooling grille.
    const edge = ev ? 0.184 : 0.103
    b.stroke(f, white, 0, 0.858, 0.594 * s, 0.861, 0.027, 0.076)
    b.stroke(f, white, 0.59 * s, 0.861, 1.138 * s, 0.86 + edge, 0.027, 0.076)
    if (ev) {
      b.face(
        mask,
        f(0.47 * s, 0.51, 0.014),
        f(1.14 * s, 0.686, 0.014),
        f(1.165 * s, 0.875, 0.014),
        f(0.47 * s, 0.636, 0.014),
      )
      b.face(jet, f(0.873 * s, 0.238, 0.015), f(1.099 * s, 0.259, 0.018), f(1.064 * s, 0.55, 0.017))
      b.stroke(f, white, 0.621 * s, 0.615, 1.114 * s, 0.804, 0.046, 0.029)
      dot(b, f, lamp, 0.833 * s, 0.611, 0.048, 0.04)
      dot(b, f, lamp, 0.691 * s, 0.562, 0.034, 0.04)
    } else if (deck) {
      b.face(
        jet,
        f(0.664 * s, 0.471, 0.035),
        f(1.123 * s, 0.495, 0.035),
        f(1.126 * s, 0.812, 0.029),
        f(0.698 * s, 0.692, 0.033),
      )
      b.stroke(f, lamp, 0.746 * s, 0.661, 1.116 * s, 0.78, 0.044, 0.045)
      b.stroke(f, white, 0.805 * s, 0.581, 1.072 * s, 0.642, 0.104, 0.058)
      b.rect(f, amber, 1.069 * s, 0.569, 0.084, 0.066, 0.065)
    } else {
      b.face(
        ink,
        f(0.641 * s, 0.462, 0.03),
        f(1.147 * s, 0.468, 0.03),
        f(1.114 * s, 0.735, 0.03),
        f(0.716 * s, 0.659, 0.03),
      )
      b.stroke(f, white, 0.727 * s, 0.587, 1.06 * s, 0.635, 0.116, 0.048)
      dot(b, f, amber, 1.066 * s, 0.59, 0.047, 0.061)
    }
    b.rect(f, jet, s * 0.312, 0.455, 0.615, 0.03, 0.028)
    b.rect(f, shade, s * 0.334, 0.213, 0.702, 0.067, 0.027)
    b.rect(f, amber, s * 1.007, deck ? 4.035 : y + 0.257, 0.078, 0.034, 0.14)
  }
  b.face(
    0x437e98,
    f(0.082, y - 0.355, 0.079),
    f(0.21, y - 0.355, 0.079),
    f(-0.391, 1.541, 0.079),
    f(-0.517, 1.541, 0.079),
  )
  if (deck) b.stroke(f, 0x5184a2, -0.175, 2.898, 0.255, 3.923, 0.1, 0.095)
  const display: Face = (u, v, e = 0) => f(u, v, e + 0.088 + u * u * 0.051)
  led(b, display, route, dest, 0, y, ev)
  wheelchair(b, f, 0.968, 1.137, 0.095)
  livery(b, f, 0, 0.958, 0.292, 0.075, white)
  if (ev) b.rect(f, jet, 0, 0.66, 0.271, 0.104, 0.022)
  else if (deck) b.rect(f, steel, 0, 0.626, 0.327, 0.075, 0.032)
  else {
    dot(b, f, shade, 0, 0.609, 0.111, 0.031)
    dot(b, f, white, 0, 0.609, 0.057, 0.036)
  }
  trim(b, f, plate, 0.334, false)
}
function tail(b: Body, deck: boolean, ev: boolean, route: string, dest: string, plate: string) {
  const f = front(-1, 5.939),
    top = deck ? 4.004 : 2.834
  // Dark grille and glass form a tall, tapered panel on the A95.
  const bottom = deck ? 1.265 : ev ? 0.991 : 1.288
  b.face(
    mask,
    f(-0.914, bottom, 0.02),
    f(0.914, bottom, 0.02),
    f(1.096, bottom + 0.213, 0.02),
    f(1.156, top, 0.02),
    f(-1.156, top, 0.02),
    f(-1.096, bottom + 0.213, 0.02),
  )
  const glassBottom = deck ? 2.89 : 1.605
  b.rect(f, glass, 0, (glassBottom + top) * 0.5 - 0.07, 2.113, top - glassBottom - 0.146, 0.028)
  for (const s of sides) {
    b.stroke(f, marine, s * 0.915, glassBottom + 0.057, s * 0.796, top - 0.196, 0.17, 0.041)
    b.rect(f, mask, s * 1.029, 0.763, 0.228, 0.892, 0.023)
    for (const [i, tint] of [red, white, red, amber, red].entries()) {
      b.rect(f, tint, 1.027 * s, 0.426 + i * 0.167, 0.192, 0.118, 0.029)
      b.rect(f, i === 3 ? lamp : 0xff9b97, 1.027 * s, 0.457 + i * 0.167, 0.121, 0.025, 0.039)
    }
    b.rect(f, red, 0.934 * s, top - 0.08, 0.133, 0.051, 0.04)
    b.rect(f, red, 0.739 * s, 0.268, 0.203, 0.04, 0.041)
  }
  for (let i = 0; i < (deck ? 7 : 3); i++)
    b.rect(f, 0x394550, 0, bottom + 0.095 + i * (deck ? 0.144 : 0.078), 1.861, deck ? 0.079 : 0.039, 0.043)
  b.rect(f, red, 0, top - 0.088, 0.708, 0.054, 0.046)
  led(b, front(-1, 5.963), route, dest, 0, top - 0.552, false)
  livery(b, f, 0, deck ? 2.538 : ev ? 1.424 : 1.092, 0.513, 0.065, deck || ev ? white : mask)
  dot(b, f, white, -0.68, 0.762, 0.14, 0.051)
  b.text(f, ink, '60', -0.68, 0.757, 0.204, 0.139, 0.06)
  b.rect(f, low, 0, 0.446, 1.394, 0.034, 0.037)
  b.rect(f, shade, 0, 0.187, 2.179, 0.081, 0.026)
  trim(b, f, plate, 0.651, true)
}

export function busBody(route: string, dest: string, open = false) {
  const b = new Body(),
    ev = batteryBus(route),
    deck = !singleDeck(route)
  const base = deck ? 4.154 : ev ? 2.978 : 2.985
  const plate = numberPlate(route, deck ? 5700 : ev ? 3100 : 1050)
  const body: [Section, number][] = [
    [[-5.934, 5.915, 0.306, w, 0.128], low],
    [[-5.934, 5.959, 0.679, w, 0.119], lime],
    [[-5.934, 5.943, 0.965, w, 0.142], lime],
    [[-5.934, 5.875, 2.23, w, 0.147], lime],
    [[-5.934, 5.817, 2.652, w, 0.14], ev ? mask : lime],
  ]
  if (deck) body.push([[-5.934, 5.793, 2.809, w, 0.157], lime], [[-5.934, 5.725, 3.962, w, 0.157], mask])
  body.push(
    [[-5.921, deck ? 5.698 : 5.803, base - 0.114, w - 0.018, 0.149], lime],
    [[-5.837, deck ? 5.625 : 5.741, base - 0.024, w - 0.071, 0.156], high],
    [[-5.782, deck ? 5.568 : 5.7, base, w - 0.139, 0.17], lime],
  )
  b.shell([-5.671, 5.837, 0.16, 1.204, 0.176], body, lime)
  flanks(b, deck, ev, route, dest, open)
  roof(b, deck, ev, base)
  nose(b, deck, ev, route, dest, plate)
  tail(b, deck, ev, route, dest, plate)
  skirt(b, ev, open)
  const geometry = b.geo()
  geometry.scale(1 / 12, 1 / 12, 1 / 12)
  geometry.computeBoundingSphere()
  return geometry
}

// Parked buses share one alternative shell per destination. The door leaves
// alone move. All visible doors in the street cost one additional draw.
export const doorFraction = (t: number) => smooth(0, 0.118, t) * (1 - smooth(0.84, 0.986, t))
let panel: T.BufferGeometry | undefined
export class BusDoors {
  readonly mesh
  private leaf = new T.Object3D()
  constructor() {
    if (!panel) {
      const b = new Body()
      leaf(b, 0, 1, 0)
      panel = b.geo()
    }
    this.mesh = new T.InstancedMesh(panel, mat, 96)
    this.mesh.frustumCulled = false
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.visible = false
    this.mesh.count = 0
  }
  begin() {
    this.mesh.count = 0
  }
  place(body: T.Matrix4, route: string, phase: number) {
    const p = doorFraction(phase),
      o = this.leaf
    for (const hatch of bays(batteryBus(route))) {
      for (const sign of sides) {
        if (this.mesh.count >= this.mesh.instanceMatrix.count) return
        const entry = hatch === cabDoor
        const across = entry ? 0.26 * p : 0.632 * p
        const depth = (entry ? 0.019 : 0.144) * Math.min(1, p * 6)
        o.position.set((hatch + sign * (0.334 + across)) / 12, 0, -(w + 0.086 + depth) / 12)
        o.scale.set((entry ? 1 - 0.805 * p : 1) / 12, 1 / 12, 1 / 12)
        o.updateMatrix()
        o.matrix.premultiply(body)
        this.mesh.setMatrixAt(this.mesh.count++, o.matrix)
      }
    }
  }
  end() {
    this.mesh.visible = this.mesh.count > 0
    if (!this.mesh.count) return
    const a = this.mesh.instanceMatrix
    a.clearUpdateRanges()
    a.addUpdateRange(0, 16 * this.mesh.count)
    a.needsUpdate = true
  }
}

// At the far kerb a wheel is only a few pixels across. Use facets and
// printed side panels instead of regenerating a full bus for every number.
// The colours, door positions, silhouette, height and axles survive the cut.
export function distantBus(single: boolean, electric: boolean) {
  const b = new Body()
  const base = single ? 2.978 : 4.154
  const frontEnd = single ? 5.82 : 5.72
  b.shell(
    [-5.9, 5.93, 0.195, 1.252, 0.147],
    [
      [[-5.93, 5.944, 0.95, w, 0.147], lime],
      [[-5.93, frontEnd, base - 0.083, w, 0.147], lime],
      [[-5.86, frontEnd - 0.073, base, 1.206, 0.161], high],
    ],
    lime,
  )
  b.box(
    electric ? high : 0xc4cac4,
    electric ? -1.45 : -1.05,
    base + (electric ? 0.1245 : single ? 0.1325 : 0.136),
    0,
    electric ? 5.33 : 3.24,
    electric ? 0.307 : single ? 0.315 : 0.236,
    1.69,
  )
  const nose: Face = (u, y, e = 0) => [
    (electric ? 6.035 : 5.967) - ((5.944 - frontEnd) * Math.max(0, y - 0.95)) / (base - 1.033) + e,
    y,
    -u,
  ]
  const rear = front(-1, 5.951)
  b.rect(nose, jet, 0, single ? 1.811 : 2.427, 2.346, single ? 1.946 : 3.192)
  b.rect(nose, glass, 0, 1.608, 2.166, 1.115, 0.018)
  if (!single) b.rect(nose, glass, 0, 3.369, 2.126, 1.057, 0.018)
  b.rect(nose, amber, electric ? 0.757 : -0.757, 2.442, 0.53, 0.291, 0.026)
  b.rect(nose, amber, electric ? -0.324 : 0.324, 2.442, 1.296, 0.098, 0.026)
  b.rect(rear, jet, 0, base - 0.796, 2.288, 1.279)
  b.rect(rear, amber, -0.72, base - 0.71, 0.56, 0.31, 0.064)
  b.rect(rear, amber, 0.34, base - 0.71, 1.29, 0.11, 0.064)
  skirt(b, electric, false, true)
  for (const s of sides) {
    const f = side(s, w + 0.023)
    const arm = electric ? 5.88 : 6.134
    const tip = (electric ? 1.4875 : 1.583) * s
    const y = electric ? 2.65 : 2.24
    b.face(jet, [5.57, y, s * w], [arm, y, tip], [arm, y - (electric ? 0.14 : 0.55), tip], [5.57, y - 0.07, s * w])
    b.rect(nose, mask, s * 0.886, 0.611, 0.531, 0.317, 0.04)
    b.rect(nose, white, s * 0.886, 0.661, 0.432, 0.13, 0.06)
    b.rect(rear, red, s * 1.041, 0.746, 0.217, 0.61, 0.03)
    b.rect(f, jet, 0, 1.874, 11.59, electric ? 1.738 : 1.593)
    if (!single) b.rect(f, jet, 0, 3.37, 11.56, 1.226)
    for (let j = 0; j < 9; j++) {
      const x = (j - 4) * 1.24
      b.rect(f, glass, x, 1.664, 1.171, 1.065, 0.015)
      if (!single) b.rect(f, glass, x, 3.383, 1.171, 1.039, 0.015)
    }
    if (s === -1)
      for (const x of bays(electric)) {
        b.rect(f, mask, x, 1.296, 1.411, 2.166, 0.05)
        b.rect(f, marine, x, 1.327, 1.13, 1.84, 0.068)
        b.rect(f, mask, x, 1.327, 0.092, 1.89, 0.078)
      }
    const cx = single ? (s === -1 ? 1.587 : 0.48) : 0,
      cy = single ? 0.72 : 2.542
    b.rect(f, jet, cx, cy, 1.983, 0.285, 0.036)
    b.rect(f, red, cx, cy, 0.448, 0.396, 0.043)
    const axles = single ? (electric ? [-3.06, 3.35] : [-2.872, 3.284]) : [-4.107, -2.861, 3.11]
    for (const x of axles) {
      dot(b, f, tyre, x, 0.497, 0.497, 0.037, 8)
      dot(b, f, steel, x, 0.497, 0.304, 0.045, 6)
    }
  }
  const geo = b.geo()
  geo.scale(1 / 12, 1 / 12, 1 / 12)
  return geo
}
