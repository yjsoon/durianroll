/** A street-height rainforest crown. Height units are tree heights,
 * horizontal units are canopy radii. Keep the visible trunk inside the
 * flexible pole used by the rolling body and flare only the roots. */
import * as T from 'three'
import { Art } from './art'

const seed = new T.OctahedronGeometry(0.5)
const crown = new T.IcosahedronGeometry(0.5)
const stem = new T.CylinderGeometry(0.41, 0.62, 1, 6, 1, true)
const tier = new T.CylinderGeometry(0.21, 0.57, 1, 5, 1, true)

// Collectable crowns carry their own root flora so the whole patch
// lifts with the tree. Three tilted blades form each low
// rosette without extra objects or alpha textures.
function groundCover(a: Art, sunny: boolean) {
  const colors = sunny ? [0x4a9633, 0x8ac33d, 0xb6d641] : [0x258752, 0x52bc62, 0xacd735]
  for (let i = 0; i < 6; i++) {
    const h = i * 2.39
    const radius = 0.24 + (i % 3) * 0.13
    const x = Math.cos(h) * radius,
      z = -Math.sin(h) * radius
    const height = 0.043 + 0.015 * (i % 3)
    a.add(seed, sunny ? 0x497f24 : 0x257540, x, 0.003, z, 0.49, 0.037, 0.258, h)
    for (let j = 0; j < 3; j++) {
      const heading = h + 2.12 * j
      const l = 0.126 - j * 0.017
      a.add(
        seed,
        colors[j],
        x + l * Math.cos(heading),
        height * 0.46,
        z - l * Math.sin(heading),
        l * 2.18,
        0.023,
        0.081,
        heading,
        0.18 + 0.156 * j,
      )
    }
  }
}

export function rainforestTree(form: number) {
  const a = new Art()
  const sunny = form === 6
  const distant = form === 7
  const bark = sunny ? 0x936549 : 0x6b473a
  const green = sunny ? [0x135f42, 0x398747, 0x7eae27, 0xa8d536] : [0x005445, 0x12794e, 0x35a653, 0x82c737]

  a.add(stem, bark, 0, 0.325, 0, 0.16, 0.66, 0.154)
  if (!distant) {
    groundCover(a, sunny)
    // Thin tapered fins around a buttressed trunk, as on Chemperai Trail.
    for (let i = 0; i < 5; i++) {
      const h = i * 2.4,
        c = Math.cos(h),
        s = -Math.sin(h)
      a.add(tier, i % 2 ? bark : 0x815036, c * 0.132, 0.058, s * 0.132, 0.227, 0.285, 0.065, h, 0.56)
      a.add(seed, 0x447d39, c * 0.266, 0.014, s * 0.266, 0.29, 0.044, 0.102, h)
    }
    // One trunk carries a staghorn fern, the other layered shelf fungi.
    for (let j = 0; j < 2; j++) {
      const angle = 0.4 + j * 2.67,
        c = Math.sin(angle),
        s = Math.cos(angle)
      if (sunny) {
        for (let i = 0; i < 5; i++) {
          const x = angle + 0.85 * Math.sin(i * 2.45)
          const y = 0.172 + j * 0.152 + 0.012 * Math.sin(i)
          a.add(
            seed,
            i % 2 ? 0x7cbc2e : 0x3d9646,
            c * 0.132,
            y,
            s * 0.132,
            0.075,
            0.141,
            0.042,
            x,
            0,
            0.85 + i * 0.25,
          )
        }
      } else {
        for (let i = 0; i < 3; i++) {
          const x = angle + i * 0.747,
            y = 0.128 + j * 0.127 + i * 0.018
          const u = Math.sin(x) * 0.104,
            v = Math.cos(x) * 0.104
          a.add(seed, 0xffc979, u, y, v, 0.147, 0.026, 0.156, x)
          a.add(seed, 0xdf632a, u, y + 0.007, v, 0.141, 0.022, 0.139, x)
        }
      }
    }
  }
  const count = distant ? 3 : 5
  for (let j = 0; j < count; j++) {
    const t = (2 * Math.PI * j) / count
    const x = Math.cos(t),
      z = -Math.sin(t)
    const height = 0.613 + 0.093 * Math.cos(j * 2.4)
    if (!distant) {
      a.add(stem, bark, x * 0.241, height - 0.134, z * 0.241, 0.082, 0.591, 0.091, t, -0.91)
      a.add(crown, green[0], x * 0.59, height, z * 0.59, 1.095, 0.275, 0.786, t)
      a.add(seed, green[1], x * 0.832, height + 0.036, z * 0.832, 0.772, 0.246, 0.81, t + 0.62)
    }
    a.add(distant ? seed : crown, green[1], x * 0.54, height + 0.076, z * 0.54, 1.23, 0.271, 1.15, t)
    a.add(seed, green[2], x * 0.538, height + 0.147, z * 0.538, 0.95, 0.245, 0.964, t)
  }
  a.add(crown, green[2], 0, 0.796, 0, 1.64, 0.354, 1.56, 0.2)
  if (!distant) {
    a.add(crown, green[3], -0.228, 0.893, 0.116, 0.962, 0.225, 0.93)
    a.add(seed, green[3], 0.298, 0.904, -0.337, 0.76, 0.174, 0.71)
  }
  return a.geo()
}
