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

export const dabao = firstKueh + pastries.length
export const giftBox = ['Kueh box', 0.18, 'Dabao for everyone!'] as const

// Paper folding box tied with cotton baker’s twine. The clear centre
// window shows four different fillings even as it turns on the husk.
export function takeaway(far = false) {
  const a = new Art()
  const red = 0xbc3039,
    pink = 0xff7371,
    pale = 0xfff0cb,
    string = 0xfae4be
  a.box(red, 0, 0.146, 0, 0.936, 0.292, 0.755)
  a.box(pink, 0, 0.211, 0, 0.964, 0.156, 0.776)
  a.box(0x80232e, 0, 0.298, 0, 0.968, 0.029, 0.783)
  a.box(pale, 0, 0.324, 0, 1, 0.056, 0.812)
  a.box(0x924437, 0, 0.356, 0, 0.752, 0.016, 0.599)
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1,
      x = side * 0.197,
      z = (i < 2 ? -1 : 1) * 0.151
    a.box(0x4d8227, x, 0.367, z, 0.35, 0.018, 0.263)
    const colour = [0xf497ac, 0xda302b, 0x8bc42c, 0x6bcb7d][i]
    if (i === 2) {
      for (const u of [-1, 1]) a.add(gem, colour, x + u * 0.065, 0.414, z, 0.14, 0.114, 0.168)
    } else {
      a.box(i ? colour : pale, x, 0.403, z, 0.25, 0.052, 0.179)
      a.box(colour, x, 0.436, z, 0.251, 0.028, 0.18)
    }
  }
  if (!far)
    for (const side of [-1, 1]) {
      for (let i = -3; i <= 3; i++) {
        a.box(pale, i * 0.131, 0.205, 0.39 * side, 0.064, 0.064, 0.012, 0, Math.PI / 4)
        a.box(red, i * 0.131, 0.205, 0.4 * side, 0.036, 0.036, 0.01, 0, Math.PI / 4)
      }
      a.box(pink, 0, 0.347, side * 0.362, 0.982, 0.021, 0.077)
    }
  for (const side of [-1, 1]) {
    a.box(string, side * 0.493, 0.232, 0, 0.024, 0.463, 0.039)
    a.box(string, 0, 0.232, side * 0.402, 0.039, 0.463, 0.038)
  }
  a.box(string, 0, 0.457, 0, 1, 0.029, 0.043)
  a.box(string, 0, 0.457, 0, 0.038, 0.039, 0.815)
  for (const side of [-1, 1]) {
    a.add(orb, pink, side * 0.091, 0.505, 0, 0.204, 0.079, 0.117, 0.224, side * 0.279)
    a.box(red, side * 0.093, 0.486, -0.074, 0.259, 0.014, 0.057, side * 0.752)
  }
  a.add(gem, red, 0, 0.51, 0, 0.111, 0.127, 0.131)
  return a.geo()
}
