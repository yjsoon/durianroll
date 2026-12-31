import * as T from 'three'
import type { View } from '../../view'
import type { Pile } from '../../cargo-draw'
import { positionCargo } from '../../cargo'
import { animateRiders } from '../../riders'
import { placeFlights } from '../../flight'
import { Sightline } from '../../sightline'
import { mat } from '../../art'
import { model } from '../../props'
import { walker } from '../../people'
import { walkerHeight } from '../../neighbours'
import { clamp, smooth } from '../../geo'
import { doors, height, lost, type Route } from './route'
import { Station } from './station'
import { StationBoom } from './boom'

// Use the same per-instance coverage channel as street traffic in both
// renderers. The closest commuters dissolve as a whole, preserving pose.
function commuterMaterial() {
  const ink = mat.clone()
  ink.userData.coverage = true
  ink.customProgramCacheKey = () => 'orchard-passenger-fade'
  ink.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying float coverage;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        'vColor.xyz = color.xyz; coverage = instanceColor.r;',
      )
    shader.fragmentShader =
      'varying float coverage;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        if (coverage < 0.999 && coverage < fract(52.982 * fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00583))))) discard;`,
      )
  }
  return ink
}

// Four stride samples per outfit. Passengers leave the centre of each door free
// for alighting before the side queues start to board.
class Commuters {
  root = new T.Group()
  batches: T.InstancedMesh[] = []
  pose = new T.Object3D()
  tint = new T.Color()
  shades = new T.InstancedMesh(
    new T.CircleGeometry(0.28, 10).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x405563, transparent: true, opacity: 0.24 }),
    64,
  )
  constructor() {
    const ink = commuterMaterial()
    for (const style of [0, 3, 5, 1])
      for (let j = 0; j < 5; j++) {
        const m = new T.InstancedMesh(walker(style, (j * Math.PI) / 2, j === 4), ink, 32)
        m.userData.height = walkerHeight(style)
        m.frustumCulled = false
        this.batches.push(m)
        this.root.add(m)
      }
    this.shades.frustumCulled = false
    this.root.add(this.shades)
  }
  update(v: View, r: Route) {
    const g = v.game,
      time = r.time
    const dx = v.camera.position.x - g.x,
      ds = -v.camera.position.z - r.s,
      length2 = dx * dx + ds * ds
    for (const m of this.batches) m.count = 0
    this.shades.count = 0
    const add = (i: number, x: number, s: number, yaw: number, walk: boolean, deck = height(s)) => {
      if (Math.abs(r.s - s) > 12 || Math.abs(g.x - x) > 11) return
      const distance = Math.hypot(g.x - x, r.s - s)
      const dodge = smooth(1.7, 0.32, distance) * 0.76
      if (dodge) {
        if (Math.abs(Math.cos(yaw)) > 0.55) s += dodge * Math.sign(s - r.s || 1)
        else x += dodge * Math.sign(x - g.x || 1)
      }
      const u = clamp(((x - g.x) * dx + (s - r.s) * ds) / length2, 0, 1)
      const offset = Math.hypot(x - g.x - u * dx, s - r.s - u * ds)
      const coverage = smooth(0.45, 0.86, offset)
      if (coverage < 0.03) return
      const m = this.batches[(i % 4) * 5 + (walk ? Math.floor(time * 6 + i) % 4 : 4)]
      const p = this.pose
      p.position.set(x, deck + 0.04, -s)
      p.scale.setScalar(m.userData.height)
      p.rotation.y = yaw
      p.updateMatrix()
      m.setColorAt(m.count, this.tint.setScalar(coverage))
      m.setMatrixAt(m.count++, p.matrix)
      if (coverage < 0.5) return
      p.scale.set(1.08, 1, 0.8)
      p.updateMatrix()
      this.shades.setMatrixAt(this.shades.count++, p.matrix)
    }
    if (!r.ride && !r.away) {
      for (const s of [18, 116])
        for (let i = 0; i < (r.rush ? 11 : 5); i++) {
          const dir = i % 2 ? 1 : -1,
            at = ((time * 1.14 + i * 4.19) % 12) - 6
          const u = s + at * dir
          // Turn away from the fare gates when the reader is closed.
          const lane = Math.max(1.45, Math.abs(at))
          const j = r.gate[s === 18 ? 0 : 1] < 0.85 ? Math.sign(at) * lane : at
          add(i, dir * 3.53, s + dir * j, (dir * Math.PI) / 2, Math.abs(s - u) > 1.45 || j === at, height(s))
        }
      for (let i = 0; i < (r.rush ? 12 : 5); i++) {
        const belt = i % 2 === 0,
          dir = (belt ? -1 : 1) * (r.reverse ? -1 : 1)
        add(
          i + 1,
          belt ? -2.25 : 3.8,
          67 + dir * (((time * (belt ? 2.3 : 1.16) + i * 3.72) % 20) - 10),
          (dir * Math.PI) / 2,
          true,
        )
      }
    }
    for (const t of r.services) {
      if (Math.abs(r.s - t.centre) > 17 || (r.ride && r.ride !== t) || (r.away && r.away !== t)) continue
      const { centre, side, edge, phase } = t,
        shift = r.ride ? 0 : t.shift * (r.away ? -1 : 1)
      const floor = height(centre)
      for (const h of [-1, 1]) {
        add(
          t.id + (h + 1),
          side * (edge + 2.1),
          centre + h * 3.5 - shift,
          side > 0 ? Math.PI : 0,
          false,
          floor,
        )
      }
      if (r.ride) continue
      for (const [i, offset] of doors.entries()) {
        const n = r.rush ? 3 : 1
        for (let j = 0; j < n; j++) {
          const start = 1.51 + j * 0.48,
            f = smooth(start, start + 1.43, phase)
          const lane = (j % 2 ? -1 : 1) * (1 - f)
          if (phase < t.dwell && f === 1) {
            if (j === 0)
              add(i + t.id, side * (edge + 1), centre + offset + 0.59, side < 0 ? 0 : Math.PI, false, floor)
            continue
          }
          const walk = phase < t.dwell ? f : 0
          const back = 1.32 + Math.floor(j / 2) * 0.63
          const x = side * (edge - back + (back + 1) * walk)
          add(
            t.id + i + j,
            x,
            centre + offset + (walk ? lane * 0.61 : (j % 2 ? -1 : 1) * 0.9),
            side === 1 ? 0 : Math.PI,
            walk > 0,
            floor,
          )
        }
        if (phase > 0.46 && phase < 2.4) {
          const f = clamp((phase - 0.46) / 1.9, 0, 1)
          add(
            t.id + i + 2,
            side * (edge + 1 - 4 * f),
            centre + offset - 0.22,
            side > 0 ? Math.PI : 0,
            true,
            floor,
          )
        }
      }
    }
    for (const m of this.batches) {
      m.visible = m.count > 0
      if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true
    }
    this.shades.instanceMatrix.needsUpdate = true
  }
}

