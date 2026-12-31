import type * as T from 'three'
import type { Sightline } from '../../sightline'

// Two things in the food centre still cover the fruit after the pop-out
// tests around the eye line have run. A dining table is wider than its
// test: the top can cover half the fruit while the pedestal stands clear.
// The hanging name board hides only once the lens is level with it, so it
// can fill the frame from a few metres back. Both take the fruit's existing
// sightline while the fruit is indoors. Tables share the one cut copy of the
// art material that the landmark models already have. The board adds one cut
// copy of its poster material, which keeps the poster's texture. No draw
// calls, textures or geometry.
const table = 12,
  distant = 3000
type Centre = {
  props: ReadonlyMap<number, T.InstancedMesh>
  hall: { roof: T.Object3D }
}
type Held = { on: boolean; batches: Map<T.InstancedMesh, T.Material>; board?: T.Object3D }
const held = new WeakMap<Sightline, Held>()

/** Call every frame before drawing. `inside` is whether the fruit is in the food centre. */
export function closeFocus(sightline: Sightline, { props, hall }: Centre, inside: boolean) {
  let mine = held.get(sightline)
  if (!inside) {
    // Street tables are drawn from the same two batches. Hand the batches
    // back whole, so nothing outside the food centre changes.
    if (mine?.on) {
      for (const batch of mine.batches.keys()) sightline.restore(batch)
      mine.on = false
    }
    return
  }
  if (!mine) held.set(sightline, (mine = { on: true, batches: new Map(), board: hall.roof.getObjectByName('hawker-sign') }))
  // A batch appears the first time a table of that detail level is drawn.
  for (const key of [table, table + distant]) {
    const batch = props.get(key)
    if (!batch) continue
    const cut = mine.batches.get(batch)
    // Sightline.use() skips anything it has already visited, including after
    // restore(). On a return visit put back the same cut material instead.
    if (cut) {
      if (!mine.on) batch.material = cut
    } else {
      sightline.use(batch)
      mine.batches.set(batch, batch.material as T.Material)
    }
  }
  mine.on = true
  // The board is only ever drawn with the hall, so it keeps its cut.
  if (mine.board) sightline.use(mine.board)
}
