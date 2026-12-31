// The foundations below the road, lamp layout and small trackside props.
// All dimensions in metres. No collision shapes live in these batches.
import * as T from 'three'
import { Art } from '../art'
import { anderson } from '../swarm/bay-arcs'
import { finish as finishTiles } from '../swarm/grid-lights/led'
import { pitch } from '../swarm/lamp-posts'
import { at, length, pitEntry, pitExit } from './course'

const bridgeCentre = 2808.45
const { cos, sin, PI, abs } = Math
export const pitBuilding = new T.Matrix4().makeRotationY(0.13537).setPosition(881.847, -0.027, -699.438)

/** Local -Z goes down the track, +X points to the right. */
export function frame(s: number, x = 0, y = 0, reverse = false) {
  const p = at(s)
  return new T.Matrix4().makeRotationY((reverse ? PI : 0) - p.yaw)
    .setPosition(p.x + x * cos(p.yaw), y, p.z + x * sin(p.yaw))
}

export function floodlights() {
  const sites: T.Matrix4[] = []
  // Leave a clear span over the start arch and Anderson Bridge's steel
  // ties. The lit pit terraces replace the west row along the pit lane.
  for (let s = pitch; s + pitch < length; s += pitch) {
    if (abs(s - bridgeCentre) < 49) continue
    const turn = at(s + pitch / 2).yaw - at(s - pitch / 2).yaw
    const bend = Math.atan2(sin(turn), cos(turn))
    for (const side of [-1, 1]) {
      if (side < 0 && (s < pitExit || s > pitEntry)) continue
      // The inside chord is shorter. Avoid tangling 24 m trusses round
      // a hairpin or running them through the outer row on the way back.
      if (side * bend > 0.42) continue
      const m = frame(s, 8.32 * side, -0.185, side < 0)
      const scale = Math.min(1, 1 - side * bend * 0.2 - bend * bend * 0.066)
      if (scale < 1) m.scale(new T.Vector3(1, 1, scale))
      sites.push(m)
    }
  }
  return sites
}

export function riverBridge() {
  // The mapped line wanders ~18 cm across this 70 m span. Keep the
  // cross-beams straight, but follow that small shift so the gateway's
  // innermost stones stay behind the 7 m wall on both sides.
  const bridge = anderson()
  const yaw = 2.25255, x = -331.4864, z = -254.5154
  bridge.position.set(x, 0, z)
  bridge.rotation.y = -yaw
  const shifts = new Map<number, number>()
  for (const part of bridge.children as T.Mesh[]) {
    const points = part.geometry.attributes.position
    for (let i = 0; i < points.count; i++) {
      const d = points.getZ(i)
      if (!shifts.has(d)) {
        const p = at(bridgeCentre - d)
        shifts.set(d, (p.x - x) * cos(yaw) + (p.z - z) * sin(yaw))
      }
      points.setX(i, points.getX(i) + shifts.get(d)!)
    }
    part.geometry.computeBoundingSphere()
  }
  return bridge
}

// Continuous edge strips retain the shape of the Esplanade crossing even
// from the opposite bank. Keep the top below the ribbon's y=0 surface.
export function soffit(start: number, end: number, half: number, hue: number) {
  const g = new Art()
  const colour = new T.Color()
  const n = Math.ceil((end - start) / 5)
  for (let i = 0; i <= n; i++) {
    const p = at(start + i * (end - start) / n)
    const corner = (x: number, y: number, hex: number) => {
      g.p.push(p.x + x * cos(p.yaw), y, p.z + x * sin(p.yaw))
      colour.setHex(hex)
      g.c.push(colour.r, colour.g, colour.b)
    }
    const a = g.p.length / 3
    for (const side of [-1, 1]) {
      const x = side * half
      corner(x, -0.055, 0x566385)
      corner(x, -0.19, 0x475776)
      corner(x, -0.19, hue)
      corner(x, -0.27, hue)
      corner(x, -0.27, 0x39435e)
      corner(x, -0.65, 0x1c253e)
    }
    if (i === 0) continue
    const link = (j: number, k: number) => {
      const b = a + j, c = a + k
      g.i.push(b - 12, b, c, b - 12, c, c - 12)
    }
    link(0, 6)
    for (let j = 0; j < 12; j += 2) link(j, j + 1)
  }
  for (let s = start + 12; s < end; s += 24) {
    const p = at(s)
    g.box(0x23304d, p.x, -1.1, p.z, 1.68 * half, 1.05, 2.1, -p.yaw)
  }
  const geo = g.geo()
  geo.deleteAttribute('normal')
  return geo
}

// The official timing mat is 137 m *before* the grid. Reuse the hand-drawn
// LED artwork on a cantilevered sign on the pit side of that separate line.
export function finishMarker() {
  const g = new Art()
  g.box(0x172742, -7.98, 2.47, 0, 0.46, 5, 0.52)
  for (const x of [-8.15, -7.81]) g.box(0x7084a3, x, 2.09, 0.27, 0.07, 4.18, 0.04)
  g.box(0x0d1730, -9.45, 4.7, 0, 4.5, 1.28, 0.41)
  for (const y of [4.1, 5.3]) g.box(0xffb148, -9.45, y, 0.213, 4.5, 0.057, 0.04)
  // Two vertical rows of chequers identify the exact plane of the line
  // from further away than the 5×7 glyphs can be read.
  for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++)
    g.box((i + j) % 2 ? 0xe4f6ff : 0x17213b, -8.1 + j * 0.24, 1.27 + i * 0.24, 0.3, 0.24, 0.24, 0.05)
  const cell = 0.036
  for (const [color, x, y, w, h] of finishTiles()) {
    const base = g.p.length / 3
    const c = new T.Color(color)
    for (const i of [x, x + w]) for (const j of [y, y + h]) {
      g.p.push(-9.45 + (i - 60) * cell, 4.7 + (14 - j) * cell, 0.22)
      g.c.push(c.r, c.g, c.b)
    }
    g.i.push(base, base + 1, base + 2, base + 1, base + 2, base + 3)
  }
  const geo = g.geo()
  geo.deleteAttribute('normal')
  return geo
}

// One static, cheap silhouette per distant crew bay. Faces, the moving
// practice wheels, jack, cat and shadows belong to the nearby working rig.
export function distantCrew() {
  const g = new Art()
  g.box(0xe35742, -1.6, 0.47, -1.2, 0.52, 0.81, 1)
  g.box(0x213451, -1.6, 0.86, 1.15, 0.52, 1.35, 1.51)
  g.box(0x394a66, -1.85, 1.19, 0, 0.12, 2.4, 0.1)
  g.box(0xf0fbff, -1.35, 2.4, 0, 0.24, 0.14, 2.5)
  g.box(0x17223a, 1.15, 0.36, 0, 0.36, 0.67, 0.67)
  for (const [x, z, hue] of [[0.5, 0.7, 0xb9e04c], [1.45, 2.1, 0xffc23d], [0.1, -2.1, 0x58d8b4], [0.1, 2.1, 0xff9560]]) {
    g.box(0x394e73, x, 0.34, z, 0.37, 0.66, 0.3)
    g.box(0xd2ced3, x, 0.94, z, 0.46, 0.6, 0.37)
    g.box(hue, x, 1.44, z, 0.43, 0.4, 0.43)
  }
  const geo = g.geo()
  geo.deleteAttribute('normal')
  return geo
}