export class Interior {
  private boom = new StationBoom()
  scene = new T.Scene()
  station: Station
  crowd = new Commuters()
  sightline = new Sightline()
  pickups: T.Group[] = []
  constructor(r: Route) {
    const sun = new T.DirectionalLight(0xffefce, 1.74)
    sun.position.set(-4, 8, 3)
    this.station = new Station(r)
    const ring = new T.RingGeometry(0.155, 0.194, 24).rotateX(-Math.PI / 2)
    const special = new T.MeshBasicMaterial({ color: 0xffa519 }),
      normal = new T.MeshBasicMaterial({ color: 0x08ad8a })
    for (const p of r.pieces) {
      const o = new T.Group(),
        item = new T.Mesh(model(p.k), mat)
      item.rotation.y = p.yaw
      item.scale.setScalar(p.s)
      o.add(item, new T.Mesh(ring, lost.includes(p.k) ? special : normal))
      o.position.set(p.x, p.pavingY, p.z)
      this.pickups.push(o)
      this.scene.add(o)
    }
    this.scene.background = new T.Color(0xabdee2)
    this.scene.fog = new T.Fog(0xc5e2e3, 10, 24)
    this.sightline.use(this.station.root)
    this.sightline.use(this.crowd.root)
    this.scene.add(sun, new T.HemisphereLight(0xfffbff, 0xffddc4, 2.06), this.station.root, this.crowd.root)
  }
  draw(v: View, r: Route, dt: number, time: number, pile?: Pile) {
    const g = v.game,
      camera = v.camera,
      d = (v.d += (g.d - v.d) * (1 - Math.exp(-9 * dt)))
    const floor = r.floor(g.x)
    const pitch = clamp(0.44 + v.tilt, 0.16, 1.14),
      ux = Math.sin(g.yaw),
      uz = Math.cos(g.yaw)
    const portrait = clamp((0.95 - camera.aspect) * 2, 0, 1)
    const forward = r.s + uz * 1.3
    const dist = this.boom.resolve(r, g.x, ux, uz, d, pitch, v.zoom * (1 - portrait * 0.13), dt)
    const slope = r.lift || g.x > 2 ? 0 : (height(r.s + 1.25) - height(r.s - 1.25)) / 2.5
    camera.position.set(g.x - ux * dist, this.boom.y, g.z + uz * dist)
    camera.lookAt(
      g.x + ux * dist * 0.28,
      floor + d * 0.54 + dist * 0.21 + (height(forward) - floor) * 0.23,
      g.z - uz * dist * 0.28,
    )
    camera.fov = 66 + portrait * 21 + (g.steady ? 0 : 3 * g.traction.momentum)
    camera.near = 0.041
    camera.far = 39
    camera.updateProjectionMatrix()
    this.station.update(r)
    this.crowd.update(v, r)
    for (const [i, p] of r.pieces.entries()) {
      const obj = this.pickups[i]
      obj.visible = !g.taken.has(p.id) && Math.abs(g.z - p.z) < 12 && r.present(p)
      if (obj.visible) obj.children[1].scale.setScalar(g.steady ? 1 : 1 + 0.1 * Math.sin(time * 5))
    }
    v.crest = floor
    v.grounding.floor = floor + 0.032
    v.grounding.slopeX = 0
    v.grounding.slopeZ = -slope
    v.shadow.position.set(g.x, floor + 0.073, g.z)
    v.shadow.rotation.set(Math.atan(slope), 0, 0)
    v.shadow.scale.setScalar(d)
    v.shell.position.set(g.x, floor + d * 0.515 + 0.035, g.z)
    v.pop *= Math.exp(-9 * dt)
    v.ride.shape(g, v.shell, d, v.pop, camera)
    v.expression.update(g, time, dt)
    v.sparks.update(dt, d)
    placeFlights(v.flights, v.shell, camera, dt, time, false)
    animateRiders(v.stickers, time)
    positionCargo(v.stickers, d, false, g)
    v.support.place(v.grounding, v.stickers, d, dt, false)
    pile?.update()
    this.sightline.update(camera, v.shell.position, d)
    v.renderer.render(this.scene, camera)
  }
}
