// Auntie Gao of Gao Gao Breakfast reads a Countdown roll back to the player
// as an order chit. Every line rests on something this roll recorded: the
// saved tally below, the landmarks taken or the numbers on the result.

const kinds = {
  stall: ['stall', 'stalls', 'Market stall'],
  building: ['building', 'buildings'],
  erp: ['ERP gantry', 'ERP gantries', 'ERP gantry'],
  bus: ['bus', 'buses', 'Double-decker', 'Single-decker'],
  auntie: ['market auntie', 'market aunties', 'Market auntie'],
  uncle: ['kopi uncle', 'kopi uncles', 'Kopi uncle'],
  commuter: ['commuter', 'commuters', 'Commuter'],
  runner: ['jogger', 'joggers', 'Morning jogger', 'Park runner'],
  shelter: ['bus shelter', 'bus shelters', 'Bus shelter'],
  taxi: ['taxi', 'taxis', 'Taxi'],
  car: [
    'car',
    'cars',
    'Hatchback',
    'Family saloon',
    'Seven-seater',
    'Compact crossover',
    'Executive saloon',
    'Market van',
  ],
  macaque: ['macaque', 'macaques', 'Long-tailed macaque'],
  otter: ['otter', 'otters', 'Otter'],
  dog: ['dog', 'dogs', 'Singapore Special', 'Corgi'],
  cat: ['cat', 'cats', 'Community cat', 'Tuxedo cat', 'Calico cat', 'Silver tabby', 'Seal-point cat'],
  bird: ['bird', 'birds', 'Rock pigeon', 'Javan myna', 'Junglefowl rooster', 'Junglefowl hen'],
  tree: [
    'tree',
    'trees',
    'Palm',
    'Rain tree',
    'Heritage tree',
    'Trumpet tree',
    'Pink trumpet tree',
    'Yellow flame',
    'Coconut palm',
    'Casuarina',
  ],
  trolley: ['auntie’s trolley', 'aunties’ trolleys', 'Auntie’s trolley'],
  seat: ['seat', 'seats', 'Kopitiam stool', 'Seat', 'Hawker table'],
  tray: ['tray', 'trays', 'Food tray', 'Tray cart'],
  tissue: ['tissue packet', 'tissue packets', 'Chope tissue'],
  durian: ['durian', 'durians', 'Durian'],
  kopi: ['kopi', 'kopi', 'Kopi peng', 'Golden kopi', 'Kopi bag'],
  food: [
    'plate',
    'plates',
    'Chicken rice',
    'Laksa',
    'Kaya toast',
    'Dim sum',
    'Chwee kueh',
    'Nasi lemak',
    'Prawn mee',
    'Curry puff',
  ],
} as const
export type Kind = keyof typeof kinds
export type Order = Partial<Record<Kind, number>>
const order = Object.keys(kinds) as Kind[]
const byName = new Map<string, Kind>(order.flatMap((kind) => kinds[kind].slice(2).map((name) => [name, kind])))

/** Which counter a pickup belongs to. A landmark is named on the chit instead. */
export const kindOf = (t: { name: string; k: number }, site = false): Kind | undefined =>
  site ? undefined : t.k === -1 ? 'building' : byName.get(t.name)

/** Only whole, positive counters of known kinds survive a reload. */
export function readOrder(saved: unknown): Order {
  const out: Order = {}
  if (saved && typeof saved === 'object')
    for (const kind of order) {
      const n = (saved as Order)[kind]
      if (Number.isSafeInteger(n) && n! > 0) out[kind] = n
    }
  return out
}

export type Facts = {
  /** The formatted diameter on the result, such as "6.98 m". */
  size: string
  count: number
  bestChain: number
  order: Order
  /** The newest landmark of this roll, if it took any. */
  site?: string
  /** Her own market is one of the landmarks. */
  market?: boolean
  /** A walker or vehicle beside the durian that is only just too big. */
  near?: { name: string; at: string }
}

