import * as T from 'three'
import { airportAngle, changi } from './changi'
import airport from './changi.json'
import { shuttleRoutes, type Aircraft } from './aviation'
import { JetWake } from './jet-wake'
import { smooth } from './geo'
import { airGeo } from './jets'
import { Batch } from './landmarks'
import { mat } from './art'
import { stencil } from './stencil'
import type { Game } from './game'

const light = 0xfefcef,
  ink = 0x35485f,
  steel = 0x899fb0,
  guide = 0xffcd42
type V = [number, number, number]
function rect(b: Batch, x: number, z: number, w: number, d: number, y: number, c: number) {
  b.quad(
    [x - w / 2, y, z - d / 2],
    [x - w / 2, y, z + d / 2],
    [x + w / 2, y, z + d / 2],
    [x + w / 2, y, z - d / 2],
    c,
  )
}
function path(b: Batch, points: number[][], width: number, h: number, col: number) {
  const w = width / 2
  for (let i = 1; i < points.length; i++) {
    const [u, v] = points[i - 1],
      [x, z] = points[i]
    const l = Math.hypot(x - u, z - v)
    if (l < 0.05) continue
    const a = ((z - v) * w) / l,
      c = ((x - u) * w) / l
    // Overlap adjoining pieces so the turn has no gaps.
    const p = i > 1 ? 0.24 : 0,
      q = i < points.length - 1 ? 0.24 : 0
    b.quad(
      [u + a - p * c, h, v - c - p * a],
      [x + a + q * c, h, z - c + q * a],
      [x - a + q * c, h, z + c + q * a],
      [u - a - p * c, h, v + c - p * a],
      col,
    )
  }
}
function polygon(b: Batch, points: number[][], h: number, col: number) {
  const shape = points.map(([u, v]) => new T.Vector2(u, v))
  const p = (i: number): V => [shape[i].x, h, shape[i].y]
  for (const [a, c, d] of T.ShapeUtils.triangulateShape(shape, [])) b.tri(p(a), p(c), p(d), col)
}
function runway(b: Batch, close: boolean) {
  for (const { u, v0, v1, ref, w } of airport.strips) {
    const n = (v0 + v1) * 0.5,
      d = v1 - v0
    rect(b, u, n, w + 24, d + 20, 0.072, 0x8e9daa)
    rect(b, u, n, w, d, 0.078, 0x494e61)
    const code = ref.split('/')
    for (const side of [-1, 1]) {
      const v = side > 0 ? v1 : v0
      rect(b, u + side * (w / 2 - 1), n, 1.8, d - 4, 0.086, light)
      for (let j = -7; j <= 7; j++) if (j !== 0) rect(b, u + 3.58 * j, v - side * 30, 2, 38, 0.092, light)
      stencil(
        b,
        code[side === 1 ? 0 : 1].slice(0, 2),
        (a, y) => [u + side * a, 0.093, v - side * (85 + y)],
        38,
        33,
        light,
      )
      stencil(
        b,
        code[side === 1 ? 0 : 1].slice(2),
        (a, y) => [u + side * a, 0.093, v - side * (126 + y)],
        16,
        27,
        light,
      )
      for (const s of [-1, 1]) {
        rect(b, u + s * 18, v - 410 * side, 8.3, 61, 0.092, light)
        for (let i = 0; i < 5; i++)
          for (let j = 0; j < 3 - Math.floor(i / 2); j++)
            rect(b, u + s * (14 + j * 3.75), v - (203 + i * 140) * side, 2.1, 27, 0.092, light)
        if (close) {
          for (let i = 0; i < d; i += 52)
            rect(b, u + s * 32, v - side * i, 1.92, 2, 0.106, i < 5 ? 0xfb5342 : 0xfeffb1)
          for (let i = 0; i < 10; i++) rect(b, u + s * i * 2.84, v - side * 7, 1.8, 1.5, 0.106, 0x38edb4)
        }
      }
    }
    for (let v = v0 + 168; v < v1 - 145; v += 60) rect(b, u, v, 1.53, 30, 0.092, light)
  }
}
function pavement(close: boolean, g: Game) {
  const b = new Batch()
  for (const poly of airport.aprons) polygon(b, poly, 0.024, 0xbcc7c9)
  for (const a of airport.taxi) path(b, a, 26, 0.042, 0x8a96a3)
  if (close) {
    for (const p of airport.parking) path(b, p, 0.66, 0.052, 0xe9b42c)
    for (const a of airport.taxi) path(b, a, 0.65, 0.058, 0xffd43c)
    for (const {
      ref,
      nose: [x, z],
      yaw,
    } of airport.stands) {
      const dx = Math.cos(yaw),
        dz = -Math.sin(yaw)
      const point = (u: number, v: number): V => [x + dz * u + dx * (v - 6), 0.064, z - dx * u + dz * (v - 6)]
      b.quad(point(-5, -3), point(-5, 3), point(5, 3), point(5, -3), ink)
      stencil(
        b,
        ref,
        (u, v) => {
          const p = point(u, v)
          p[1] = 0.068
          return p
        },
        8,
        4.6,
        guide,
      )
      for (const v of [-30, -55]) {
        for (const k of [-1, 1]) {
          const [u, , r] = point(k * 23, v)
          path(
            b,
            [
              [u, r],
              [u + dx * 19, r + dz * 19],
            ],
            0.68,
            0.066,
            light,
          )
        }
      }
    }
  }
  runway(b, close)
  for (const poly of airport.works) {
    polygon(b, poly, 0.064, 0xd8ab71)
    path(b, [...poly, poly[0]], 6, 0.073, 0xf1c780)
  }
  const mesh = b.build('Changi · aprons and runways').children[0] as T.Mesh
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  // Maintain the same height ordering for paint and pavement in both renderers.
  mesh.material = material
  mesh.geometry.userData.ground = true
  mesh.castShadow = false
  mesh.receiveShadow = false
  g.trail.paint(material)
  return mesh
}
function airportDetails() {
  const b = new Batch()
  for (const rail of shuttleRoutes) {
    for (let i = 1; i < rail.length; i++) {
      const [u, v] = rail[i - 1],
        [x, z] = rail[i],
        l = Math.hypot(x - u, z - v),
        theta = Math.atan2(z - v, x - u)
      b.box((x + u) / 2, 8.93, (v + z) / 2, l + 0.6, 1.37, 3.26, steel, theta)
      for (const sign of [-1, 1])
        b.box(
          (x + u) / 2 - sign * 1.08 * Math.sin(theta),
          10.3,
          (z + v) / 2 + sign * 1.08 * Math.cos(theta),
          l + 0.25,
          0.34,
          0.31,
          ink,
          theta,
        )
      for (let n = 0; n < l; n += 24) {
        const p = u + ((x - u) * n) / l,
          q = v + ((z - v) * n) / l
        b.box(p, 0, q, 1.33, 9, 1.33, 0xbacbd1)
        b.box(p, 8.4, q, 1.58, 0.62, 3.94, light, theta)
      }
    }
  }
  for (const [u, v] of [
    [-782, -2302],
    [-782, 1654],
    [860, 3378],
    [860, -548],
    [2661, -624],
    [2661, 3380],
  ]) {
    for (const s of [-1, 1]) {
      b.box(u + 51 * s, 0, v, 4.61, 2.14, 1.06, ink)
      b.box(u + 51 * s, 1.57, v, 4.71, 0.38, 1.15, guide)
    }
  }
  // Construction rather than a premature fifth working terminal.
  for (const [x, z, k] of [
    [1522, 1996, 0],
    [1814, 2066, 1],
    [1996, 2033, 2],
    [1765, 2734, 3],
    [1998, 3051, 4],
    [1457, 947, 5],
  ]) {
    const h = 53 + (k % 3) * 8
    b.box(x, 0, z, 12, 2, 12, steel)
    for (let j = 0; j < h - 1; j += 6) {
      for (const d of [-1, 1]) {
        b.box(x + d * 1.4, j, z, 0.56, 6, 0.86, guide)
        b.rod([x + d * 1.4, j, z], [x - d * 1.4, j + 6, z], 0.37, guide, 4)
      }
    }
    b.box(x, h, z, 4, 8, 4, guide)
    b.box(x, h, z, 7, 4, 6, ink)
    b.box(x + 28, h + 3.4, z, 101, 2.1, 2.32, guide)
    b.box(x - 17, h, z, 11, 5.4, 4.5, steel)
    b.rod([x, h + 9, z], [x + 65, h + 5, z], 0.31, light)
    b.box(x + 60, h - 19, z, 0.34, 23, 0.41, ink)
    b.box(x + 60, h - 19, z, 2.3, 2.4, 2.3, guide)
    b.box(x - 42, 0.2, z - 14, 42, 3, 10, light)
  }
  for (let j = 0; j < 44; j++) {
    const u = 1790 + (j % 5) * 32,
      v = 2180 + Math.floor(j / 5) * 65
    b.box(u, 0.21, v, 12, 5, 13, steel)
    b.drum(u, 5, v, 2, 7, light, 7)
  }
  return b.build('Skytrain · Changi East')
}
function shadowShape() {
  const b = new Batch()
  const poly = [
    [0.5, 0],
    [0.413, 0.053],
    [0.093, 0.056],
    [-0.243, 0.493],
    [-0.317, 0.49],
    [-0.14, 0.044],
    [-0.369, 0.035],
    [-0.425, 0.147],
    [-0.489, 0.128],
    [-0.413, 0.02],
    [-0.49, 0],
  ]
  polygon(
    b,
    [
      ...poly,
      ...poly
        .slice(1, -1)
        .reverse()
        .map(([a, c]) => [a, -c]),
    ],
    0,
    0x123452,
  )
  return (b.build('').children[0] as T.Mesh).geometry
}
const bodyMat = mat.clone(),
  flightMat = mat.clone() as T.MeshToonMaterial
