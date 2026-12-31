// node --import tsx tools/night/check-moon.ts
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import * as T from 'three'
import { LiteRenderer } from '../../src/lite'
import { haze, nightSky } from '../../src/night/sky'

// A centred moon used to disappear into its first navy halo, and off-axis
// rays showed alternating light and dark stripes. Inspect the actual pixels
// against a projected circle rather than snapshotting renderer-specific PNGs.
Object.assign(globalThis, {
  document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) },
})
const renderer = new LiteRenderer()
const scene = new T.Scene()
scene.fog = new T.Fog(haze, 100, 1200)
scene.userData.night = true
const sky = nightSky()
scene.add(sky)
const lights = sky.getObjectByName('Moon and stars') as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
const { position } = lights.geometry.attributes
const triangles = (lights.geometry.index?.count ?? position.count) / 3
assert.equal(sky.children.length, 2)
assert(triangles < 1250 && position.count < 2200 && !lights.material.map)
for (let i = 0; i < position.count; i++) {
  const r = new T.Vector3().fromBufferAttribute(position, i).length()
  assert(r > 0.97 && r < 0.99, 'Outside every cloud bank, inside the far plane')
}
const direction = new T.Vector3(0.734, 0.349, -0.58).normalize()
const right = new T.Vector3(-direction.z, 0, direction.x).normalize()
const up = new T.Vector3().crossVectors(right, direction)
const ray = new T.Vector3()
const craters = [
  [-0.014, 0.016, 0.009, 0.008],
  [0.017, -0.008, 0.015, 0.012],
  [0.023, 0.008, 0.005, 0.005],
]
const radii = [0.044, 0.049, 0.059, 0.079]
const seen = [0, 0, 0]
let samples = 0,
  frames = 0
for (const [w, h, fov] of [[884, 498, 62], [390, 844, 98], [320, 180, 70]]) {
  renderer.setSize(w, h)
  const camera = new T.PerspectiveCamera(fov, w / h, 0.035)
  const focal = 0.5 * h * camera.projectionMatrix.elements[5]
  for (const far of [2300, 3150, 8100, 11100, 36800, 250000]) {
    camera.far = far
    camera.updateProjectionMatrix()
    camera.position.set(9228, 2.3 + 0.003 * far, -8534.6)
    sky.scale.setScalar(far === 3150 ? 2720 : far)
    sky.position.copy(camera.position)
    for (const [turn, pitch] of [[0, 0], [0.15, -0.2], [-0.3, -0.36]]) {
      camera.lookAt(direction.clone().addScaledVector(right, turn).addScaledVector(up, pitch).add(camera.position))
      renderer.render(scene, camera)
      const pixels = renderer.image.data
      const centre = direction.clone().multiplyScalar(far * 0.98).add(camera.position).project(camera)
      const u = w * (1 + centre.x) * 0.5,
        v = h * (1 - centre.y) * 0.5
      const extent = Math.ceil(focal * 0.15)
      let face = 0
      for (let j = Math.max(0, Math.floor(v - extent)); j < Math.min(h, v + extent); j++)
        for (let i = Math.max(0, Math.floor(u - extent)); i < Math.min(w, u + extent); i++) {
          // Lite samples at integer centres. Intersect this ray with the
          // original illustration plane, leaving the polygon edges a margin.
          ray.set(i - w / 2, h / 2 - j, -focal).applyQuaternion(camera.quaternion)
          const depth = 0.87 / direction.dot(ray)
          const x = right.dot(ray) * depth,
            y = up.dot(ray) * depth
          const r = Math.hypot(x, y)
          if (r > 0.085 || radii.some((radius) => Math.abs(radius - r) < 0.0002)) continue
          const p = 4 * (j * w + i),
            red = pixels[p],
            green = pixels[p + 1],
            blue = pixels[p + 2]
          if (r < 0.044) {
            assert(red >= 250 && green >= 225 && blue > 175, 'A gap or stripe in the face')
            face++
            let nearest = Infinity
            for (const [k, [a, b, rx, ry]] of craters.entries()) {
              const distance = Math.hypot((x - a) / rx, (y - b) / ry)
              if (distance < 0.97) {
                assert(blue < 194, 'A crater is missing')
                seen[k]++
              }
              nearest = Math.min(nearest, distance)
            }
            if (nearest > 1.01) assert(blue > 200, 'Unexpected mark on the face')
          } else if (r < 0.049) assert(red > 90 && blue > 160, 'Missing rim')
          else if (r < 0.059) assert(red > 45 && red < 90, 'Broken inner glow')
          else if (r < 0.079) assert(red > 33 && red < 45, 'Broken outer glow')
          else assert(red < 33, 'Light outside the moon')
          samples++
        }
      assert(face > 100)
      frames++
    }
  }
}
assert(seen.every((n) => n > 100))
console.log('Moon OK', { frames, samples, triangles, vertices: position.count })
