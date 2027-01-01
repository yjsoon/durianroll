import { cargoManifest } from './port-run'

// Small optional goals distributed across a whole run. A set only needs
// one example of each object, regardless of the service or the exact gate.
export const sets = [
  { title: 'Kopi break', items: ['Chope tissue', 'Kopi peng', 'Kaya toast'] },
  { title: 'Hawker classics', items: ['Chwee kueh', 'Laksa', 'Chicken rice', 'Prawn mee', 'Nasi lemak'] },
  { title: 'Market day', items: ['Tingkat', 'Pasar bag', 'Auntie’s trolley', 'Community cat'] },
  { title: 'Downstairs', items: ['Ice cream cart', 'Chess table', 'Laundry rack', 'Letter boxes'] },
  { title: 'Look both ways', items: ['Traffic light', 'Crossing signal', 'Overhead bridge', 'Road sign'] },
  {
    title: 'Last train',
    items: ['Double-decker', 'East West Line viaduct', 'East West Line carriage', 'Redhill MRT'],
  },
  { title: 'Skyline club', items: ['UOB Plaza One', 'OCBC Centre', 'Republic Plaza', 'Guoco Tower'] },
  { title: 'By the bay', items: ['Merlion', 'Esplanade', 'Singapore Flyer', 'Marina Bay Sands'] },
  {
    title: 'Boarding now',
    items: ['Jewel Changi Airport', 'Changi Control Tower', 'Changi Terminal 3', 'Passenger jet'],
  },
  {
    title: 'Forest floor',
    items: ['Keruing fruit', 'Petai pod', 'Singapore rhododendron', 'Elephant’s ear leaf'],
  },
  { title: 'Garden city', items: ['Pandan plant', 'Rain tree', 'Heritage tree', 'Palm'] },
  { title: 'Flag down a cab', items: ['Taxi', 'Taxi sign', 'Street name sign'] },
  { title: 'Window shopping', items: ['ION Orchard', 'Tang Plaza', 'Wisma Atria', 'Ngee Ann City'] },
  { title: 'River crossings', items: ['Cavenagh Bridge', 'Jubilee Bridge', 'Helix Bridge'] },
  { title: 'Wildlife crossings', items: ['Eco-Link@BKE', 'Mandai Wildlife Bridge', 'Eco-Link @ Bidadari'] },
  {
    title: 'Above the harbour',
    items: ['Cable car', 'SkyOrb cabin', 'HarbourFront Tower Two', 'Faber Peak'],
  },
  { title: 'Bells of Happiness', items: ['Golden bell', 'Jade bell'] },
  { title: 'Port call', items: cargoManifest },
  { title: 'Strait traffic', items: ['Tugboat', 'Oil tanker', 'Cruise liner', 'Container ship'] },
  { title: 'Island hopper', items: ['Sentosa', 'Pulau Ubin', 'Jurong Island', 'Pulau Tekong'] },
  { title: 'After school', items: ['Shuttlecock', 'Water bottle', 'Basketball', 'Football'] },
  {
    title: 'Down at the park',
    items: ['Drinking fountain', 'Barbecue pit', 'Picnic table', 'Park pavilion'],
  },
  { title: 'Tea time', items: ['Kueh lapis', 'Ang ku kueh', 'Ondeh ondeh', 'Kueh salat'] },
  { title: 'Fruit basket', items: ['Pomelo', 'Watermelon', 'Pineapple', 'Mandarin orange'] },
  { title: 'Nine lives', items: ['Tuxedo cat', 'Calico cat', 'Silver tabby', 'Seal-point cat'] },
  { title: 'Birdwatching', items: ['Rock pigeon', 'Javan myna', 'Junglefowl rooster', 'Junglefowl hen'] },
  { title: 'A walk in the park', items: ['Corgi', 'Singapore Special', 'Long-tailed macaque'] },
  { title: 'All aboard', items: ['Market auntie', 'Kopi uncle', 'Parasol walker', 'Commuter'] },
  { title: 'One more turn', items: ['Spring rider', 'Playground slide', 'Air walker'] },
  { title: 'Recess games', items: ['Five stones', 'Chapteh', 'Rattan ball'] },
  { title: 'School run', items: ['Transit card', 'Folded umbrella', 'School backpack'] },
  { title: 'Park canopy', items: ['Yellow flame', 'Pink trumpet tree', 'Coconut palm', 'Casuarina'] },
  { title: 'Park treasures', items: ['Frangipani', 'Ixora', 'Saga seeds'] },
  { title: 'Fetch!', items: ['Squeaky ball', 'Rope toy', 'Flying disc'] },
  { title: 'Catch the breeze', items: ['Paper boat', 'Pinwheel', 'Diamond kite'] },
  { title: 'Picnic break', items: ['Picnic basket', 'Rainbow bread ice cream', 'Ice pop'] },
  { title: 'Breakfast delivery', items: ['Kopi bag', 'Pandan waffle', 'Delivery bag'] },
  { title: 'Holiday snaps', items: ['Instant camera', 'Marina postcard', 'Merlion keyring'] },
  { title: 'Castle builders', items: ['Fan shell', 'Beach spade', 'Sand pail', 'Sandcastle'] },
  { title: 'Book out', items: ['Mess tray', 'Field bottle', 'Kitbag', 'Double bunk', 'Book-out ferry'] },
  { title: 'Playground treasures', items: ['Gasing', 'Kuti-kuti', 'Zero point rope'] },
]
const memberships = new Map(sets.flatMap((s, i) => s.items.map((name) => [name, i] as const)))
export type CollectionSet = (typeof sets)[number]

// Awards can arrive back to back when a whole district gets picked up.
// Show them in order. The queue and the animation clock never pause play.
export class SetProgress {
  private names = new Set<string>()
  private queue: { start: number; set: CollectionSet }[] = []
  count = 0
  add(name: string, time: number) {
    const idx = memberships.get(name)
    if (idx === undefined || this.names.has(name)) return
    this.names.add(name)
    const set = sets[idx]
    if (set.items.every((item) => this.names.has(item))) {
      this.count++
      this.queue.push({ start: Math.max(time, (this.queue.at(-1)?.start ?? -10) + 2.65), set })
    }
  }
  clearAwards() {
    this.queue.length = 0
  }
  awardAt(time: number) {
    const a = this.queue.find((t) => time >= t.start && time < t.start + 2.5)
    if (!a) return
    return { title: a.set.title, total: a.set.items.length, age: time - a.start }
  }
}
