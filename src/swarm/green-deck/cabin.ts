// Seats, stairs, poles and people behind the glass. Colours are a shade
// cooler than daylight so an untinted opening still reads as tinted glass.
import type { Body, P } from '../../coachwork'
import { glazing, stairs, type Plan } from './coach'

const wall = 1.215
const lining = 0x7d9a9e,
  floor = 0x3d5560,
  ceiling = 0x9db4b3,
  light = 0xf4f6dc
const pole = 0xf2b632,
  dark = 0x1c2c3e
const blue = 0x2f6da6,
  violet = 0x5a5b9d,
  priority = 0xb43b49
const sides = [-1, 1] as const

// Horizontal sheet, or a vertical panel along the coach.
function sheet(b: Body, color: number, x0: number, x1: number, y: number, z0: number, z1: number) {
  b.face(color, [x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0])
}
function panel(b: Body, color: number, x0: number, x1: number, y0: number, y1: number, z: number) {
  b.face(color, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z])
}
function bulkhead(b: Body, color: number, x: number, y0: number, y1: number, z0: number, z1: number) {
  b.face(color, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0])
}

function person(b: Body, x: number, y: number, z: number, seed: number, scale = 1) {
  const hair = [0x16253a, 0x27324a, 0x122434, 0x5b4038, 0x8a9096][(seed * 3) % 5]
  const skin = [0xbc9376, 0x966e5b, 0xd0ab88, 0x7a5140][(seed * 5) % 4]
  const shirt = [0x2a97a4, 0xd98a5a, 0xe6ead8, 0xc9556a, 0x74a85a, 0xe5bb4c, 0x9a83c4][seed % 7]
  const box = (h: number, dx: number, dz: number): P[] =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + u * dx, y + h * scale, z + v * dz])
  const waist = box(0, 0.115, 0.17),
    chest = box(0.38, 0.115, 0.2),
    neck = box(0.5, 0.06, 0.09)
  b.connect(waist, chest, shirt)
  b.connect(chest, neck, shirt)
  const ring = (h: number, r: number): P[] =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3
      return [x + 0.025 + Math.cos(a) * r, y + h * scale, z + Math.sin(a) * r]
    })
  const jaw = ring(0.49, 0.066),
    brow = ring(0.67, 0.1),
    crown = ring(0.755, 0.052)
  // Face forwards; hair wraps the back of the head.
  b.connect(jaw, brow, [skin, skin, hair, hair, skin, skin])
  b.connect(brow, crown, hair)
  b.face(hair, ...crown)
}

// Two moulded seats sharing one frame.
function pair(b: Body, x: number, y: number, s: number, color: number, trim: number, handle = true) {
  const cushion = y + 0.44,
    top = y + 1.06
  for (const i of [0, 1]) {
    const z0 = s * (0.35 + i * 0.425),
      z1 = z0 + s * 0.4,
      paint = i ? color : trim
    b.face(paint, [x - 0.17, cushion, z0], [x - 0.17, cushion, z1], [x - 0.29, top, z1], [x - 0.29, top, z0])
  }
  const z0 = s * 0.35,
    z1 = s * 1.175
  b.face(dark, [x - 0.23, cushion - 0.1, z0], [x - 0.23, cushion - 0.1, z1], [x - 0.35, top, z1], [x - 0.35, top, z0])
  sheet(b, color, x - 0.35, x - 0.29, top, z0, z1)
  sheet(b, color, x - 0.18, x + 0.24, cushion, s * 0.35, s * 1.175)
  // Too high to see from the street upstairs.
  if (y < 2) bulkhead(b, dark, x + 0.24, cushion - 0.12, cushion, s * 0.35, s * 1.175)
  // Grab handle on the aisle corner, on alternate rows.
  if (handle) bulkhead(b, pole, x - 0.36, top - 0.05, top + 0.055, s * 0.35, s * 0.44)
}

