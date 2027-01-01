import { cargoManifest } from './port-run'

// Small optional goals distributed across a whole run. A set only needs
// one example of each object, regardless of the service or the exact gate.
export const sets = [
  {
    title: 'Kopi break',
    items: ['Chope tissue', 'Kopi peng', 'Kaya toast'],
    hint: 'Check both sides of the aisle upstairs at Tiong Bahru Market.',
  },
  {
    title: 'Hawker classics',
    items: ['Chwee kueh', 'Laksa', 'Chicken rice', 'Prawn mee', 'Nasi lemak'],
    hint: 'Roll past the tray carts at Tiong Bahru Market for prawn mee and nasi lemak.',
  },
  {
    title: 'Market day',
    items: ['Tingkat', 'Pasar bag', 'Auntie’s trolley', 'Community cat'],
    hint: 'Pick up the shopping upstairs at Tiong Bahru Market. The cats patrol Seng Poh Road.',
  },
  {
    title: 'Downstairs',
    items: ['Ice cream cart', 'Chess table', 'Laundry rack', 'Letter boxes'],
    hint: 'Follow the kerb past the ice cream cart on Lim Liak Street in Tiong Bahru.',
  },
  {
    title: 'Look both ways',
    items: ['Traffic light', 'Crossing signal', 'Overhead bridge', 'Road sign'],
    hint: 'Watch for the green man at junctions and a footbridge over Tiong Bahru Road.',
  },
  {
    title: 'Last train',
    items: ['Double-decker', 'East West Line viaduct', 'East West Line carriage', 'Redhill MRT'],
    hint: 'Catch a bus on Tiong Bahru Road. Head west to the pink station at Redhill.',
  },
  {
    title: 'Skyline club',
    items: ['UOB Plaza One', 'OCBC Centre', 'Republic Plaza', 'Guoco Tower'],
    hint: 'Sweep through Raffles Place, then head south to Tanjong Pagar for Guoco Tower.',
  },
  {
    title: 'By the bay',
    items: ['Merlion', 'Esplanade', 'Singapore Flyer', 'Marina Bay Sands'],
    hint: 'Start at Merlion Park and roll clockwise around Marina Bay. Save the SkyPark for last.',
  },
  {
    title: 'Boarding now',
    items: ['Jewel Changi Airport', 'Changi Control Tower', 'Changi Terminal 3', 'Passenger jet'],
    hint: 'Look for a small twin-engine jet parked at a gate at Changi.',
  },
  {
    title: 'Forest floor',
    items: ['Keruing fruit', 'Petai pod', 'Singapore rhododendron', 'Elephant’s ear leaf'],
    hint: 'Look down at the Prunus Trail fork on the Monkey trail walk at MacRitchie.',
  },
  {
    title: 'Garden city',
    items: ['Pandan plant', 'Rain tree', 'Heritage tree', 'Palm'],
    hint: 'Find pandan in Tiong Bahru. Use Trees on the map to spot a Heritage Tree.',
  },
  {
    title: 'Flag down a cab',
    items: ['Taxi', 'Taxi sign', 'Street name sign'],
    hint: 'Watch for a blue taxi sign on Orchard Road. Catch a cab as it pulls away.',
  },
  {
    title: 'Window shopping',
    items: ['ION Orchard', 'Tang Plaza', 'Wisma Atria', 'Ngee Ann City'],
    hint: 'Start at Orchard MRT. Check both sides of Orchard Road, then roll towards Somerset.',
  },
  {
    title: 'River crossings',
    items: ['Cavenagh Bridge', 'Jubilee Bridge', 'Helix Bridge'],
    hint: 'Follow the river from the Fullerton Hotel past the Merlion and out into Marina Bay.',
  },
  {
    title: 'Wildlife crossings',
    items: ['Eco-Link@BKE', 'Mandai Wildlife Bridge', 'Eco-Link @ Bidadari'],
    hint: 'Look for forest over the BKE, Mandai Lake Road and Bidadari Park Drive.',
  },
  {
    title: 'Above the harbour',
    items: ['Cable car', 'SkyOrb cabin', 'HarbourFront Tower Two', 'Faber Peak'],
    hint: 'Roll under the Mount Faber Line in Free Play. Watch for a round cabin.',
  },
  {
    title: 'Bells of Happiness',
    items: ['Golden bell', 'Jade bell'],
    hint: 'Try the Cable car ride. Change wires for gold on the left and jade on the right.',
  },
  {
    title: 'Port call',
    items: cargoManifest,
    hint: 'Follow the ferry wakes to the container stacks and cranes at Pasir Panjang.',
  },
  {
    title: 'Strait traffic',
    items: ['Tugboat', 'Oil tanker', 'Cruise liner', 'Container ship'],
    hint: 'Look south of Marina Bay for the liner with bright orange lifeboats.',
  },
  {
    title: 'Island hopper',
    items: ['Sentosa', 'Pulau Ubin', 'Jurong Island', 'Pulau Tekong'],
    hint: 'After Marina Bay Sands, start with the smaller islands. Look northeast for Ubin and Tekong.',
  },
  {
    title: 'After school',
    items: ['Shuttlecock', 'Water bottle', 'Basketball', 'Football'],
    hint: 'Start on the path in Bukit Gombak Park. Scout the nearby courts for balls.',
  },
  {
    title: 'Down at the park',
    items: ['Drinking fountain', 'Barbecue pit', 'Picnic table', 'Park pavilion'],
    hint: 'Find a drinking fountain in Sembawang Park, then head for the picnic tables.',
  },
  {
    title: 'Tea time',
    items: ['Kueh lapis', 'Ang ku kueh', 'Ondeh ondeh', 'Kueh salat'],
    hint: 'Try the Kueh run. Follow the tiled five-foot way along Joo Chiat Road for all four flavours.',
  },
  {
    title: 'Fruit basket',
    items: ['Pomelo', 'Watermelon', 'Pineapple', 'Mandarin orange'],
    hint: 'Roll down the ramp at Tiong Bahru Market and follow the fruit crates along Seng Poh Road.',
  },
  {
    title: 'Nine lives',
    items: ['Tuxedo cat', 'Calico cat', 'Silver tabby', 'Seal-point cat'],
    hint: 'Try the Community cats walk on Seng Poh Road. Watch for four different coats.',
  },
  {
    title: 'Birdwatching',
    items: ['Rock pigeon', 'Javan myna', 'Junglefowl rooster', 'Junglefowl hen'],
    hint: 'Try two walks: Birdwatching in Bukit Ho Swee and Junglefowl in Outram.',
  },
  {
    title: 'A walk in the park',
    items: ['Corgi', 'Singapore Special', 'Long-tailed macaque'],
    hint: 'Meet both dogs in Bishan–Ang Mo Kio Park. Follow the Monkey trail at MacRitchie.',
  },
  {
    title: 'All aboard',
    items: ['Market auntie', 'Kopi uncle', 'Parasol walker', 'Commuter'],
    hint: 'Watch the footpaths outside Tiong Bahru Market and the crowds along Orchard Road.',
  },
  {
    title: 'One more turn',
    items: ['Spring rider', 'Playground slide', 'Air walker'],
    hint: 'Try Gelenggang Park. Look for swinging footplates near the playground.',
  },
  {
    title: 'Recess games',
    items: ['Five stones', 'Chapteh', 'Rattan ball'],
    hint: 'Roll past the rainbow hoops at Toa Payoh Dragon Playground for a second set of toys.',
  },
  {
    title: 'School run',
    items: ['Transit card', 'Folded umbrella', 'School backpack'],
    hint: 'Scout Raffles Place Park for a blue card and a bright red umbrella.',
  },
  {
    title: 'Park canopy',
    items: ['Yellow flame', 'Pink trumpet tree', 'Coconut palm', 'Casuarina'],
    hint: 'Try the Dog run in Bishan for flowers, then East Coast Park for palms and casuarinas.',
  },
  {
    title: 'Park treasures',
    items: ['Frangipani', 'Ixora', 'Saga seeds'],
    hint: 'Look down in Kampong Glam Park. Red saga seeds lie among the fallen flowers.',
  },
  {
    title: 'Fetch!',
    items: ['Squeaky ball', 'Rope toy', 'Flying disc'],
    hint: 'Follow the path in the Japanese Garden. Look for paw prints on the ball and disc.',
  },
  {
    title: 'Catch the breeze',
    items: ['Paper boat', 'Pinwheel', 'Diamond kite'],
    hint: 'Start with the paper boat at Dhoby Ghaut Green. Come back bigger for the kite.',
  },
  {
    title: 'Picnic break',
    items: ['Picnic basket', 'Rainbow bread ice cream', 'Ice pop'],
    hint: 'Pick up frozen treats in Novena Park. Check the edge of the path for a basket.',
  },
  {
    title: 'Breakfast delivery',
    items: ['Kopi bag', 'Pandan waffle', 'Delivery bag'],
    hint: 'Try both pavements along Seng Poh Road outside Tiong Bahru Market.',
  },
  {
    title: 'Holiday snaps',
    items: ['Instant camera', 'Marina postcard', 'Merlion keyring'],
    hint: 'Follow the promenade in Merlion Park towards the fountain. Look for a tiny lion.',
  },
  {
    title: 'Castle builders',
    items: ['Fan shell', 'Beach spade', 'Sand pail', 'Sandcastle'],
    hint: 'Collect tools on Siloso Beach, then cross the lagoon to the sandcastle.',
  },
  {
    title: 'Book out',
    items: ['Mess tray', 'Field bottle', 'Kitbag', 'Double bunk', 'Book-out ferry'],
    hint: 'Follow the Pulau Tekong waterfront. Come back at 96 m for the ferry.',
  },
  {
    title: 'Playground treasures',
    items: ['Gasing', 'Kuti-kuti', 'Zero point rope'],
    hint: 'Follow the rainbow hoops to the dragon’s head at Toa Payoh Dragon Playground.',
  },
  {
    title: 'Satay Street',
    items: ['Ketupat', 'Peanut sauce', 'Satay sticks'],
    hint: 'Roll between the grills on Boon Tat Street beside Lau Pa Sat. Start with sugarcane juice.',
  },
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