const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
const say = (n: number) => words[n] ?? n.toLocaleString('en-SG')
type Rule = [kind: Kind, min: number, line: (n: string) => string]
// Rarest first. One specific observation beats general praise.
const rules: Rule[] = [
  ['stall', 2, (n) => `${n} stalls! The whole row is gone. Rental who pay?`],
  ['stall', 1, () => 'You took my neighbour’s stall. She ask me, I say I don’t know.'],
  ['building', 2, (n) => `${n} buildings gone. The landlord will be calling you.`],
  ['building', 1, () => 'One whole building. The people upstairs okay or not?'],
  ['erp', 1, () => 'You took the ERP gantry. Finally, somebody.'],
  ['bus', 2, (n) => `${n} buses and still no seat?`],
  ['bus', 1, () => 'A whole bus on a durian. The fare how you charge?'],
  ['auntie', 3, (n) => `${n} market aunties on one durian. The gossip up there must be very good.`],
  ['auntie', 1, () => 'You took the market auntie. Who’s minding the stall now?'],
  ['uncle', 1, () => 'You took the kopi uncle? Then who is drinking my kopi?'],
  ['commuter', 3, (n) => `${n} commuters. First time nobody complain the ride is slow.`],
  ['commuter', 1, () => 'One commuter on board. He says it is faster than the train.'],
  ['shelter', 1, () => 'You took the bus shelter. Later rain, everybody stand where?'],
  ['taxi', 2, (n) => `${n} taxis, and not one of them on call.`],
  ['car', 3, (n) => `${n} cars. The COE you pay or I pay?`],
  ['macaque', 1, () => 'A macaque! Hold your plastic bag tight, ah.'],
  ['otter', 1, () => 'Otters! One comes, the whole family comes. Always like that.'],
  ['dog', 1, () => 'You took somebody’s dog for a roll. Walk also can, you know.'],
  ['cat', 3, (n) => `${n} cats. They chose you already. Cannot return.`],
  ['runner', 2, (n) => `${n} joggers. They wanted one more round, not this kind.`],
  ['bird', 3, (n) => `${n} birds. All of them were waiting for my crumbs.`],
  ['tree', 3, (n) => `${n} trees. Garden city become garden durian.`],
  ['trolley', 1, () => 'You took an auntie’s trolley. She will find you. They always do.'],
  ['seat', 4, (n) => `${n} seats and tables gone. Now my customers eat standing.`],
  ['tray', 3, (n) => `${n} trays returned… to a durian. Creative, lah.`],
  ['tissue', 4, (n) => `${n} tissue packets. You chope the whole market, is it?`],
  ['durian', 2, (n) => `${n} durians on a durian. Family reunion, ah?`],
  ['kopi', 3, (n) => `${n} kopi in four minutes. Tonight confirm cannot sleep.`],
  ['food', 5, (n) => `${n} plates and you never queue? Very lucky, you.`],
]
// The queue at a bus stop is made of commuters.
const nearName: Record<string, string> = { Commuter: 'bus queue', 'Singapore Special': 'Singapore Special' }

export type Slip = { line: string; items: string[]; hint?: string }
export function slip(f: Facts): Slip {
  const has = (kind: Kind) => f.order[kind] ?? 0
  const rule = rules.find(([kind, min]) => has(kind) >= min)
  const line = f.market
    ? 'Eh! My stall was inside that market. Now I work from your durian, is it?'
    : f.site
      ? `${f.site} also you take. The tourists will be very confused.`
      : rule
        ? rule[2](say(has(rule[0])))
        : !f.count
          ? 'Four minutes and nothing? Come, sit. Auntie make you kopi.'
          : f.bestChain >= 8
            ? `A streak of ${f.bestChain}! Even my kopi queue never moves so fast.`
            : f.count < 12
              ? `${say(f.count)} pickup${f.count === 1 ? '' : 's'}. Window-shopping also must buy something, you know.`
              : `${f.size} in four minutes. Eat so much, still got room for kaya toast?`
  const items = order
    .filter(has)
    .slice(0, 3)
    .map((kind) => has(kind).toLocaleString('en-SG') + ' ' + kinds[kind][has(kind) === 1 ? 0 : 1])
  const near = f.near
  const kind = near && byName.get(near.name)
  const hint =
    near && near.at !== f.size && !(kind && has(kind))
      ? `${f.size}! The ${nearName[near.name] ?? near.name.toLowerCase()} goes at ${near.at}.`
      : undefined
  return { line, items, hint }
}
