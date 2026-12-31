import type { Object3D } from 'three'

// The market, Merlion and the six pocket models have recognisable outlines
// even at island scale. Include MBS here so a new pylon or CBD tower can
// never displace a favourite. These eight occupy the normal 86 seats.
const skyline = new Set([
  'market', 'LMerlion', 'LMarina Bay Sands', 'LSingapore Flyer', 'LArtScience Museum',
  'LION Orchard', 'LSupertree Grove', 'LJewel Changi Airport',
])
export const skylinePin = (id: string) => skyline.has(id)

// One representative of each scale. Keep the first until the player wins
// a rematch; duplicates still rotate out on the usual family cooldown.
export const trophy = (k: number) => k === 2 || k === 8 || k === 13

export function representative(list: Object3D[], index: number) {
  const { item, reclaimed } = list[index].userData
  if (!trophy(item.k)) return false
  for (let i = 0; i < list.length; i++) {
    const other = list[i].userData
    if (other.item.k !== item.k) continue
    if (other.reclaimed && !reclaimed) return false
    if (i < index && !!other.reclaimed === !!reclaimed) return false
  }
  return true
}

// The circular seat bites into the peel. Tip it off axis so one foot
// lands ahead of its neighbours. Transform the child before GPU packing,
// leaving the saved pivot, source geometry and free-standing stool alone.
export function feetOut(mesh: Object3D) {
  mesh.rotation.set(Math.PI - 0.29, 0, 0.18)
  mesh.position.set(0, -0.95, 0).applyQuaternion(mesh.quaternion)
}
