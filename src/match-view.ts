import * as T from 'three'
import { clamp, smooth } from './geo'
import { mat } from './art'
import type { Game } from './game'
import { model } from './props'
import { isMatchBall } from './kick'

const airborne = (k: number) => model(k).clone().translate(0, -0.5, 0)
const batch = (geo: T.BufferGeometry, material: T.Material, count: number) => {
  const m = new T.InstancedMesh(geo, material, count)
  m.count = 0
  m.frustumCulled = false
  return m
}
// Sports equipment moves in exactly the same space used by contact.
// Just the balls, shadows and a very short trail change every frame.
// The rest of the court stays in the normal static batches.
export class MatchView {
  private sports?: {
    hoops: T.InstancedMesh
    football: T.InstancedMesh
    shadows: T.InstancedMesh
    flecks: T.InstancedMesh
    focus: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  }
  private dummy = new T.Object3D()
  readonly root = new T.Group()
  pitch = 0
  extra = 0
  private initialise() {
    const hoops = batch(airborne(78), mat, 96),
      football = batch(airborne(82), mat, 96)
    hoops.castShadow = football.castShadow = true
    hoops.receiveShadow = football.receiveShadow = true
    const shadows = batch(
      new T.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0x253443, transparent: true, opacity: 0.29, depthWrite: false }),
      192,
    )
    const flecks = batch(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({ color: 0xffffff }), 66)
    const focus = new T.Mesh(
      new T.RingGeometry(0.275, 0.31, 28).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0xffec55, side: T.DoubleSide }),
    )
    this.root.add(hoops, football, shadows, flecks, focus)
    return { hoops, football, shadows, flecks, focus }
  }
  reset() {
    this.extra = this.pitch = 0
    this.root.visible = false
  }
  update(g: Game, dt: number, clock: number) {
    const match = g.play
    const tea = g.afterSchool?.name === 'kueh' && !!g.afterSchool.focus
    this.root.visible = !g.indoors && g.d <= 12.25 && !g.sea && !g.tunnel && (!!match.balls.length || tea)
    if (!this.root.visible) {
      this.extra = this.pitch = 0
      return
    }
    const { hoops, football, shadows, flecks, focus } = (this.sports ??= this.initialise())
    const ob = this.dummy
    hoops.count = football.count = shadows.count = flecks.count = 0
    const now = g.elapsed
    let near = 0,
      loft = 0
    const glint = (x: number, y: number, z: number, w: number, colour: number) => {
      if (flecks.count >= flecks.instanceMatrix.count) return
      ob.position.set(x, y, z)
      ob.rotation.set(0, 2 * clock + x, 3 * clock + z)
      ob.scale.set(w, w * 1.35, w)
      ob.updateMatrix()
      flecks.setColorAt(flecks.count, tint.setHex(colour))
      flecks.setMatrixAt(flecks.count++, ob.matrix)
    }
    const a = g.afterSchool
    const target = a?.focus
    focus.visible = false
    if (
      a &&
      target &&
      !a.done &&
      !match.moving.has(target.id) &&
      (isMatchBall(a.site.k) || tea) &&
      Math.hypot(g.x - target.x, g.z - target.z) < 30
    ) {
      focus.visible = true
      focus.position.set(target.x, tea ? 0.078 : 0.03, target.z)
      focus.scale.setScalar((tea ? 0.805 : 1) * (1 + (g.steady ? 0 : 0.1 * Math.sin(clock * 6))))
      focus.material.color.setHex(a.ready ? 0x6bffbe : 0xffed40)
      if (a.scored && !a.ready) near = 0.94
    }
    for (const t of match.balls) {
      if (g.taken.has(t.id)) continue
      const shot = match.moving.get(t.id)
      const dx = t.x - g.x,
        dz = t.z - g.z,
        dist = Math.hypot(dx, dz)
      if (dist > Math.max(24, 5 * g.d) && !shot) continue
      const m = t.k === 78 ? hoops : football
      if (m.count >= m.instanceMatrix.count) continue
      const y = 0.018 + t.s * 0.5 + (t.lift || 0)
      ob.position.set(t.x, y, t.z)
      ob.rotation.set(shot?.rotation ?? 0, shot?.heading ?? t.yaw, 0, 'YXZ')
      ob.scale.setScalar(t.s)
      ob.updateMatrix()
      m.setMatrixAt(m.count++, ob.matrix)
      const size = t.s * clamp(1.08 - y * 0.12, 0.45, 1)
      ob.position.set(t.x, 0.021, t.z)
      ob.rotation.set(0, 0, 0)
      ob.scale.set(size, 1, size)
      ob.updateMatrix()
      shadows.setMatrixAt(shadows.count++, ob.matrix)
      if (shot) {
        const length = Math.hypot(shot.vx, shot.vy, shot.vz)
        for (let i = 1; i <= 6 && length > 2; i++) {
          const dt = 0.017 * i
          if (dt > shot.time) break
          glint(
            t.x - shot.vx * dt,
            Math.max(0.071, y - shot.vy * dt - 4.905 * dt ** 2),
            t.z - shot.vz * dt,
            (0.047 - 0.0055 * i) * Math.min(1, y * 4),
            i % 2 ? 0xffd042 : 0xffffe8,
          )
        }
        if (shot.basket && dist < 14 && dx * Math.sin(g.yaw) - dz * Math.cos(g.yaw) > 0.08) {
          loft = Math.max(loft, smooth(0.09, 0.52, shot.time) * smooth(1.9, 0.66, shot.time))
        }
      }
      if (!g.eligible(t) && g.roof < 0.29) near = Math.max(near, smooth(5.5, 2.7, dist))
    }
    const goal = match.goal
    const age = now - match.scored
    if (goal && age < 0.87 && !g.taken.has(goal.id)) {
      const x = goal.x + 0.56 * Math.sin(goal.yaw),
        z = goal.z + 0.56 * Math.cos(goal.yaw)
      const y = goal.k === 75 ? 3.06 : 1.14
      for (let i = 0; i < 26; i++) {
        const p = age / 0.87,
          r = (goal.k === 75 ? 0.64 : 1.87) * (0.21 + Math.sqrt(p)) * (0.8 + 0.2 * Math.sin(i * 58))
        glint(
          x + r * Math.cos(i * 4.73),
          y + (0.67 + Math.cos(i * 7)) * 0.46 + r * 0.27 * Math.sin(i * 5.2) + age * (2 - 3.35 * age),
          z + r * Math.sin(i * 4.73),
          (0.056 + 0.023 * Math.sin(i * 1.41)) * Math.sin(Math.PI * Math.sqrt(p)),
          [0xff623c, 0xffdc23, 0xfeffec, 0x14cdc5][i % 4],
        )
      }
    }
    for (const m of [hoops, football, shadows, flecks]) {
      m.visible = m.count > 0
      if (!m.visible) continue
      m.instanceMatrix.clearUpdateRanges()
      m.instanceMatrix.addUpdateRange(0, m.count * 16)
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    const following = a?.scored && !a.ready && target && Math.hypot(target.x - g.x, target.z - g.z) < 18
    if (following) near = 1
    if (g.steady) loft = 0
    // Don't dip the camera mid-shot. Allow higher arcs without forcing
    // the player to tilt when facing a backboard from two metres away.
    const follow = match.last
    if (follow?.basket && now - match.kicked < 1.73 && !g.steady) {
      const t = now - match.kicked
      loft = Math.max(loft, smooth(0.01, 0.27, t) * smooth(1.71, 1.4, t))
    }
    const goalPitch =
      tea && target && g.d < 1.61 && Math.hypot(g.x - target.x, g.z - target.z) < 36
        ? 0.306
        : near * (g.steady ? 0.189 : following ? 0.58 : 0.196) * (1 - loft) - loft * 0.221
    const f = !dt || !g.moving ? 1 : 1 - Math.exp(-dt * (loft > 0 ? 15 : 5.5))
    this.pitch += (goalPitch - this.pitch) * f
    this.extra += (loft * 0.065 + near * 0.033 - this.extra) * f
  }
}
const tint = new T.Color()
