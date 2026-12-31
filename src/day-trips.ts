import { saves, session } from './saves'
import { depart, type Desk } from './swarm/trip-quota'

// Keep the menu independent of the scene modules. Their JS, CSS and art
// should only be requested when opening a trip, never at normal startup.
export const trips = [
  {
    id: 'orchard-underground',
    title: 'Orchard Underground',
    caption: 'Catch the MRT and transfer between the two lines.',
    area: 'NS22 · TE14',
  },
  {
    id: 'jewel-interior',
    title: 'Jewel after landing',
    caption: 'Match the bags, pick orchids and spot the Skytrain.',
    area: 'Changi T3',
  },
  {
    id: 'river-run',
    title: 'Singapore River Run',
    caption: 'Deliver four parcels or bring eight bumboats home.',
    area: 'Robertson Quay · Fullerton',
  },
  {
    id: 'seletar',
    title: 'Seletar flypast',
    caption: 'Race between viewing spots to catch three take-offs.',
    area: 'The Oval · Seletar Airport',
  },
  {
    id: 'skyville',
    title: 'SkyVille at Dawson',
    caption: 'Ride the lifts and bring two sky garden blooms home.',
    area: 'Queenstown · Levels 36 & 47',
  },
  {
    id: 'container-port',
    title: 'Container Shuffle',
    caption: 'Ride the crane, stack the ship and chase the tug.',
    area: 'Pasir Panjang',
  },
  {
    id: 'little-india',
    title: 'Last orders at Tekka',
    caption: 'Serve three tables, then race the shutters back.',
    area: 'Little India · Serangoon Road',
  },
  {
    id: 'junction-rally',
    title: 'Junction Rally',
    caption: 'Read the signs and take the KPE to the PIE.',
    area: 'East Coast Parkway · Kallang',
  },
  {
    id: 'trick-lines',
    title: 'Trick lines',
    caption: 'Pop the kerb, bank left or right and land in a ring.',
    area: 'Padang · Saint Andrew’s Road',
  },
  {
    id: 'kallang-wave',
    title: 'Start the Kallang Wave',
    caption: 'Boost across three lines, score and roll a victory lap.',
    area: 'CC6 · National Stadium',
  },
  {
    id: 'kopi-lab',
    title: 'Kopi Lab',
    caption: 'Serve three iced drinks. Stay for a round of hot kopi.',
    area: 'Tiong Bahru Market',
  },
  {
    id: 'supertrees',
    title: 'Supertree Grove',
    caption: 'Hunt orchids, cross the Skyway and splash into the lily pond.',
    area: 'Gardens by the Bay',
  },
  {
    id: 'soundwalk',
    title: 'Soundwalk',
    caption: 'Follow five sounds from the stalls to bus 33, even on mute.',
    area: 'Tiong Bahru',
  },
  {
    id: 'southern-ferry',
    title: 'Last ferry to Lazarus',
    caption: 'Catch the ferry and pack a picnic before the tide turns.',
    area: 'Marina South Pier · St John’s',
  },
  {
    id: 'mandai-wings',
    title: 'Feathers over Mandai',
    caption: 'Spot three birds and ride a gust above the canopy.',
    area: 'Bird Paradise',
  },
  {
    id: 'night-lap',
    title: 'Marina Bay Night Lap',
    caption: 'Slipstream five open-wheel cars and boost past the flag.',
    area: 'Marina Bay · 19 turns',
  },
] as const
export type DayTrip = (typeof trips)[number]['id']
export const isTrip = (value: string | null): value is DayTrip => trips.some((t) => t.id === value)
// A named trip takes precedence, even when a stale alias is also present.
// Match the same registered destination for the splash, launch and retry.
export function tripFor(options: URLSearchParams) {
  const requested = options.get('trip') ??
    (options.get('f1') === '1' ? 'night-lap' : options.get('tricks') === '1' ? 'trick-lines' : null)
  return trips.find((trip) => trip.id === requested)
}
const progressKey = (id: DayTrip) => 'sgTrip/' + id
export const visited = (id: DayTrip) => saves.getItem(progressKey(id)) === '1'
export function stampTrip(id: DayTrip) {
  if (!visited(id)) saves.setItem(progressKey(id), '1')
}

// A day trip has its own clock and never writes either roll. Only the
// return slot follows the player, including after leaving an interior.
export function withReturnSlot(url: string, current = location.href) {
  const target = new URL(url, current)
  if (new URL(current).searchParams.get('save') === 'street') target.searchParams.set('save', 'street')
  return target.href
}
export function tripLink(id?: DayTrip, current = location.href) {
  const url = new URL(current)
  url.search = ''
  url.hash = ''
  if (id) url.searchParams.set('trip', id)
  return withReturnSlot(url.href, current)
}
// A full browser store may hold this trip's stamp in memory only, so ask
// before the page goes. main.ts has asked already and passes straight through.
export function leaveTrip(id?: DayTrip, desk?: Desk, confirmed = false) {
  depart(() => {
    session.removeItem('sgTrial')
    location.replace(tripLink(id))
  }, desk, confirmed)
}

// Both paths replace the document, even though the destination is the same
// trip. Build a fresh URL only after confirmation so Stay cannot flip a mode.
export function restartTrip() {
  depart(() => location.reload())
}
export function changeSize(wasGiant: boolean) {
  depart(() => {
    const url = new URL(location.href)
    if (wasGiant) url.searchParams.delete('return')
    else url.searchParams.set('return', 'giant')
    location.replace(url.href)
  })
}
