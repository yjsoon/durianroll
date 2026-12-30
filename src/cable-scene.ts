import * as T from 'three'
import type { Game } from './game'
import type { IslandMap } from './map'
import { clamp, lerp, smooth } from './geo'
import { dimensions } from './skyline'
import { Batch } from './landmarks'
import { mat, gem } from './art'
import { VisibleRows } from './visible-rows'
import { CableView } from './cable-view'
import { type Ridge, terrain } from './ridge'
import { tileReader } from './relief'
import { cableSite } from './cable-sites'
import { cableLines, spot } from './ropeway'
import type { Ring } from './cable-ride'
import { model } from './props'

const rootX = -28170 + 3840 * 5,
  rootZ = -20940 + 3840 * 5
// Build a 2x2 land-use texture. The four source tiles also serve the
// ordinary city view. Failure to decode one leaves all terrain playable.
async function surface() {
  const c = document.createElement('canvas')
  c.width = c.height = 2048
  const cx = c.getContext('2d')!
  cx.fillStyle = '#a1c866'
  cx.fillRect(0, 0, 2048, 2048)
  await Promise.all(
    [5, 6].flatMap((i) =>
      [5, 6].map(async (j) => {
        try {
          const image = await tileReader.read(i + '_' + j)
          cx.drawImage(image, 1024 * (i - 5), 1024 * (j - 5), 1024, 1024)
        } catch {}
      }),
    ),
  )
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function hills(r: Ridge) {
  const w = r.h[0].length,
    xyz: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  for (let j = 0; j < r.h.length; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i,
        x = r.x + i * r.step,
        z = r.z + j * r.step
      xyz.push(x, r.h[j][i] * 0.1, z)
      uv.push((x - rootX) / 7680, 1 - (z - rootZ) / 7680)
      if (i && j) {
        if (r.h[j][i] >= 0 || r.h[j][i - 1] >= 0 || r.h[j - 1][i - 1] >= 0) idx.push(k - 1 - w, k - 1, k)
        if (r.h[j][i] >= 0 || r.h[j - 1][i] >= 0 || r.h[j - 1][i - 1] >= 0) idx.push(k - 1 - w, k, k - w)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  g.userData.ground = true
  const material = new T.MeshLambertMaterial({ color: 0x9fcc66 })
  void surface()
    .then((map) => {
      material.map = map
      material.color.set(0xffffff)
      material.needsUpdate = true
    })
    .catch(() => {})
  const mesh = new T.Mesh(g, material)
  mesh.name = 'Mount Faber and Sentosa ridges'
  return mesh
}

function streets(r: Ridge) {
  const b = new Batch()
  for (const [w, p] of r.roads) {
    const width = Math.min(8, w * 0.46)
    for (let i = 2; i < p.length; i += 2) {
      const x = p[i - 2],
        z = p[i - 1],
        u = p[i],
        v = p[i + 1]
      const len = Math.hypot(u - x, v - z)
      if (len < 0.1) continue
      const dx = (u - x) / len,
        dz = (v - z) / len
      const edge = (k: number, s: number): [number, number, number] => {
        const a = (k > 0 ? u : x) + k * dx * 0.36 - dz * s,
          c = (k > 0 ? v : z) + k * dz * 0.36 + dx * s
        return [a, 0.46 + terrain(r, a, c), c]
      }
      b.quad(
        edge(-1, -width),
        edge(-1, width),
        edge(1, width),
        edge(1, -width),
        w > 5.1 ? 0x8797a2 : w > 3.8 ? 0xb3b5ac : 0xe2d9bf,
      )
      if (w > 6.4) {
        const gx = (x + u) * 0.5,
          gz = (z + v) * 0.5
        const y = terrain(r, gx, gz) + 0.993
        b.rod([gx - dx * 2, y, gz - dz * 2], [gx + dx * 2, y, gz + dz * 2], 0.126, 0xfff7ce, 3)
      }
    }
  }
  const obj = b.build('Harbour roads')
  obj.children[0].castShadow = false
  return obj
}
function blocks(r: Ridge, g: Game, mesh: T.InstancedMesh) {
  const tmp = new T.Object3D(),
    c = new T.Color()
  const panel = mesh.geometry.getAttribute('panel') as T.InstancedBufferAttribute
  const roofs = new Batch()
  let index = 0
  for (let i = 0; i < g.sky.length; i++) {
    const row = g.sky[i],
      [x, z, , , h, w, l, angle] = row
    if (x < -6820 || x > -1690 || z < 340 || z > 5150 || g.omitted.has(i) || Math.max(w, l, h) < 3) continue
    const y = terrain(r, x, z)
    const height = h + Math.min(6, y)
    tmp.position.set(x, y + h - height * 0.5, z)
    tmp.scale.set(w, height, l)
    tmp.rotation.y = (angle * Math.PI) / 180
    tmp.updateMatrix()
    mesh.setMatrixAt(index, tmp.matrix)
    const [style, rows, cols, side] = dimensions(row)
    panel.setXYZW(index, style, rows, cols, side)
    mesh.setColorAt(index++, c.set([0xffefd9, 0xfaffef, 0xfffdf8, 0xfffbf4, 0xffe6da, 0xf1fcff][i % 6]))
    if (w > 9 && l > 7 && Math.hypot(x + 4200, z - 2600) < 1250) {
      roofs.box(
        x,
        y + h - 0.09,
        z,
        w + 0.66,
        0.563,
        l + 0.66,
        h > 28 ? 0xdadfdf : i % 4 ? 0xebdfc8 : 0xdaa17c,
        -tmp.rotation.y,
      )
      if (w > 25 || h > 29) {
        roofs.box(x, y + h + 0.33, z, w * 0.58, 1.72, l * 0.29, 0xb8c1c7, -tmp.rotation.y)
        for (let j = 0; j < (i % 3) + 1; j++)
          roofs.drum(
            x + (j - 1) * 1.96 * Math.cos(tmp.rotation.y),
            y + h + 2,
            z - (j - 1) * 1.96 * Math.sin(tmp.rotation.y),
            0.76,
            0.47,
            0x607385,
            7,
          )
      }
    }
  }
  mesh.count = index
  mesh.instanceMatrix.needsUpdate = panel.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.visible = true
  mesh.castShadow = false
  return roofs.build('Rooftops')
}

function hillTrees(r: Ridge) {
  const group = new T.Group()
  const trees = new T.InstancedMesh(
    gem,
    new T.MeshLambertMaterial({ flatShading: true }),
    r.trees.length * 2 + r.small.length,
  )
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.4, 0.52, 1, 5, 1, true),
    new T.MeshLambertMaterial({ color: 0x855934 }),
    r.small.length,
  )
  const t = new T.Object3D(),
    c = new T.Color()
  const greens = [0x6db035, 0x409545, 0x277e55, 0x51a731, 0x9cca43, 0x62ad38]
  let n = 0,
    m = 0
  for (const [x, z, w, h, v] of r.trees) {
    const y = terrain(r, x, z)
    for (let i = 0; i < 2; i++) {
      const diam = w * (i ? 0.812 : 1.34)
      t.position.set(x + Math.sin(n) * 0.213 * w, y + h * (i ? 0.69 : 0.325), z + Math.cos(n) * 0.235 * w)
      t.rotation.y = n * 1.13
      t.scale.set(diam, h * (i ? 1.036 : 1.44), diam * 0.89)
      t.updateMatrix()
      trees.setMatrixAt(n, t.matrix)
      trees.setColorAt(n, c.set(greens[(n + v) % greens.length]))
      n++
    }
  }
  for (const [x, z, h] of r.small) {
    const y = terrain(r, x, z)
    t.position.set(x, y + h * 0.38, z)
    t.scale.set(0.085 * h, h * 0.81, 0.085 * h)
    t.updateMatrix()
    trunks.setMatrixAt(m++, t.matrix)
    t.position.set(x, y + h * 0.795, z)
    t.rotation.y = n * 1.61
    t.scale.set(h * 0.985, h * 0.723, h * 0.83)
    t.updateMatrix()
    trees.setMatrixAt(n, t.matrix)
    trees.setColorAt(n, c.set(greens[n++ % greens.length]))
  }
  trees.count = n
  trunks.count = m
  trees.name = 'Ridge canopy'
  trunks.name = 'Street trees'
  group.add(trees, trunks)
  return group
}

function gate(r: Ring) {
  const b = new Batch(),
    accent = r.lane < 0 ? 0xffc523 : 0x00dabb,
    core = r.lane < 0 ? 0xfff893 : 0x64fff3
  const n = 18
  function arc(rad: number, i: number): [number, number, number] {
    const q = Math.PI * (i / n) * 2
    return [rad * Math.sin(q), rad * Math.cos(q), 0]
  }
  for (let i = 0; i < n; i++) {
    b.quad(arc(1.062, i), arc(1.062, i + 1), arc(1.41, i + 1), arc(1.41, i), i % 6 === 0 ? 0xfffffc : accent)
    b.quad(arc(1.38, i), arc(1.38, i + 1), arc(1.456, i + 1), arc(1.456, i), 0x284261)
    b.quad(arc(0.94, i), arc(0.94, i + 1), arc(1.06, i + 1), arc(1.06, i), core)
  }
  const hoop = b.build('Ring ' + r.index)
  const ring = hoop.children[0] as T.Mesh
  ring.castShadow = false
  ring.material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const bell = new T.Mesh(model(r.item.k), mat)
  bell.position.y = -0.72
  bell.scale.setScalar(1.5)
  hoop.add(bell)
  hoop.position.set(r.item.x, r.y + 1.565, r.item.z)
  hoop.rotation.y = -r.item.yaw
  return hoop
}
export class CableScene {
  readonly root = new T.Group()
  private cable = new CableView(true)
  private rings: T.Group[] = []
  private sites: T.Group[] = []
  private trees = new VisibleRows()
  private left = new T.Vector3()
  private focus = new T.Vector3()
  constructor(
    readonly map: IslandMap,
    readonly r: Ridge,
  ) {
    const g = map.game
    const ride = g.cableRide!
    this.root.name = 'Cable car outings'
    const canopy = hillTrees(r)
    for (const group of canopy.children) {
      group.frustumCulled = false
      this.trees.record(group as T.InstancedMesh)
    }
    this.root.add(this.cable.root, hills(r), streets(r), blocks(r, g, map.horizon), canopy)
    for (const line of cableLines)
      for (const s of line.stops) {
        const place = cableSite(s, false, true)
        place.position.set(s.x, s.base, s.z)
        this.root.add(place)
        this.sites.push(place)
      }
    this.rings = ride.rings.map(gate)
    this.root.add(...this.rings)
    map.scene.add(this.root)
  }
  // The outing ends in a new page load. Never keep the market's low
  // resolution ground and road meshes over the raised southern ridge.
  setVisible(scene: T.Scene, props: T.Object3D[]) {
    const map = this.map
    const keep = new Set<T.Object3D>([this.root, map.horizon, map.seaPlane, ...props])
    if (map.harbour) keep.add(map.harbour.root)
    for (const obj of scene.children) obj.visible = keep.has(obj)
  }
  update(g: Game, t: number, cam: T.PerspectiveCamera, dt: number, tilt: number) {
    const a = g.cableRide!,
      s = a.s,
      line = a.line
    this.cable.update(g)
    this.map.strait.update(g.x, g.z, 40, g.streetTime)
    for (const [i, m] of this.rings.entries()) {
      const ring = a.rings[i],
        d = ring.s - s
      m.visible = d > -3 && d < 220 && i >= a.cursor
      if (!m.visible) continue
      const focus = i === a.cursor
      m.children[1].rotation.y = Math.sin(t * 2.76 + i * 0.33) * 0.52
      m.children[1].rotation.z = Math.sin(t * 3.65 + i * 0.76) * 0.144
      m.scale.setScalar((focus ? 1.24 : 1) * lerp(1.03, 2.2, smooth(15, 135, d)))
    }
    for (const obj of this.sites) obj.visible = Math.hypot(obj.position.x - g.x, obj.position.z - g.z) < 1580
    const p = spot(line, s, 0, true)
    const forward = spot(line, Math.min(line.end, s + 32), 0, true)
    const back = spot(line, Math.max(0, s - 13), 0, true)
    const slope = (forward.y - back.y) / Math.hypot(forward.x - back.x, forward.z - back.z)
    const narrow = clamp(1.23 - cam.aspect, 0, 1)
    const dist = lerp(10.8, 13.6, narrow) + smooth(0, 100, s) * 0.8
    const angle = g.yaw
    const dx = Math.sin(angle),
      dz = -Math.cos(angle)
    const offset = a.lane * line.half * 0.38
    const elevate = clamp(tilt, -0.15, 0.29) * 8
    this.left.set(-dz, 0, dx)
    cam.position
      .set(p.x - dx * dist, p.y + 6.653 + elevate - clamp(slope * dist, -3.6, 1.46), p.z - dz * dist)
      .addScaledVector(this.left, offset)
    this.focus
      .set(p.x + dx * 9, p.y + 2.6 + Math.min(2, slope * 8), p.z + dz * 9)
      .addScaledVector(this.left, offset * 0.73)
    cam.up.set(0, 1, 0)
    cam.lookAt(this.focus)
    if (!g.steady) cam.rotateZ(a.transfer * 0.013)
    this.trees.select(cam, false)
    this.map.harbour?.update(cam, 1750, this.map.seaPlane.position.y, (x, z) => terrain(this.r, x, z))
  }
}