flightMat.fog = false
type Actor = { body: T.Mesh; shadow?: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; trail?: JetWake }
export class Aerodrome {
  root = new T.Group()
  private land = new T.Group()
  private high?: T.Mesh
  private close?: T.Mesh
  private detail?: T.Group
  // A broken ring of spray slides down the glass funnel before looping.
  private spray?: T.Group
  private shadow = shadowShape()
  private shade = new T.MeshBasicMaterial({
    color: 0x123455,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.212,
    depthWrite: false,
  })
  private visible = new Map<string, Actor>()
  private beacon?: T.Group
  // A small bobbing arrow and halo anchor the radar fix to a real wing.
  // Both are depth tested, so a building can still occlude them.
  private pointTo(g: Game, floor: (x: number, z: number) => number) {
    if (this.beacon) this.beacon.visible = false
    const a = g.air?.focus ? g.air.byId.get(g.air.focus) : undefined
    if (!g.spotting || !a?.active || !g.eligible(a) || g.sea) return
    if (!this.beacon) {
      const group = (this.beacon = new T.Group())
      this.root.add(group)
      const gold = new T.MeshBasicMaterial({ color: 0xffd02c, fog: false })
      const line = new T.MeshBasicMaterial({ color: 0x493048, fog: false })
      const shaft = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.72, 9), gold)
      shaft.position.y = 1.06
      group.add(shaft)
      const tip = new T.Mesh(new T.ConeGeometry(0.63, 0.89, 9), gold)
      tip.rotation.x = Math.PI
      tip.position.y = 0.53
      group.add(tip)
      const rim = new T.Mesh(new T.ConeGeometry(0.67, 0.96, 9), line)
      rim.rotation.x = Math.PI
      rim.position.y = 0.415
      group.add(rim)
      rim.material.side = T.BackSide
      const ring = new T.Mesh(new T.TorusGeometry(1.5, 0.089, 6, 30), gold)
      ring.rotation.x = Math.PI * 0.5
      ring.position.y = -0.34
      group.add(ring)
    }
    this.beacon.visible = true
    const range = Math.hypot(g.x - a.x, g.z - a.z)
    const s = g.visual * 0.15 + range * 0.017
    this.beacon.position.set(
      a.x,
      floor(a.x, a.z) + a.lift + a.s * 0.27 + s * (0.47 + (g.steady ? 0 : 0.14 * Math.sin(5 * g.streetTime))),
      a.z,
    )
    this.beacon.scale.setScalar(s)
  }
  constructor(scene: T.Scene) {
    const [x, z] = changi(0, 0)
    this.land.position.set(x, 0, z)
    this.land.rotation.y = -airportAngle
    this.root.add(this.land)
    this.root.name = 'Changi & flights'
    scene.add(this.root)
  }
  update(g: Game, floor: (x: number, z: number) => number) {
    this.root.visible = !g.indoors && !g.won && !g.taken.has('i0')
    if (!this.root.visible) return
    const d = g.visual,
      dist = Math.hypot(g.x - 14893, g.z + 8314)
    const open = g.air?.open ?? false
    const jewel = dist < 1050 && d < 242 && !g.taken.has('LJewel Changi Airport')
    if (jewel && !this.spray) {
      const b = new Batch()
      for (let j = 0; j < 28; j++) {
        const a = (j * Math.PI * 2) / 28,
          r = 1 + (j % 5) * 0.013
        b.orb(
          r * Math.cos(a),
          (j % 4) * 0.63,
          r * Math.sin(a),
          0.052,
          0.764,
          0.052,
          j % 3 ? 0xf0ffff : 0x36e9fb,
          4,
          3,
        )
      }
      this.spray = b.build('Rain Vortex')
      this.spray.position.set(14893, 0, -8314)
      this.root.add(this.spray)
    }
    if (this.spray) {
      this.spray.visible = jewel
      this.spray.position.y = 22.1 - ((g.streetTime * 14) % 21.4)
      const r = 8.14 - 0.091 * this.spray.position.y
      this.spray.scale.set(r, 1, r)
    }
    this.land.visible = open && dist < Math.max(6100, d * 12)
    if (this.land.visible) {
      const near = d < 500 && dist < 4700
      if (near && !this.close)
        this.land.add((this.close = pavement(true, g)), (this.detail = airportDetails()))
      if (!near && !this.high) this.land.add((this.high = pavement(false, g)))
      if (this.high) this.high.visible = !near
      if (this.close) this.close.visible = near
      if (this.detail) this.detail.visible = near
    }
    for (const entry of this.visible.values()) {
      entry.body.visible = false
      if (entry.shadow) entry.shadow.visible = false
      if (entry.trail) entry.trail.mesh.visible = false
    }
    this.pointTo(g, floor)
    if (d > 4600) return
    g.air?.near(g.x, g.z, Math.max(8400, d * 8), (t: Aircraft) => {
      if (!t.active || g.taken.has(t.id)) return
      const range = Math.hypot(t.x - g.x, t.z - g.z)
      const flying = t.lift > 68
      if (range > Math.max(flying ? 8200 : t.idx === 4 ? 530 : 2100, d * 5) || t.s < d * 0.013) return
      const detail = range < Math.max(180, t.s * 10.3) && d < 280
      const geom = airGeo(t.idx, t.livery, t.gear, !detail)
      let entry = this.visible.get(t.id)
      if (!entry) {
        entry = { body: new T.Mesh(geom, bodyMat) }
        entry.body.name = t.name + ' · ' + t.id
        this.root.add(entry.body)
        if (t.idx < 3) {
          entry.shadow = new T.Mesh(this.shadow, t.parked ? this.shade : this.shade.clone())
          entry.shadow.scale.setScalar(t.s)
          this.root.add(entry.shadow)
        }
        this.visible.set(t.id, entry)
      }
      const { body, shadow } = entry
      body.visible = true
      body.geometry = geom
      body.material = flying ? flightMat : bodyMat
      const h = floor(t.x, t.z)
      // Once climbing, keep aircraft level relative to the runways.
      // Terrain below should not lift the flight path.
      body.position.set(t.x, h * (1 - smooth(1, 79, t.lift)) + t.lift + 0.112, t.z)
      if (flying && t.k === -9 && t.lift > 180 && d < 1450) {
        if (!entry.trail) {
          entry.trail = new JetWake()
          this.root.add(entry.trail.mesh)
        }
        entry.trail.update(t, range, d)
      }
      body.rotation.set(t.roll, t.yaw, t.pitch, 'YXZ')
      body.castShadow = detail && t.lift < 20
      body.receiveShadow = detail
      if (shadow && t.lift < 760) {
        shadow.visible = true
        const x = t.x - 0.28 * t.lift,
          z = t.z + 0.155 * t.lift
        if (!t.parked) shadow.material.opacity = 0.212 * (1 - smooth(35, 760, t.lift))
        shadow.position.set(x, floor(x, z) + 0.12, z)
        shadow.rotation.y = t.yaw
      }
    })
  }
}
