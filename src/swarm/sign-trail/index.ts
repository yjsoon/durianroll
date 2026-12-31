import type { Item } from '../../items'
import boards from './boards.json'

// Keep the street-name collectible (including its save and souvenir),
// with a second, approach-specific panel below the enamel blade.
export function walkingSigns(
  key: string,
  add: (x: number, z: number, make: () => Item[]) => void,
  make: typeof import('../../items').makeProp,
) {
  for (const [i, b] of boards.entries()) {
    if (`${Math.floor(b.x / 2048)}_${Math.floor(b.z / 2048)}` !== key) continue
    add(b.x, b.z, () => {
      const pole = make(`sign-trail/${b.x}/${b.z}`, 63, b.x, b.z, b.yaw)
      return [{ ...pole, stop: b.name, idx: Number(b.brown), trailFace: i }]
    })
  }
}
