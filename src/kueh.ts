import { Art, gem, orb, pipe } from './art'

export const firstKueh = 93
export const pastries = [
  ['Kueh lapis', 0.117, 'Peel one layer at a time!'],
  ['Ang ku kueh', 0.108, 'Huat ah!'],
  ['Ondeh ondeh', 0.123, 'Gula melaka inside!'],
  ['Kueh salat', 0.112, 'Save the green part!'],
] as const

// Cut pieces on folded banana leaves. Even the loose one on the floor
// has the same nine layers or tortoise stamp as the turntable model.
export function kueh(k: number, far = false) {
  const a = new Art()
  const paper = 0x457a31,
    light = 0x84b032
  a.box(paper, 0, 0.034, 0, 0.983, 0.039, 0.719)
  if (!far) {
    for (const side of [-1, 1]) {
      a.box(0x689b2c, 0.477 * side, 0.059, 0, 0.047, 0.014, 0.717, 0, 0.36 * side)
      for (let j = -3; j <= 3; j++)
        a.box(light, j * 0.121, 0.055, 0.171 * side, 0.011, 0.006, 0.366, 0.26 * side)
    }
    a.box(light, 0, 0.057, 0, 0.97, 0.011, 0.021)
  }
  if (k === firstKueh) {
    const layers = [0xbe3382, 0xfee2b8, 0x369d67, 0x6bea96, 0xfff0cd, 0xffb124, 0xff7110, 0xffe3bf, 0xf53753]
    const n = far ? 3 : 9
    for (let i = 0; i < n; i++)
      a.box(
        layers[far ? i * 4 : i],
        0.009 * Math.sin(i),
        0.062 + ((i + 0.5) * 0.532) / n,
        0,
        0.717,
        0.533 / n,
        0.55,
      )
    if (!far) a.box(0xffafa1, -0.098, 0.597, 0.22, 0.401, 0.005, 0.017)
  } else if (k === firstKueh + 1) {
    // Embossed tortoise shell, with the stamp slightly lighter than the dough.
    a.add(far ? gem : orb, 0xf03324, 0, 0.206, 0, 0.86, 0.295, 0.637)
    a.add(pipe, 0xcd171a, 0, 0.102, 0, 0.857, 0.084, 0.627)
    if (!far) {
      for (let j = 0; j < 16; j++) {
        const t = (j * Math.PI) / 8
        a.add(gem, 0xff4f1d, 0.393 * Math.sin(t), 0.14, 0.285 * Math.cos(t), 0.109, 0.143, 0.089, t)
      }
      for (let j = 0; j < 6; j++) {
        const t = (j * Math.PI) / 3
        a.add(gem, 0xd51b10, 0.218 * Math.sin(t), 0.313, 0.163 * Math.cos(t), 0.202, 0.057, 0.137, t)
      }
      a.add(gem, 0xff702e, 0, 0.361, 0, 0.228, 0.039, 0.205)
      a.box(0xc6240b, 0, 0.378, 0, 0.087, 0.008, 0.019)
      a.box(0xc6240b, 0, 0.378, 0, 0.021, 0.008, 0.083)
    }
  } else if (k === firstKueh + 2) {
    for (const [x, z] of [
      [-0.203, 0.137],
      [0.206, 0.119],
      [0, -0.154],
    ]) {
      a.add(far ? gem : orb, 0x88bf35, x, 0.246, z, 0.397, 0.381, 0.393)
      if (!far)
        for (let j = 0; j < 17; j++) {
          const y = 0.98 - j * 0.089,
            r = Math.sqrt(1 - y * y) * 0.191,
            t = j * 2.4
          a.add(
            gem,
            j % 4 ? 0xfff7dc : 0xe0ecd0,
            x + r * Math.sin(t),
            0.249 + 0.185 * y,
            z + r * Math.cos(t),
            0.128,
            0.054,
            0.063,
            t,
            0.19 * Math.cos(t),
            -Math.acos(y),
          )
        }
    }
  } else {
    a.box(0xffedc9, 0, 0.172, 0, 0.681, 0.219, 0.544, -0.12)
    a.box(0x539950, 0, 0.299, 0, 0.684, 0.046, 0.545, -0.12)
    a.box(0x9acb32, 0, 0.415, 0, 0.687, 0.2, 0.547, -0.12)
    if (!far) {
      for (let j = 0; j < 30; j++) {
        const t = j * 2.4,
          x = Math.cos(t),
          z = Math.sin(t),
          m = Math.max(Math.abs(x), Math.abs(z))
        a.add(
          gem,
          j % 4 === 0 ? 0x3b599a : j % 3 ? 0xfff5d3 : 0x828bd7,
          (0.334 * x) / m - (0.034 * z) / m,
          0.098 + 0.054 * (j % 4),
          (0.264 * z) / m + (0.04 * x) / m,
          0.097,
          0.061,
          0.063,
          t,
          j * 0.1,
        )
      }
      a.box(0xe4f671, -0.063, 0.517, 0.203, 0.355, 0.006, 0.027, -0.12)
    }
  }
  return a.geo()
}
