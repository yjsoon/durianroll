import * as T from 'three'
import { Art, gem } from '../../art'
import { mulberry } from '../../geo'

const spray = new T.IcosahedronGeometry(0.5)
const bud = new T.OctahedronGeometry(0.5)
const up = new T.Vector3(0, 1, 0)

// Bird's-nest fern: upright young blades surrounded by arching older fronds.
function fern(a: Art, p: T.Vector3, size: number) {
  for (let i = 0; i < 13; i++) {
    const angle = i * 2.4
    const reach = i < 5 ? 0.4 : 1
    const blade = new T.BufferGeometry()
    blade.setAttribute('position', new T.Float32BufferAttribute([
      0, 0, 0,
      reach * 0.5, 0.63, -0.14,
      reach * 0.5, 0.63, 0.14,
      reach, i < 5 ? 1.15 : 0.36, 0,
    ], 3))
    blade.setIndex([0, 2, 1, 1, 2, 3])
    blade.computeVertexNormals()
    const length = size * (1 + 0.17 * Math.sin(i * 4))
    a.add(blade, [0xbada39, 0x85bf32, 0x419839][i % 3], p.x, p.y, p.z, length, length, length, angle)
  }
}

/** Y-up, roughly one unit tall, rooted at (0, 0, 0). Use with art.mat. */
export function rainTree(seed: number, lod: 'near' | 'far', grove = false): T.BufferGeometry {
  const a = new Art()
  const near = lod === 'near'
  // In dense stands keep the forks, ferns and colour layers. Thin only
  // the tiny peripheral sprays, and use open stems hidden inside joints.
  const leaf = grove ? bud : spray
  const cluster = near ? (grove ? spray : gem) : leaf
  const random = mulberry(seed)
  const detail = mulberry(seed ^ 0x5eed) // Extra leaves must not move the next limb.
  const phase = random() * Math.PI * 2
  const fork = new T.Vector3(0, 0.27 + random() * 0.06, 0)

  function limb(start: T.Vector3, end: T.Vector3, base: number, tip: number, bark: number) {
    const axis = end.clone().sub(start)
    const mid = start.clone().lerp(end, 0.5)
    const sides = grove ? (base >= 0.05 ? 6 : 3) : near ? 8 : 4
    const stem = new T.CylinderGeometry(tip, base, axis.length(), sides, 1, grove)
    stem.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()))
    a.add(stem, bark, mid.x, mid.y, mid.z)
  }

  // Match the cylinder's Float32 half-height when translating its bottom to zero.
  const foot = new T.Vector3(0, Math.fround(0.105), 0)
  limb(new T.Vector3(), foot, 0.094, 0.054, 0x79503d)
  limb(foot, fork, 0.054, 0.047, 0x714736)
  limb(fork, new T.Vector3(0.065, 0.84, -0.04), 0.04, 0.009, 0x603d34)
  a.add(near && !grove ? gem : spray, 0x68b13e, 0, 0.838, 0, 1.06, 0.36, 1.03, phase)

  for (let i = 0; i < 6; i++) {
    const angle = phase + i * Math.PI / 3 + random() * 0.24
    const point = (r: number, y: number, bend = 0) =>
      new T.Vector3(r * Math.cos(angle + bend), y, r * Math.sin(angle + bend))
    const elbow = point(0.22 + random() * 0.09, 0.405 + random() * 0.065, -0.19)
    const tip = point(0.53 + random() * 0.13, 0.69 + random() * 0.09)
    const green = [0x418f41, 0x51a039, 0x378c48][Math.floor(random() * 3)]
    limb(fork, elbow, 0.037, 0.026, 0x694430)
    limb(elbow, tip, 0.027, 0.009, 0x80543a)
    a.add(cluster, green, tip.x, tip.y, tip.z, 0.82, 0.32, 0.83, angle)
    if (!near) continue

    const spur = point(0.51, tip.y - 0.04, -0.46)
    limb(elbow, spur, 0.02, 0.007, 0x714637)
    limb(elbow, point(0.34, 0.84, 0.18), 0.018, 0.006, 0x694430)
    a.add(leaf, 0x24774c, spur.x, spur.y, spur.z, 0.63, 0.235, 0.56, angle)
    for (let j = 0; j < 5; j++) {
      const p = point(0.69 + detail() * 0.12, tip.y + detail() * 0.09 - 0.065, j * 0.2 - 0.4)
      if (grove && (j === 1 || j === 3 || (j === 2 && i % 2 === 0))) continue
      a.add(leaf, j % 2 ? green : 0x31834a, p.x, p.y, p.z, 0.44, 0.21, 0.43, j)
    }
    const crest = point(0.38 + detail() * 0.12, tip.y + 0.12, -0.2)
    a.add(grove ? spray : gem, i % 2 ? 0x77b93a : 0x94c943, crest.x, crest.y, crest.z, 0.69, 0.24, 0.66, angle)
    if (i % 2 === 0) fern(a, elbow, 0.116)
    else fern(a, fork.clone().lerp(elbow, 0.56), 0.1)
  }
  if (near) fern(a, new T.Vector3(0.015, fork.y - 0.048, 0.043), 0.105)
  return a.geo()
}
