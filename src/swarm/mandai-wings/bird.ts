import * as T from 'three'
import { Art, gem, gold, white } from '../../art'
import { birds, flight, height, level } from './trail'

const soft = new T.SphereGeometry(0.5, 9, 6),
  feather = new T.SphereGeometry(0.5, 6, 4)
const black = 0x222039

// Nose +X. Each wing is one mesh, swept aft against the breast at rest.
export function makeBird(scene: T.Scene, i: number) {
  const b = birds[i],
    ibis = i === 0,
    horn = i === 1
  const coat = horn ? 0x25263e : b.colour,
    head = horn ? 0xff9827 : coat
  const a = new Art(),
    feet = new Art(),
    twig = new Art()
  const h = ibis ? 0.24 : 0.16
  a.add(soft, coat, 0, 0, 0, 0.43, 0.235, 0.23, 0, 0.21)
  a.add(soft, head, 0.128, h / 2, 0, ibis ? 0.096 : 0.189, h + 0.12, ibis ? 0.1 : 0.198, 0, -0.49)
  a.add(soft, head, 0.185, h, 0, 0.218, 0.202, 0.207)
  if (ibis) {
    for (let k = 0; k < 7; k++)
      a.add(
        feather,
        0x57253b,
        0.261 + k * 0.029,
        h - 0.009 - k * k * 0.003,
        0,
        0.071,
        0.042 - k * 0.004,
        0.047 - k * 0.004,
        0,
        -k * 0.16,
      )
  } else if (horn) {
    a.add(soft, 0xffe9a1, 0.35, h - 0.02, 0, 0.32, 0.121, 0.118, 0, -0.19)
    a.add(soft, 0xffcf64, 0.319, h + 0.049, 0, 0.204, 0.087, 0.099, 0, -0.26)
    for (let j = 0; j < 4; j++)
      a.add(feather, 0xbc5134, 0.278 + j * 0.016, h + 0.04, 0, 0.01, 0.088, 0.112, 0, -0.31)
  } else {
    a.add(soft, gold, 0.233, h - 0.052, 0, 0.125, 0.12, 0.184)
    a.add(soft, black, 0.292, h - 0.015, 0, 0.159, 0.15, 0.151, 0, -0.42)
    a.add(gem, black, 0.336, h - 0.076, 0, 0.055, 0.13, 0.084, 0, -0.17)
  }
  for (let j = -2; j <= 2; j++) {
    const length = ibis ? 0.21 : horn ? 0.38 : 0.61 - Math.abs(j) * 0.11
    a.add(
      feather,
      horn ? white : ibis ? coat : j ? 0x192c99 : 0x2770fc,
      -0.111 - length / 2,
      -0.046 - length * 0.13,
      j * 0.024,
      length,
      0.051,
      0.053,
      j * 0.05,
      0.26,
    )
  }
  const wings = [-1, 1].map((s) => {
    const wing = new Art()
    wing.add(soft, coat, -0.05, 0, s * 0.158, 0.28, 0.094, 0.39)
    for (let j = 0; j < 8; j++) {
      const r = 0.157 + j * 0.047,
        x = -0.217 + 0.026 * j
      wing.add(
        feather,
        ibis && j > 4 ? black : horn ? 0x33334c : ibis ? 0xe32541 : 0x19279e,
        x,
        -0.01,
        s * r,
        0.118,
        0.047,
        0.32,
        -s * (1.3 - j * 0.139),
      )
      wing.add(
        feather,
        ibis ? 0xff5446 : horn ? 0x444360 : 0x3461ec,
        x + 0.05,
        0.012,
        s * (r - 0.051),
        0.113,
        0.045,
        0.214,
        -s * (1.23 - j * 0.14),
      )
    }
    const mesh = wing.mesh()
    mesh.position.set(0.066, 0.052, s * 0.082)
    return mesh
  })
  // Add eyes to the head batch before baking the final body.
  for (const s of [-1, 1]) {
    a.add(feather, ibis ? 0xffb170 : horn ? white : gold, 0.206, h + 0.017, s * 0.091, 0.076, 0.078, 0.041)
    a.add(soft, black, 0.211, h + 0.02, s * 0.107, 0.048)
    a.add(feather, white, 0.22, h + 0.03, s * 0.126, 0.015)
    const leg = ibis ? 0xee6a62 : 0x53414b
    feet.add(gem, leg, 0, -0.135, s * 0.046, 0.03, 0.208, 0.028)
    feet.add(feather, leg, 0.023, -0.213, s * 0.046, 0.106, 0.034, 0.042)
  }
  const body = a.mesh(),
    claws = feet.mesh()
  body.name = b.name
  body.add(claws, ...wings)
  twig.add(gem, 0x713e32, 0.41, 0, 0, 1.1, 0.113, 0.107)
  twig.add(gem, 0x955036, 0.88, 0.089, 0, 0.42, 0.054, 0.047, 0, 0.57)
  for (const s of [-1, 1])
    twig.add(gem, s < 0 ? 0xa4d943 : 0x49ab56, 1, 0.23, s * 0.101, 0.18, 0.072, 0.31, s * 0.4)
  const branch = twig.mesh()
  branch.position.set(b.x - 0.54, b.y - 0.254, b.z)
  const shade = new T.Mesh(
    new T.CircleGeometry(1, 14),
    new T.MeshBasicMaterial({ color: 0x18233a, transparent: true, depthWrite: false }),
  )
  shade.rotation.x = -Math.PI / 2
  scene.add(branch, body, shade)
  return (clock: number) => {
    const p = flight(i, clock)
    body.position.set(p.x, p.y, p.z)
    body.rotation.set(p.bank, p.yaw, p.pitch, 'YXZ')
    claws.rotation.z = -p.spread * 1.16
    branch.rotation.z = p.sway / 0.54
    wings.forEach((wing, j) => {
      const s = j ? 1 : -1,
        fold = 1 - p.spread
      wing.rotation.set(
        s * (fold * 0.23 + p.spread * (p.beat * 0.88 - 0.18)),
        -s * fold * 1.38,
        fold * 0.33,
        'YXZ',
      )
      wing.scale.set(1 - fold * 0.59, 1, 1 - fold * 0.54)
    })
    const floor = p.x > 4 ? level(p.z) : p.x > -2 && Math.abs(p.z + 6) < 1.4 && p.y > height ? height : 0
    shade.position.set(p.x, floor + 0.074, p.z)
    shade.scale.set(0.27, 0.14 + 0.39 * p.spread, 1)
    shade.material.opacity = 0.38 / (1 + 0.28 * (p.y - floor))
  }
}
