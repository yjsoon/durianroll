import * as T from 'three'
import { Art, gold, ink, mat, white } from '../../art'
import type { Game } from '../../game'
import { model, specs } from '../../props'
import { level } from '../../road-level'
import { finish, menu, type Rally } from './rally'

// Gold hoops are guides. Only the snack at the foot of each one sticks.
function marker(kind: number) {
  const a = new Art()
  const ring = new T.TorusGeometry(0.37, 0.034, 5, 18)
  a.add(ring, gold, 0, 0.41, 0)
  ring.dispose()
  for (const side of [-1, 1]) {
    a.box(white, side * 0.073, 0.88, 0, 0.2, 0.067, 0.052, 0, side * 0.54)
    a.box(gold, side * 0.073, 1.01, 0, 0.2, 0.067, 0.052, 0, side * 0.54)
  }
  a.add(model(kind), 0xffffff, 0, 0, 0, specs[kind][1])
  const mesh = new T.InstancedMesh(a.geo(), mat, 8)
  mesh.frustumCulled = false
  mesh.count = 0
  return mesh
}

export function markers(highway: T.Group, rally: Rally) {
  // The surface scene is hidden underground. Keep these in the same pass
  // as the road (after the portal clears depth) on WebGL and Lite.
  const root = new T.Group()
  root.renderOrder = 2
  highway.add(root)
  const rows = menu.map(marker)
  const paint = new Art()
  for (let i = 0; i < 18; i++) {
    for (let j = 0; j < 3; j++) {
      paint.box((i + j) % 2 ? white : ink, (i - 8.5) / 18, 0, (j - 1) * 0.38, 1 / 18, 0.012, 0.38)
    }
  }
  const stripe = new T.Mesh(paint.geo(), mat)
  stripe.visible = false
  root.add(...rows, stripe)
  const transform = new T.Matrix4()
  return {
    draw(g: Game) {
      const p = g.carriage
      for (const row of rows) row.count = 0
      if (p) {
        for (let i = rally.first; i < rally.drops.length; i++) {
          const { item, y, at } = rally.drops[i]
          if (at > p.at + 125) break
          if (g.taken.has(item.id)) continue
          const row = rows[menu.indexOf(item.k)]
          transform.makeRotationY(item.yaw).setPosition(item.x, y + 0.02, item.z)
          row.setMatrixAt(row.count++, transform)
        }
      }
      for (const row of rows) {
        row.visible = row.count > 0
        if (row.visible) row.instanceMatrix.needsUpdate = true
      }
      const road = rally.finishLine
      stripe.visible = !!road
      if (road) {
        const { x, z, yaw } = road.point(finish)
        stripe.position.set(x, level(road, finish) + 0.045, z)
        stripe.rotation.set(Math.atan((level(road, finish + 1) - level(road, finish - 1)) / 2), -yaw, 0, 'YXZ')
        stripe.scale.x = road.width(finish) * 1.9
      }
    },
    dispose() {
      root.removeFromParent()
      for (const row of rows) {
        row.dispose()
        row.geometry.dispose()
      }
      stripe.geometry.dispose()
    },
  }
}
