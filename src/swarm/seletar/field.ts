import * as T from 'three'
import { Art, cream, gem, gold, ink, label, pipe, red, teal, white } from '../../art'
import { Body } from '../../coachwork'
import { benches, flights, trees } from './trail'

// Nose along +X. Profiles are rings of (station, height, radius) rather
// than stretched airliners: bubble canopy, high wing and rear nacelles.
export function aircraft(i: number) {
  const { size, colour } = flights[i],
    trainer = i === 1,
    jet = i === 2
  const a = new Body(),
    group = new T.Group()
  const sections = [
    [-0.5, 0.035, 0.009],
    [-0.27, 0, 0.055],
    [0.29, 0, 0.058],
    [0.41, -0.009, 0.049],
    [0.47, -0.019, 0.031],
    [0.5, -0.022, 0.004],
  ]
  for (let j = 1; j < sections.length; j++) {
    const point = (k: number, n: number): [number, number, number] => {
      const [x, y, r] = sections[k],
        angle = (n * Math.PI) / 6
      return [x, y + r * Math.cos(angle), r * Math.sin(angle)]
    }
    for (let n = 0; n < 12; n++) {
      a.face(
        n >= 4 && n < 8 ? colour : white,
        point(j - 1, n),
        point(j - 1, n + 1),
        point(j, n + 1),
        point(j, n),
      )
    }
  }
  a.sphere(
    ink,
    trainer ? 0.1 : 0.372,
    trainer ? 0.05 : 0.022,
    0,
    trainer ? 0.34 : 0.127,
    trainer ? 0.145 : 0.047,
    0.107,
  )
  a.face(colour, [-0.48, 0.03, 0], [-0.27, 0.03, 0], [-0.437, 0.264, 0], [-0.502, 0.264, 0])
  const engines = trainer ? [0] : [-1, 1]
  for (const s of [-1, 1]) {
    const y = jet ? -0.026 : 0.045,
      tip = jet ? -0.21 : 0
    a.face(
      white,
      [-0.106, y, 0],
      [0.11, y, 0],
      [tip + 0.056, y + 0.03, s * 0.54],
      [tip - 0.04, y + 0.03, s * 0.54],
    )
    a.box(colour, tip, y + 0.039, s * 0.536, 0.1, jet ? 0.085 : 0.026, 0.025, 0, 0, s * 0.28)
    a.box(white, -0.45, jet ? 0.25 : 0.085, s * 0.1, 0.091, 0.013, 0.21, -s * 0.23)
    a.box(gold, -0.444, 0.19, s * 0.003, 0.098, 0.022, 0.005, 0, 0.21)
    if (!trainer)
      for (let w = 0; w < (jet ? 6 : 12); w++)
        a.box(ink, 0.26 - w * (jet ? 0.07 : 0.041), 0.012, s * 0.056, jet ? 0.032 : 0.022, 0.026, 0.006)
  }
  const blades = []
  for (const s of engines) {
    const x = trainer ? 0.49 : jet ? -0.248 : 0.06,
      z = s * (jet ? 0.089 : 0.185)
    a.add(pipe, colour, x, 0, z, 0.071, 0.18, 0.071, 0, Math.PI / 2)
    a.add(pipe, ink, x + 0.091, 0, z, 0.054, 0.004, 0.054, 0, Math.PI / 2)
    if (!jet) {
      const rotor = new Art().sphere(gold, 0, 0, 0, 0.046)
      for (let j = 0; j < 3; j++) rotor.box(ink, 0, 0, 0, 0.009, 0.18, 0.014, 0, 0, (j * Math.PI) / 3)
      const m = rotor.mesh(false)
      m.position.set(x + 0.1, 0, z)
      group.add(m)
      blades.push(m)
    }
  }
  const gear = new Art()
  for (const s of [-1, 0, 1]) {
    const x = s ? -0.07 : 0.32,
      z = s * 0.052
    gear.box(ink, x, -0.069, z, 0.011, 0.084, 0.011).cyl(ink, x, -0.105, z, 0.036, 0.019, 0.036, Math.PI / 2)
  }
  const wheels = gear.mesh(false)
  group.add(a.mesh(false), wheels)
  group.scale.setScalar(size)
  return { group, blades, wheels }
}

