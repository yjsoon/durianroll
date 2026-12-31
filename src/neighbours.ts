import { sandCrab } from './sand-crab'
import type { Item } from './items'

// Keep walk styles in the same order as the wardrobe in people.ts.
// World walkers retain their special motion and clearance. A rider is
// a normal souvenir with a little more information baked into its kind.
export const firstRider = 98
export const neighbours = [
  ['Market auntie', 1.56, 'Eh, my groceries!'],
  ['Morning jogger', 1.75, 'One more round!'],
  ['Parasol walker', 1.61, 'Got shade up here!'],
  ['Kopi uncle', 1.66, 'Careful, still hot!'],
  ['Park runner', 1.6, 'New personal best!'],
  ['Commuter', 1.79, 'Faster than the train!'],
] as const
export const tuxedo = 104,
  calico = 105,
  silver = 106,
  seal = 107
export const communityCats = [9, tuxedo, calico, silver, seal] as const
export const villageDog = 108,
  corgi = 109,
  pigeon = 110,
  mynah = 111,
  rooster = 112,
  hen = 113,
  macaque = 114
export const wildlife = [
  ['Tuxedo cat', 0.59, 'White socks, black tie!'],
  ['Calico cat', 0.54, 'Three colours, one cat!'],
  ['Silver tabby', 0.62, 'Striped like a tiger!'],
  ['Seal-point cat', 0.55, 'Blue eyes, brown paws!'],
  ['Singapore Special', 0.96, 'Good dog, lah!'],
  ['Corgi', 0.69, 'Short legs, big journey!'],
  ['Rock pigeon', 0.34, 'Still looking for crumbs.'],
  ['Javan myna', 0.246, 'Oi! Oi! Oi!'],
  ['Junglefowl rooster', 0.73, 'Wake up already!'],
  ['Junglefowl hen', 0.46, 'The whole brood is here!'],
  ['Long-tailed macaque', 0.94, 'MacRitchie express!'],
] as const
export const isRider = (k: number) => k >= firstRider && k < firstRider + neighbours.length
export const isCat = (k: number) => k === 9 || (k >= tuxedo && k <= seal)
export const isBird = (k: number) => k >= pigeon && k <= hen
export const isAnimal = (k: number) => k === 9 || k === 10 || k === sandCrab || (k >= tuxedo && k <= macaque)
export const isLiving = (k: number) => isRider(k) || isAnimal(k)
export const walkerHeight = (style: number) => neighbours[style][1]
export function aboard(t: Item): Item {
  if (t.k !== -4) return t
  const style = t.motion?.walk ?? 0
  if (!neighbours[style]) return t
  return { ...t, k: firstRider + style, name: neighbours[style][0] }
}