function upright(b: Body, x: number, z: number, y0: number, y1: number) {
  b.tube([x, y0, z], [x, y1, z], 0.02, pole, 3)
}

export function cabin(b: Body, plan: Plan) {
  const { deck, ev, doors, seed } = plan
  const ground = 0.36,
    head = deck ? 2.3 : 2.5
  const { rear, front } = stairs
  const sill = deck ? 1.156 : 1.067
  const nearDoor = (x: number, room = 0.98) => doors.some((d) => Math.abs(x - d) < room)

  sheet(b, floor, -5.8, 5.72, ground, -wall, wall)
  // Lower ceiling. On a double-decker it stops around the stairwell.
  const hole = (color: number, y: number, end: number) => {
    sheet(b, color, -5.8, end, y, -wall, 0.58)
    sheet(b, color, -5.8, rear, y, 0.58, wall)
    sheet(b, color, front, end, y, 0.58, wall)
  }
  if (deck) hole(ceiling, head, 5.7)
  else sheet(b, ceiling, -5.8, 5.7, head, -wall, wall)
  for (const s of sides) sheet(b, light, -5.3, deck && s > 0 ? rear : 4.2, head - 0.012, s * 0.5, s * 0.6)
  b.tube([-5, head - 0.17, -0.36], [4.1, head - 0.17, -0.36], 0.018, pole, 3)
  // Inner trim below the glass, split around the doors on the kerb side.
  panel(b, lining, -5.8, 5.6, ground, sill, wall)
  let from = -5.8
  for (const x of [...doors].reverse()) {
    panel(b, lining, from, x - 0.64, ground, sill, -wall)
    from = x + 0.64
  }
  bulkhead(b, lining, -5.78, ground, head, -wall, wall)
  // Air ducts hide the outer skin above the glass.
  for (const s of sides) {
    panel(b, ceiling, -5.8, 5.5, deck ? 2.23 : 2.27, deck ? 2.42 : head, s * wall)
    // Line the pillars between openings too.
    const gaps = glazing(plan)
      .filter((g) => g[0] === s && g[3] < 2)
      .map((g) => [g[1], g[2]])
    if (s < 0) gaps.push(...doors.map((x) => [x - 0.634, x + 0.634]))
    gaps.sort((m, n) => m[0] - n[0])
    let edge = -5.8
    for (const [a, z] of [...gaps, [5.72, 0]]) {
      if (a > edge) panel(b, lining, edge, a, sill, 2.28, s * wall)
      edge = z
    }
  }

  // Seats on a raised rear floor. The bay opposite the exit stays free for a
  // wheelchair or pram.
  const step = -2.2
  sheet(b, floor, -5.8, step, ground + 0.2, -wall, wall)
  bulkhead(b, pole, step, ground + 0.13, ground + 0.2, -wall, wall)
  // At most eight riders, so the longest destination keeps to the phone budget.
  let n = seed,
    riders = 0
  const rows = ev ? [3.35, 2.45, 1.55, 0.65, -2.6, -3.5, -4.4, -5.2] : [3.35, 2.45, 1.55, 0.65, -2.55, -3.4, -4.25, -5.1]
  for (const x of rows)
    for (const s of sides) {
      n++
      if (s < 0 && nearDoor(x)) continue
      if (s > 0 && deck && x > rear - 0.3) continue
      const y = ground + (x < step ? 0.2 : 0)
      const reserved = x > 0 && x < 2
      pair(b, x, y, s, reserved ? priority : blue, reserved ? priority : violet)
      if (n % 5 < 2 && riders++ < 3) person(b, x - 0.05, y + 0.44, s * (n % 2 ? 0.975 : 0.55), n)
    }
  panel(b, blue, -1.35, -0.95, ground + 0.5, ground + 1.35, wall - 0.05)
  for (const x of doors) {
    if (x > 4) continue
    for (const s of sides) upright(b, x + s * 0.72, -0.62, ground, head)
  }

  // The captain sits behind the right-hand wheel, beside a half-height door.
  bulkhead(b, 0x4c6470, 4.42, ground, head, 0.22, wall)
  panel(b, 0x4c6470, 4.42, 5.35, ground, 1.32, 0.22)
  bulkhead(b, dark, 4.62, 0.9, 1.72, 0.37, 0.8)
  person(b, 4.8, 0.98, 0.584, 9)
  b.face(0x263451, [5.2, 1.2, 0.2], [5.2, 1.2, wall - 0.05], [5.8, 1.16, wall - 0.1], [5.8, 1.16, 0.2])
  const wheel = (r: number): P[] =>
    Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4
      return [5.17 - 0.1 * Math.sin(a), 1.36 + r * Math.sin(a) * 0.8, 0.584 + r * Math.cos(a)]
    })
  b.connect(wheel(0.21), wheel(0.165), dark)
  // Fare reader and the pole people hold while they tap.
  upright(b, 5.38, -0.42, ground, head)
  b.box(0x3f4e58, 5.38, 1.33, -0.47, 0.13, 0.24, 0.09)
  bulkhead(b, 0x79f0bd, 5.31, 1.32, 1.42, -0.505, -0.435)
  upright(b, 4.3, -0.42, ground, head)

  if (!deck) return
  const upper = 2.42,
    roof = 4.03
  hole(floor, upper, 5.55)
  sheet(b, ceiling, -5.7, 5.52, roof, -wall, wall)
  for (const s of sides) {
    sheet(b, light, -5.4, 5.1, roof - 0.012, s * 0.46, s * 0.56)
    panel(b, lining, -5.8, 5.45, upper, 2.87, s * wall)
    panel(b, ceiling, -5.8, 5.5, 3.89, roof, s * wall)
  }
  bulkhead(b, lining, -5.76, upper, roof, -wall, wall)
  // Eight risers, a closed side and a sloping rail.
  const steps = 8,
    run = (front - rear) / steps,
    rise = (upper - ground) / steps
  for (let i = 0; i < steps; i++) {
    const x = front - i * run,
      y = ground + (i + 1) * rise
    bulkhead(b, lining, x, y - rise, y, 0.6, wall)
    bulkhead(b, pole, x + 0.003, y - 0.035, y, 0.6, wall)
    sheet(b, floor, x - run, x, y, 0.6, wall)
  }
  b.face(0x5d7a82, [front, ground, 0.59], [rear, ground, 0.59], [rear, upper, 0.59], [front, ground + rise, 0.59])
  b.tube([front, ground + 0.95, 0.57], [rear + 0.8, head, 0.57], 0.02, pole, 3)
  // A rail keeps the upstairs aisle clear of the stairwell.
  b.tube([rear, upper + 0.9, 0.58], [front, upper + 0.9, 0.58], 0.02, pole, 3)
  for (const x of [rear, front]) upright(b, x, 0.58, upper, upper + 0.9)
  let upstairs = 0
  for (let i = 0; i < 12; i++) {
    const x = 4.72 - i * 0.875
    for (const s of sides) {
      n++
      if (s > 0 && x > rear - 0.3 && x - 0.36 < front) continue
      pair(b, x, upper, s, blue, violet, !(i % 2))
      // The front row is the best seat on the bus. Keep it busy.
      if (!i || (n % 7 < 2 && upstairs++ < 3)) person(b, x - 0.05, upper + 0.44, s * (n % 2 ? 0.975 : 0.55), n * 3)
    }
  }
  // Safety rail and dashboard shelf behind the upper windscreen.
  b.tube([5.42, upper + 0.72, -1.1], [5.42, upper + 0.72, 1.1], 0.02, pole, 3)
  sheet(b, 0x263451, 5.3, 5.68, upper + 0.38, -1.12, 1.12)
}
