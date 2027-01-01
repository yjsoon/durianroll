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
  // The viewer uses the same pose library. Its clock and current frame
  // belong to this copy so browsing never advances a passenger in play.
  if (original.userData.rider) root.userData.rider = { ...original.userData.rider }
  for (const part of original.children) {
    const model = part.clone()
    model.traverse((o) => o.layers.set(0))
    root.add(model)
  }
  return root
}
function group(view: View, victory: boolean) {
  const { shell, stickers, game: g } = view
  const head = view.expression.head
  const fruit = new T.Group()
  const face = head.clone()
  face.visible = true
  const coat = shell.getObjectByName('husk')!.clone()
  // Avoid freezing a half blink on the postcard.
  const eyes = face.getObjectByName(view.expression.eyes.name)!
  if (eyes.scale.y < 0.55) {
    eyes.scale.y = face.getObjectByName('cheeks')!.scale.y
    eyes.position.y = 0
  }
  fruit.add(coat, face)
  const attachments = stickers.map((o) => {
    const obj = piece(o),
      a = o.userData
    // The finale lifts the islands off their seats into a ring around the fruit.
    if (victory && a.item.k === -3) {
      obj.position.copy(o.position)
      obj.quaternion.copy(o.quaternion)
      obj.scale.copy(o.scale)
    } else {
      obj.position.copy(a.finalPos ?? a.seat ?? o.position)
      obj.quaternion.copy(a.finalRot ?? o.quaternion)
    }
    obj.userData = {
      ...obj.userData,
      item: a.item,
      original: a.original,
      d: a.d,
      direction: obj.position.clone().normalize(),
    }
    fruit.add(obj)
    return obj
  })
  positionCargo(attachments, g.visual, victory)
  if (victory) fruit.quaternion.copy(shell.quaternion)
  else fruit.rotation.x = -0.1
  return fruit
}
export function haul(view: View) {
  const { game: g, stickers } = view
  const victory = g.won && !!g.result
  const location = g.indoors ? 'Tiong Bahru Market' : place(g)
  const list: Exhibit[] = [
    {
      key: victory ? 'victory' : 'haul',
      name: 'My durian',
      angle: 0,
      measure: format(g.d) + ' across · ' + g.count.toLocaleString('en-SG') + ' pickups',
      description: location,
      object: () => group(view, victory),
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
