import type { Game } from '../../game'
import type { MRT, RailItem } from '../../mrt-data'

type Train = MRT['trains'][number]
type Track = Train['path']
type Point = { x: number; y: number; z: number }
const rear = { x: 0, y: 0, z: 0 }, front = { ...rear }

// Start from the centre span, not the current map tile. At a tunnel mouth
// extrapolate the end segment so the remaining sliver keeps its heading.
function axle(path: Track, i: number, at: number, out: Point) {
  const { dist, data } = path
  while (i > 0 && at < dist[i]) i--
  while (i + 2 < dist.length && at > dist[i + 1]) i++
  const f = (at - dist[i]) / (dist[i + 1] - dist[i])
  const j = i * 4
  out.x = (data[j] + f * (data[j + 4] - data[j])) / 10
  out.z = (data[j + 1] + f * (data[j + 5] - data[j + 1])) / 10
  out.y = (data[j + 2] + f * (data[j + 6] - data[j + 2])) / 10
}

// Keep history out of enumerable items, including the portable save format.
type Prior = Point & { time: number; dt: number; yaw: number; tilt: number }
const previous = new WeakMap<RailItem, Prior>()

export function onRails(car: RailItem, path: Track, i: number, at: number, flip: boolean, time: number) {
  let p = previous.get(car)
  if (!p) {
    p = { x: 0, y: 0, z: 0, time, dt: 0, yaw: 0, tilt: 0 }
    previous.set(car, p)
  }
  if (p.time !== time) {
    p.dt = car.active ? time - p.time : 0
    p.time = time
    p.x = car.x
    p.y = car.lift!
    p.z = car.z
    p.yaw = car.yaw
    p.tilt = car.tilt
  }
  axle(path, i, at - 7.58, rear)
  axle(path, i, at + 7.58, front)
  const dx = front.x - rear.x, dz = front.z - rear.z
  car.x = (rear.x + front.x) / 2
  car.z = (rear.z + front.z) / 2
  car.lift = car.box.bottom = (front.y + rear.y) / 2
  car.yaw = Math.atan2(-dz, dx) + (flip ? Math.PI : 0)
  car.tilt = Math.atan2(front.y - rear.y, Math.hypot(dx, dz)) * (flip ? -1 : 1)
}

// A short brake pulse, then regain the original timetable. The delay and
// its derivative vanish at both ends. No integration or off-screen clock.
export function delay(t: Train, time: number) {
  const age = time - t.braked
  return age > 0 && age < 3 ? 0.83 * Math.sin(Math.PI * age / 3) ** 2 : 0
}

function local(x: number, y: number, z: number, yaw: number, tilt: number, out: Point) {
  const u = Math.cos(yaw) * x - Math.sin(yaw) * z
  out.x = Math.cos(tilt) * u + Math.sin(tilt) * y
  out.y = Math.cos(tilt) * y - Math.sin(tilt) * u
  out.z = Math.sin(yaw) * x + Math.cos(yaw) * z
}

// Sweep the centre relative to the two bogie poses in coach coordinates.
// The squared distance to a box is convex along this segment. Bisect its
// derivative only for a grazing pass that misses at both endpoints.
export function touchesCar(car: RailItem, g: Game, oldX = g.x, oldZ = g.z) {
  const radius = g.visual / 2, y = g.roof + radius
  const half = car.s * (car.visibleLength ?? 1) / 2
  const { width, height } = car.box
  local(g.x - car.x, y - car.lift!, g.z - car.z, car.yaw, car.tilt, front)
  const p = previous.get(car)
  // Never sweep across a timetable jump or a terminal change of berth.
  if (p && p.dt > 0 && p.dt < 0.05 && Math.hypot(p.x - car.x, p.z - car.z) < 2)
    local(oldX - p.x, y - p.y, oldZ - p.z, p.yaw, p.tilt, rear)
  else local(oldX - car.x, y - car.lift!, oldZ - car.z, car.yaw, car.tilt, rear)
  const dx = front.x - rear.x, dy = front.y - rear.y, dz = front.z - rear.z
  let lo = 0, hi = 1
  for (let i = 0; i < 14; i++) {
    const f = i === 0 ? 1 : i === 1 ? 0 : (lo + hi) / 2
    const x = rear.x + dx * f, h = rear.y + dy * f, z = rear.z + dz * f
    const a = x - Math.max(-half, Math.min(half, x))
    const b = h - Math.max(0, Math.min(height, h))
    const c = z - Math.max(-width / 2, Math.min(width / 2, z))
    if (a * a + b * b + c * c <= radius * radius) return true
    const slope = a * dx + b * dy + c * dz
    if ((!i && slope <= 0) || (i === 1 && slope >= 0)) return false
    if (slope < 0) lo = f
    else hi = f
  }
  return false
}

export function rollUp(g: Game, cars: RailItem[], oldX: number, oldZ: number) {
  // Resolve undersized cars as ordinary obstacles. Prefer the trailing
  // vehicle if several bodies meet the rind in the same physics step.
  for (let pass = 0; pass < 2; pass++) for (const car of cars) {
    if (car.k !== -8 || car.tail !== (pass === 0)) continue
    if (!g.eligible(car)) {
      g.contact(car)
      continue
    }
    const train = g.mrt!.trains[car.set!]
    if (g.streetTime < train.release || !touchesCar(car, g, oldX, oldZ)) continue
    if (g.streetTime >= train.braked + 3) train.braked = g.streetTime
    train.release = g.streetTime + 0.24
    g.take(car)
  }
}

export function trainCaption(g: Game, id: string) {
  const car = g.mrt?.byId.get(id)
  if (car?.set === undefined) return
  const n = g.mrt!.trains[car.set].cars.filter(a => g.taken.has(a.id)).length
  return n === 6 ? 'Whole train! · 6/6' : `${car.tail ? 'Tail car' : 'MRT'} · ${n}/6`
}
