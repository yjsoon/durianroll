import * as T from 'three'
import type { View } from './view'
import type { Exhibit } from './collection'
import type { Item } from './items'
import { format } from './game'
import { place } from './guide'
import { shortName } from './districts'
import { positionCargo } from './cargo'

// Use the turntable's own graph. No live simulation object is reparented.
// Do not clone the pose texture batches or a piece's road graph.
function piece(original: T.Object3D) {
  const root = new T.Group()
  for (const part of original.children) {
    const model = part.clone()
    model.traverse((o) => o.layers.set(0))
    root.add(model)
  }
  return root
}
function group(view: View) {
  const { shell, stickers, game: g } = view
  const head = view.expression.head
  const fruit = new T.Group()
  const peel = new T.Group()
  const face = head.clone()
  face.visible = true
  const coat = shell.getObjectByName('husk')!.clone()
  face.quaternion.identity()
  // Avoid freezing a half blink on the postcard.
  const eyes = face.getObjectByName(view.expression.eyes.name)!
  if (eyes.scale.y < 0.55) {
    eyes.scale.y = face.getObjectByName('cheeks')!.scale.y
    eyes.position.y = 0
  }
  peel.quaternion.copy(head.quaternion).invert()
  fruit.add(peel, face)
  peel.add(coat)
  const attachments = stickers.map((o) => {
    const obj = piece(o),
      a = o.userData
    obj.position.copy(a.finalPos ?? a.seat ?? o.position)
    obj.quaternion.copy(a.finalRot ?? o.quaternion)
    obj.userData = { item: a.item, original: a.original, d: a.d, direction: obj.position.clone().normalize() }
    peel.add(obj)
    return obj
  })
  // No ground in a turntable. Let the underside spring all the way out.
  const axes = new T.Group()
  axes.quaternion.copy(head.quaternion)
  positionCargo(attachments, axes, new T.Group(), g.visual, false, undefined, true)
  const count = attachments.length
  for (let i = 0; i < count; i++) {
    const p = attachments[i],
      item = p.userData.item as Item
    if (item.id === 'LMarina Bay Sands') {
      fruit.add(p)
      p.visible = true
      p.position.set(-0.348, 0.491, 0.124)
      p.rotation.set(0.28, -1.03, 0.386, 'ZXY')
      p.scale.setScalar(0.419)
    }
  }
  fruit.rotation.x = -0.1
  return fruit
}
export function haul(view: View) {
  const { game: g, stickers } = view
  const location = g.indoors ? 'Tiong Bahru Market' : place(g)
  const list: Exhibit[] = [
    {
      key: 'haul',
      name: 'My durian',
      angle: 0,
      measure: format(g.d) + ' across · ' + g.count.toLocaleString('en-SG') + ' pickups',
      description: location,
      object: () => group(view),
    },
  ]
  // Retain individual instances. Two buses may have very different
  // destinations and each block deserves its own address.
  for (let i = stickers.length - 1; i >= 0; i--) {
    const source = stickers[i]
    const t = source.userData.item as Item
    const home = t.k === -1 ? g.housing?.byIndex.get(t.idx!) : undefined
    const description = home
      ? home[2] + ' · ' + home[4] + ' storeys' + (home[5] ? ' · ' + home[5] : '')
      : t.k === -1 && t.address
        ? t.address
        : t.route && t.dest
          ? 'To ' + t.dest
          : t.k === -3
            ? 'Singapore islands'
            : t.id === 'LMarina Bay Sands'
              ? 'The SkyPark crowns the pile.'
              : 'Collected on this roll'
    list.push({
      key: t.id,
      name: shortName(t),
      description,
      measure: format(t.s) + ' · ' + (stickers.length - i) + ' of ' + stickers.length,
      object: () => piece(source),
      angle: t.k === 19 ? -1.077 : -0.52,
      flat: t.k === -3,
    })
  }
  return list
}
