import { onApron } from './changi'
import type { Trail } from './trail'
import * as T from 'three'
import { clamp } from './geo'
import squares from './atlas-files.json'
import { sheet } from './swarm/night-memory'

const ox = -28170,
  oz = -20940
const span = 3840
const cells = 32
type TextureRead = (id: string) => Promise<CanvasImageSource>
type Patch = {
  i: number
  j: number
  id: string
  mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  pending: boolean
  detail?: T.Texture
}
// Read a source-derived land-use tile into the same texture for either renderer.
// The test harness supplies a disk reader in place of HTMLImageElement.
export const tileReader: { read: TextureRead } = {
  async read(id) {
    const image = new Image()
    image.src = '/map/atlas/' + id + '.webp'
    await image.decode()
    return image
  },
}
function tile(img: CanvasImageSource, lite = false) {
  const map = sheet(img, lite)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 2
  return map
}
// Each patch is a section of the same 120 m triangulated height field. One
// low-res image spans the island. Only nearby streets get their own texture.
export class Relief {
  mesh = new T.Group()
  patches: Patch[] = []
  overview?: T.Texture
  requested = false
  private retryAt = 0
  private warmed = new WeakSet<T.Texture>()
  private uploading = false // One at a time, so they can't land in the same frame.
  private frustum = new T.Frustum()
  private projection = new T.Matrix4()
  nextX = Infinity
  nextZ = Infinity
  constructor(
    public h: number[][],
    trail?: Trail,
  ) {
    this.mesh.visible = false
    // Runway markings, axles and the collision surface share one datum.
    // Constrain DEM noise only within the low, level reclaimed airfield.
    this.h = h = h.map((row, j) => row.map((v, i) => (onApron(ox + i * 120, oz + j * 120) ? 0 : v)))
    for (const id of squares) {
      const [i, j] = id.split('_').map(Number)
      const p: number[] = [],
        uv: number[] = [],
        indices: number[] = []
      for (let row = 0; row <= cells; row++)
        for (let col = 0; col <= cells; col++) {
          const a = i * cells + col,
            b = j * cells + row
          p.push(ox + a * 120, Math.max(0, h[b]?.[a] || 0), oz + b * 120)
          uv.push((i + col / cells) / 15, 1 - (j + row / cells) / 10)
          if (row > 0 && col > 0) {
            const k = row * 33 + col
            indices.push(k - 34, k - 1, k, k - 34, k, k - 33)
          }
        }
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geo.setIndex(indices)
      geo.computeVertexNormals()
      geo.userData.ground = true
      const m = new T.Mesh(geo, new T.MeshBasicMaterial())
      trail?.paint(m.material, [i, j])
      this.patches.push({ id, i, j, mesh: m, pending: false })
      this.mesh.add(m)
    }
  }
  private apply(s: Patch, detail?: T.Texture) {
    s.detail = detail
    s.mesh.material.userData.detail = !!detail
    s.mesh.material.map = detail || this.overview || null
    const uv = s.mesh.geometry.attributes.uv
    for (let a = 0; a < uv.count; a++) {
      const x = (a % 33) / 32,
        z = Math.floor(a / 33) / 32
      uv.setXY(a, detail ? x : (s.i + x) / 15, detail ? 1 - z : 1 - (s.j + z) / 10)
    }
    uv.needsUpdate = true
  }
  private distance(s: Patch) {
    return Math.hypot(this.nextX - ox - span * (s.i + 0.5), this.nextZ - oz - span * (s.j + 0.5))
  }
  private ensure(x: number, z: number, sea: boolean) {
    if (!this.requested && performance.now() >= this.retryAt) {
      this.requested = true
      void tileReader
        .read('island')
        .then((img) => {
          // The mainland keepsake shows this sheet in the Collection.
          this.overview = tile(img, true)
          for (const s of this.patches) if (!s.detail) s.mesh.material.map = this.overview
        })
        .catch(() => {
          // A missing image must not start a new request every frame.
          this.retryAt = performance.now() + 5000
          this.requested = false
        })
    }
    // Offshore, only the shared overview is drawn. Evict once through
    // the normal distance check and invalidate any outstanding decodes.
    if (sea ? this.nextX === Infinity : Math.hypot(x - this.nextX, z - this.nextZ) < 450) return
    this.nextX = sea ? Infinity : x
    this.nextZ = sea ? Infinity : z
    for (const s of this.patches) {
      const dist = this.distance(s)
      if (dist < 6100 && !s.detail && !s.pending) {
        s.pending = true
        void tileReader
          .read(s.id)
          .then((img) => {
            if (this.distance(s) <= 7550) this.apply(s, tile(img))
          })
          .catch(() => {})
          .finally(() => {
            s.pending = false
          })
      } else if (dist > 7550 && s.detail) {
        // The last uploaded map also lives in this patch's material uniforms.
        // A hidden patch won't draw again to replace that reference.
        s.mesh.material.dispose()
        s.detail.dispose()
        this.apply(s)
      }
    }
  }
  at(x: number, z: number) {
    return this.mesh.visible ? this.height(x, z) * this.mesh.scale.y : 0
  }
  // Raw survey height stays fixed as the game brings the hills into view.
  height(x: number, z: number) {
    const a = (x - ox) / 120,
      b = (z - oz) / 120,
      i = Math.floor(a),
      j = Math.floor(b),
      u = a - i,
      v = b - j
    if (i < 0 || i >= this.h[0].length - 1 || j < 0 || j >= this.h.length - 1) return 0
    const h = this.h
    // Interpolate on the same diagonal used for the actual triangles.
    const y00 = Math.max(0, h[j][i]),
      y01 = Math.max(0, h[j + 1][i]),
      y10 = Math.max(0, h[j][i + 1]),
      y11 = Math.max(0, h[j + 1][i + 1])
    return y00 * (1 - Math.max(u, v)) + y11 * Math.min(u, v) + (u > v ? y10 * (u - v) : y01 * (v - u))
  }
  // Spread the first atlas upload over the approach to the 56 m fade.
  // Tiles the last camera could see go first. A jump or late decode still
  // takes the normal first-draw path.
  warm(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, d: number) {
    if (this.uploading || d < 38 || d > 56 || !this.overview || this.nextX === Infinity) return
    let map = this.overview
    if (this.warmed.has(map)) {
      this.frustum.setFromProjectionMatrix(
        this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      )
      const waiting = this.patches.filter((s) => s.detail && !this.warmed.has(s.detail))
      const patch = waiting.find((s) => this.frustum.intersectsObject(s.mesh)) ?? waiting[0]
      if (!patch) return
      map = patch.detail!
    }
    this.warmed.add(map)
    this.uploading = true
    void this.upload(renderer, map).finally(() => (this.uploading = false))
  }
  // WebGL decodes a downloaded picture again as it uploads, holding up the
  // frame. Decode it in the background, then hand over a copy. The picture
  // stays as the source, so a lost context can still restore it.
  private async upload(renderer: T.WebGLRenderer, map: T.Texture) {
    const img = map.image as CanvasImageSource
    if (typeof HTMLImageElement === 'undefined' || !(img instanceof HTMLImageElement))
      return renderer.initTexture(map)
    try {
      const bitmap = await createImageBitmap(await (await fetch(img.src, { cache: 'force-cache' })).blob())
      const copy = document.createElement('canvas')
      copy.width = bitmap.width
      copy.height = bitmap.height
      copy.getContext('2d')!.drawImage(bitmap, 0, 0)
      bitmap.close()
      // The tile may have been left behind while it decoded.
      if (!this.patches.some((s) => s.detail === map)) return
      map.image = copy
      renderer.initTexture(map)
      copy.width = 0
    } catch {
      // Its first draw uploads it as usual.
    } finally {
      map.image = img
    }
  }
  setScale(d: number, sea: boolean, x: number, z: number) {
    // A reload can start offshore before an overview has been requested.
    // That case needs the coastline texture, but never the detailed patches.
    if (sea || d > 27) this.ensure(x, z, sea)
    this.mesh.visible = !sea && d > 56 && !!this.overview
    this.mesh.position.y = d <= 145 ? -0.048 : 0.015
    this.mesh.scale.y = clamp((d - 150) / 125, 0.00001, 1)
  }
}
