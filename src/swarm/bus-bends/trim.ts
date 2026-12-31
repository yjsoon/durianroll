import { front, side, type Body } from '../../coachwork'

// A recessed kick panel runs between the wheels. Keep clear of the
// leaf tracks on the nearside and carry the line up around the tail.
export function skirt(b: Body, electric: boolean, parked: boolean, far = false) {
  const enamel = 0x23433e,
    edge = 0xbce84c
  for (const s of [-1, 1]) {
    const f = side(s, 1.273)
    const left = s > 0 ? -2.23 : electric ? 0.24 : -0.06
    const right = 2.47
    b.face(
      enamel,
      f(left, 0.18, 0.033),
      f(right, 0.18, 0.033),
      f(right, 0.49, 0.033),
      f(right - 0.34, 0.382, 0.033),
      f(left, 0.382, 0.033),
    )
    b.rect(f, enamel, -5.255, 0.283, 1.05, 0.19, 0.033)
    if (far) continue
    b.rect(f, edge, (left + right) / 2, 0.21, right - left, 0.024, 0.036)
    for (let i = 0; i < 4; i++) {
      const x = right - 0.114 - 0.097 * i
      b.stroke(f, 0x58766b, x, 0.264, x + 0.048, 0.36, 0.042, 0.039)
    }
  }
  const tail = front(-1, 5.939)
  b.rect(tail, enamel, 0, 0.27, 2.27, 0.2, 0.048)
  b.rect(tail, edge, 0, 0.203, 2.1, 0.035, 0.051)
  if (far) return
  for (const s of [-1, 1]) {
    b.rect(tail, parked ? 0xff372c : 0x8d2836, s * 0.97, 0.29, 0.232, 0.068, 0.057)
    if (parked) b.rect(tail, 0xff6754, s * 1.028, 0.846, 0.112, 0.71, 0.06)
  }
  // Reflective threshold and contrasting grab rails show where to board.
  if (parked) {
    const door = side(-1, 1.273)
    b.rect(door, 0xffda45, 4.932, 0.397, 1.027, 0.082, 0.081)
    for (const s of [-1, 1]) {
      b.rect(door, 0xffda45, 4.932 + s * 0.427, 1.22, 0.045, 1.56, 0.079)
      b.rect(door, 0x77f4cf, 4.932 + s * 0.427, 1.48, 0.064, 0.208, 0.081)
    }
  }
}
