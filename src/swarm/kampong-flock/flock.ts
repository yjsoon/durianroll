import { clamp, mulberry } from '../../geo'

// Grass pockets north of Lorong Buangkok, screened against the shipped map.
export const sites = [
  { x: 2534, z: -10888, radius: 3.6, chicks: 4, seed: 18 },
  { x: 2550, z: -10893, radius: 3.6, chicks: 3, seed: 73 },
]

type Site = (typeof sites)[number]
type Bird = { x: number; z: number; yaw: number; vx: number; vz: number; peck: number; gait: number; phase: number }
type Brood = { site: Site; birds: Bird[]; clock: number; alert: number; stop: number; patch: number }
type Roll = { x: number; z: number; d: number; sea: boolean; tunnel: boolean; indoors: boolean }
const forage = [[0.45, 0.55], [1.75, -0.5], [-0.22, -2.1], [-1.9, 0.45]]
const slots = [[-0.28, 0.46], [0.37, 0.53], [-0.41, 0.92], [0.31, 1.03]]

function brood(site: Site): Brood {
  const random = mulberry(site.seed)
  const yaw = site.seed === 18 ? 1.72 : -1.35
  const birds = Array.from({ length: site.chicks + 1 }, (_, i): Bird => {
    const [side, back] = i ? slots[i - 1] : [0, 0]
    return {
      x: site.x + forage[0][0] + side * Math.cos(yaw) - back * Math.sin(yaw),
      z: site.z + forage[0][1] - side * Math.sin(yaw) - back * Math.cos(yaw),
      yaw, vx: 0, vz: 0, peck: 0, gait: random() * 6, phase: i * 0.39 + random() * 0.17,
    }
  })
  return { site, birds, clock: 0, alert: 0, stop: 3.1 + random(), patch: 0 }
}

function advance(group: Brood, roll: Roll, dt: number) {
  const { site, birds } = group
  const hen = birds[0], reach = Math.min(2.3, roll.d * 0.5) + 1.15
  const alarm = birds.some((b) => Math.hypot(b.x - roll.x, b.z - roll.z) < reach)
  group.alert = alarm ? 0.8 : Math.max(0, group.alert - dt)
  const fleeing = group.alert > 0
  group.clock += dt

  let [hx, hz] = forage[group.patch]
  if (fleeing) {
    // A goal on the far side of the patch gives the hen somewhere to go
    // when direct flight would pin the brood against the edge.
    const dx = site.x - roll.x, dz = site.z - roll.z
    const gap = Math.hypot(dx, dz)
    hx = (gap > 0.02 ? dx / gap : Math.sin(hen.yaw)) * (site.radius - 0.47)
    hz = (gap > 0.02 ? dz / gap : Math.cos(hen.yaw)) * (site.radius - 0.47)
    group.stop = 1.4
  } else if (Math.hypot(hen.x - site.x - hx, hen.z - site.z - hz) < 0.18) {
    group.stop -= dt
    if (group.stop <= 0) {
      group.patch = (group.patch + 1) % forage.length
      group.stop = 2.4 + 0.7 * Math.sin(group.clock) ** 2
      ;[hx, hz] = forage[group.patch]
    }
  }

  const ease = 1 - Math.exp(-8 * dt)
  for (let i = 0; i < birds.length; i++) {
    const b = birds[i]
    let tx = site.x + hx, tz = site.z + hz
    if (i) {
      const [side, back] = slots[i - 1]
      const s = Math.sin(hen.yaw), c = Math.cos(hen.yaw)
      const drift = Math.sin(group.clock * 1.1 + b.phase * 4) * 0.09
      tx = hen.x + (side + drift) * c - back * s
      tz = hen.z - (side + drift) * s - back * c
    }
    const targetLimit = Math.max(1, Math.hypot(tx - site.x, tz - site.z) / (site.radius - 0.13))
    let vx = (site.x + (tx - site.x) / targetLimit - b.x) * (i ? 3.1 : 2.5)
    let vz = (site.z + (tz - site.z) / targetLimit - b.z) * (i ? 3.1 : 2.5)
    for (let j = 0; j < birds.length; j++) {
      if (j === i) continue
      const dx = b.x - birds[j].x, dz = b.z - birds[j].z
      const gap = Math.hypot(dx, dz)
      const room = i && j ? 0.28 : 0.43
      if (gap < room && gap > 0.001) {
        const push = (room - gap) * (i ? 8 : 4) / gap
        vx += dx * push
        vz += dz * push
      }
    }
    const rx = b.x - roll.x, rz = b.z - roll.z
    const gap = Math.hypot(rx, rz)
    if (gap < reach) {
      const push = (reach - gap) * (i ? 4.5 : 3.4)
      vx += push * (gap > 0.001 ? rx / gap : Math.cos(b.yaw))
      vz += push * (gap > 0.001 ? rz / gap : -Math.sin(b.yaw))
    }
    const cap = fleeing ? (i ? 2.32 : 1.72) : (i ? 1.14 : 0.65)
    const limit = Math.max(1, Math.hypot(vx, vz) / cap)
    const dx = b.x - site.x + (b.vx + (vx / limit - b.vx) * ease) * dt
    const dz = b.z - site.z + (b.vz + (vz / limit - b.vz) * ease) * dt
    // Clip the proposed motion itself, including avoidance and momentum.
    const rim = Math.max(1, Math.hypot(dx, dz) / site.radius)
    const nx = site.x + dx / rim, nz = site.z + dz / rim
    b.vx = (nx - b.x) / dt
    b.vz = (nz - b.z) / dt
    b.x = nx
    b.z = nz
    const speed = Math.hypot(b.vx, b.vz)
    if (speed > 0.14) {
      const turn = Math.atan2(b.vx, b.vz) - b.yaw
      b.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -8 * dt, 8 * dt)
    }
    b.gait += dt * speed * (i ? 24 : 17)
    const peck = (group.clock + b.phase) % (i ? 2.14 : 1.78)
    b.peck = !fleeing && speed < 0.22 && peck < 0.39 ? Math.sin(peck * Math.PI / 0.39) ** 2 : 0
  }
}

export class KampongFlock {
  readonly active: Brood[] = []
  private broods?: Brood[]

  step(roll: Roll, dt: number) {
    if (!dt) return
    this.active.length = 0
    if (Math.abs(roll.x - sites[0].x) > 48 || Math.abs(roll.z - sites[0].z) > 40 ||
        roll.d > 8 || roll.sea || roll.tunnel || roll.indoors) return
    this.broods ??= sites.map(brood)
    for (const group of this.broods) {
      if (Math.hypot(group.site.x - roll.x, group.site.z - roll.z) >= 27) continue
      advance(group, roll, dt)
      this.active.push(group)
    }
  }
}
