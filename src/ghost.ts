import * as T from 'three'
import { husk } from './durian'
import { type Game, type Goal, trials } from './game'
import { saves } from './saves'
import { clamp } from './geo'

// 20 Hz plus the exact finish. Time, world position, diameter, shell
// rotation. At most 346 KB in localStorage for the longest trial.
const frequency = 20,
  stride = 9
type Pose = [number, number, number, number, number, number, number, number, number]
function pack(frames: number[]) {
  const bytes = new Uint8Array(new Float32Array(frames).buffer)
  let raw = ''
  for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(raw)
}
export function decodeRun(text: string | null, goal: Goal) {
  if (!text || text.length > (goal.time * frequency + 2) * stride * 6) return
  try {
    const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
    const a = new Float32Array(bytes.buffer)
    if (
      a.length < stride * 2 ||
      a.length % stride ||
      a.length / stride > goal.time * frequency + 2 ||
      a[0] !== 0 ||
      !a.every(Number.isFinite)
    )
      return
    for (let n = 0; n < a.length; n += stride) {
      const t = a[n],
        d = a[n + 4]
      if (
        t < 0 ||
        t > goal.time + 0.001 ||
        Math.abs(a[n + 1]) > 31000 ||
        Math.abs(a[n + 2]) > 5000 ||
        Math.abs(a[n + 3]) > 23000 ||
        d < 0.59 ||
        d > goal.target * 1.25 ||
        (n && (t <= a[n - stride] || d < a[n - stride + 4]))
      )
        return
      if (n < a.length - stride && Math.abs(t - n / stride / frequency) > 0.0001) return
      if (Math.abs(Math.hypot(a[n + 5], a[n + 6], a[n + 7], a[n + 8]) - 1) > 0.001) return
    }
    if (a[a.length - stride + 4] < goal.target) return
    return a
  } catch {
    return
  }
}

const blend = (a: number, b: number, f: number) => a + (b - a) * f
export class TrialGhost {
  readonly key: string
  readonly prior?: Float32Array
  readonly shell?: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  enabled = saves.getItem('sgGhost') !== 'off'
  private current: number[] = []
  private prev?: Pose
  private rotation = new T.Quaternion()
  private a = new T.Quaternion()
  private b = new T.Quaternion()
  private cursor = 0
  private ended = false
  private splitAt = -10
  private difference = 0
  record = false
  constructor(readonly goal: Goal) {
    this.key = 'ghost1/' + trials.indexOf(goal)
    this.prior = decodeRun(saves.getItem(this.key), goal)
    if (this.prior) {
      this.shell = new T.Mesh(
        husk(false, false),
        new T.MeshBasicMaterial({
          color: 0x5efaff,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
          side: T.FrontSide,
        }),
      )
      this.shell.visible = false
      this.shell.name = 'Personal best'
    }
  }
  toggle() {
    this.enabled = !this.enabled
    saves.setItem('sgGhost', this.enabled ? 'on' : 'off')
    if (!this.enabled && this.shell) this.shell.visible = false
  }
  gap(elapsed: number) {
    if (!this.enabled || !this.prior || elapsed - this.splitAt > 2.4) return ''
    const d = Math.abs(this.difference)
    return d < 0.05 ? 'Level' : d.toFixed(1) + 's ' + (this.difference > 0 ? 'ahead' : 'behind')
  }
  private replay(g: Game) {
    const p = this.prior,
      s = this.shell
    if (!p || !s) return
    const finish = p.length - stride
    // Compare on the same growth milestone even if the two routes diverge.
    let i = this.cursor
    if (g.d > p[4] && g.d <= this.goal.target) {
      while (i < finish && p[i + stride + 4] < g.d) i += stride
      if (
        i < finish &&
        g.d > p[i + 4] &&
        p[i + stride + 4] > p[i + 4] &&
        (!this.prev || this.prev[4] !== g.d)
      ) {
        const a = (g.d - p[i + 4]) / (p[i + stride + 4] - p[i + 4])
        this.difference = blend(p[i], p[i + stride], a) - g.elapsed
        this.splitAt = g.elapsed
      }
      this.cursor = i
    }
    s.visible = false
    if (!this.enabled || g.elapsed >= p[finish] || g.result) return
    const j = Math.min(Math.floor(g.elapsed * frequency) * stride, finish - stride)
    const f = clamp((g.elapsed - p[j]) / (p[j + stride] - p[j]), 0, 1)
    const value = (n: number) => blend(p[j + n], p[j + stride + n], f)
    const d = value(4),
      x = value(1),
      z = value(3)
    const distance = Math.hypot(x - g.x, z - g.z) / Math.max(d, g.d)
    if (distance < 0.85 || distance > 35) return
    s.position.set(x, value(2), z)
    s.scale.setScalar(d)
    s.quaternion
      .fromArray(p, j + 5)
      .slerp(this.b.fromArray(p, j + stride + 5), f)
      .normalize()
    s.material.opacity = Math.min(0.39, (distance - 0.85) * 0.34)
    s.visible = true
  }
  sample(g: Game, y: number, q: T.Quaternion) {
    if (this.ended) return
    this.replay(g)
    const t = g.elapsed,
      now: Pose = [t, g.x, y, g.z, g.d, q.x, q.y, q.z, q.w]
    const old = this.prev ?? now
    if (!t) {
      this.prev = now
      return
    }
    for (let n = this.current.length / stride / frequency; n < t - 1e-5; n += 1 / frequency) {
      const k = clamp((n - old[0]) / (t - old[0] || 1), 0, 1)
      this.rotation.slerpQuaternions(this.a.fromArray(old, 5), q, k)
      this.current.push(
        n,
        blend(old[1], now[1], k),
        blend(old[2], now[2], k),
        blend(old[3], now[3], k),
        blend(old[4], now[4], k),
        this.rotation.x,
        this.rotation.y,
        this.rotation.z,
        this.rotation.w,
      )
    }
    this.prev = now
    if (!g.result) return
    this.ended = true
    if (g.d < this.goal.target || t > this.goal.time) return
    const key = 'best' + trials.indexOf(this.goal)
    const oldTime = this.prior ? this.prior[this.prior.length - stride] : Number(saves.getItem(key))
    if (oldTime > 0 && t >= oldTime) return
    this.current.push(...now)
    saves.setItem(key, t.toFixed(1))
    saves.setItem(this.key, pack(this.current))
    this.record = true
  }
}