export function field(scene: T.Scene, giant: boolean) {
  const floor = new Body(),
    air = new Body(),
    park = new Art()
  floor.ground(0x95c968, 0, -0.052, 0, 630, 430)
  floor.ground(0x616b78, 0, -0.035, -34, 370, 13)
  for (let x = -170; x <= 170; x += 10) {
    floor.ground(white, x, -0.018, -34, 5, 0.4)
    for (const z of [-40, -28]) air.box(gold, x, 0.19, z, 0.32, 0.38, 0.32)
  }
  // Repeated hangars, door shadows, trusses and distant tree line.
  for (let i = -5; i <= 5; i++) {
    const x = i * 31,
      h = 8 + Math.cos(i * 4)
    air.box(cream, x, h / 2, -87, 29, h, 24).box(0x496478, x, h * 0.42, -74.9, 23, h * 0.84, 0.2)
    for (const s of [-1, 1])
      air.box(i % 2 ? teal : 0x38739b, x + s * 7.5, h + 1.1, -87, 15.4, 0.55, 25, 0, -s * 0.14)
    for (let j = -3; j <= 3; j++) air.box(0x88afbf, x + j * 3.28, h * 0.42, -74.6, 3.1, h * 0.78, 0.23)
  }
  air.text((u, v, e = 0) => [u, v, -74.3 + e], white, 'SELETAR', 0, 5.2, 19, 2.4)
  air
    .cyl(cream, 23, 8, -71, 4.2, 16)
    .cyl(ink, 23, 16, -71, 8, 1)
    .cyl(0x278aa2, 23, 18, -71, 7.2, 3)
    .cyl(white, 23, 19.6, -71, 9, 0.6)
    .cyl(red, 23, 22, -71, 0.26, 5)
    .sphere(gold, 23, 24.5, -71, 0.65)
  for (let j = -20; j <= 20; j++) {
    const x = j * 4
    air.add(gem, j % 2 ? 0x378267 : 0x609751, x, 1, -62 + Math.sin(j) * 4, 7, 3 + Math.cos(j), 5)
    for (const z of [-19, -12])
      air.ground(j % 3 ? 0x82bc55 : 0xb4d869, x, -0.042, z + Math.sin(j) * 2, 3.6, 1.2)
  }
  // A low open rail keeps the sightline above it even at 60 cm.
  for (let x = -34; x <= 34; x += 4) {
    park.box(ink, x, 0.49, -3.11, 0.108, 0.98, 0.11).box(gold, x, 0.98, -3.11, 0.15, 0.09, 0.15)
    park.box(0x465c65, x, 0.44, 21.1, 0.15, 0.88, 0.18)
  }
  for (const y of [0.21, 0.48, 0.81]) {
    park.box(y > 0.8 ? 0x935537 : ink, 0, y, -3.11, 68, y > 0.8 ? 0.09 : 0.025, 0.1)
    park.box(ink, 0, y, 21.1, 68, 0.06, 0.1)
    for (const s of [-1, 1]) park.box(ink, s * 32.1, y, 9, 0.15, 0.06, 24)
  }
  floor.ground(0xbb794c, 0, -0.012, 0, 65, 6.4)
  for (let i = -80; i < 80; i++)
    floor.ground([0xf2bd81, 0xeeb77c, 0xedaf74][(i + 81) % 3], i * 0.4 + 0.2, 0, 0, 0.39, 6.4)
  floor.ground(0xf6d899, 0, -0.018, 6.55, 64, 4.7).ground(0xf6d899, 0, -0.017, 10.5, 4.6, 15)
  for (const s of [-1, 1]) {
    floor.ground(cream, s * 1.25, 0.005, 5, 0.105, 6.1)
    for (let i = 0; i < 3; i++) floor.ground(teal, s * 0.57, 0.009, 3.35 + i * 1.15, 0.57, 0.16, -s * 0.56)
  }
  const parkSigns = new T.Group()
  const gates = flights.map(({ x, gate, colour }) => {
    const w = giant ? 3.2 : 4.4,
      depth = giant ? 7.6 : 5
    const z = depth / 2 - 3
    floor.ground(white, x, 0.009, z, w, depth).ground(colour, x, 0.012, z, w - 0.18, depth - 0.18)
    floor.text((u, v, e = 0) => [u, 0.027 + e, z - v], white, gate, x, 0, 1.5, 2)
    label(parkSigns, gate, x - 1.41, 0.51, -3.01, 0.54, 0.54, '#18394a', '#fffbe6')
    const lit = new Art().ground(0x29e2c0, x, 0.021, z, w - 0.16, depth - 0.16).mesh(false)
    scene.add(lit)
    return lit
  })
  for (const x of benches) {
    park.box(ink, x, 0.47, 11, 2.5, 0.12, 0.7).box(teal, x, 0.81, 11.28, 2.5, 0.48, 0.12)
    for (const s of [-1, 1]) park.box(gold, x + s * 0.88, 0.23, 11, 0.13, 0.46, 0.56)
  }
  for (const x of trees) {
    park.cyl(0x8f5636, x, 2.5, 16, 0.7, 5)
    for (let j = 0; j < 9; j++) {
      const u = x + 3 * Math.cos(j * 2.4),
        v = 16 + 3 * Math.sin(j * 2.4)
      park.add(gem, [0x408953, 0x6bab42, 0x99c744][j % 3], u, 5 + j * 0.26, v, 5, 3.7, 5.1)
      floor.add(gem, 0x79af56, u, -0.05, v, 4.7, 0.012, 4)
    }
  }
  for (let x = -60; x <= 60; x += 15) {
    park.box(white, x, 2.3, 33, 12, 4.6, 10)
    for (const s of [-1, 1]) park.box(0x994937, x, 5.37, 33 + s * 3, 13.2, 0.32, 6.6, 0, 0, s * 0.32)
    for (let k = -2; k <= 2; k++) {
      park
        .box(ink, x + k * 2.45, 2.1, 27.93, 1.55, 2.8, 0.22)
        .box(0x73c2b0, x + k * 2.45, 2.1, 27.8, 1.27, 2.45, 0.1)
      park.box(ink, x + k * 2.45, 2.1, 27.7, 0.1, 2.5, 0.1)
    }
  }
  const sock = new Art()
  for (let i = 0; i < 6; i++)
    sock.add(pipe, i % 2 ? white : red, i * 0.51, 0, 0, 0.9 - i * 0.09, 0.53, 0.9 - i * 0.09, 0, Math.PI / 2)
  const windsock = sock.mesh(false)
  windsock.position.set(-26, 5.5, -15)
  air.cyl(white, -26, 2.75, -15, 0.13, 5.5)
  const world = new T.Group()
  world.add(park.mesh(false), parkSigns)
  scene.add(world, floor.mesh(false), air.mesh(false), windsock)
  return { gates, windsock, world }
}
