// Check the gallery against the real directories. A misspelled road or a
// discontinued bus can still return HTTP 200 and quietly open the market.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { loadImage } from '@napi-rs/canvas'
import { sessionName } from '../src/after-school'
import { findArrival } from '../src/bus-stops'
import { chosenLine } from '../src/cable-ride'
import { tripFor } from '../src/day-trips'
import { readLocation } from '../src/location'
import { findMall } from '../src/malls'
import { rowVisit } from '../src/row-visits'
import { isStreetTour } from '../src/street-tour'
import { walkName } from '../src/walks'
import { play, type World } from './play-route/route'

const photos = new Map<string, URL>()
for (const file of ['README.md', 'docs/reference-ride.md']) {
  const md = readFileSync(file, 'utf8')
  // The expressway diagram is the sole static illustration in these two guides.
  const pictures = [...md.matchAll(/!\[[^\]]+\]\(((?:docs\/)?images\/[\w-]+\.webp)\)/g)]
    .map((m) => m[1])
    .filter((name) => name !== 'docs/images/expressways.webp')
  const links = md.matchAll(/\[!\[[^\]]+\]\(((?:docs\/)?images\/[\w-]+\.webp)\)\]\(([^)]+)\)/g)
  const linked = Array.from(links)
  assert(pictures.length > 0, file)
  assert.deepEqual(
    linked.map((m) => m[1]),
    pictures,
    file + ' has an unlinked game picture',
  )
  for (const [, image, href] of linked) {
    const url = new URL(href)
    assert.equal(url.origin, 'https://durianroll.tk.sg', image)
    assert.equal(url.pathname, '/', image)
    const { width, height } = await loadImage(join(dirname(file), image))
    assert(width && height, image)
    photos.set(file + ' ' + image, url)
  }
}

function destination({ map, game }: World, url: URL) {
  const p = url.searchParams
  if (p.has('trip')) return tripFor(p)
  if (p.has('walk')) return walkName(p.get('walk'))
  if (p.has('play')) return sessionName(p.get('play'))
  if (p.has('row')) return rowVisit(p.get('row'))
  if (p.has('cable')) return chosenLine(p.get('cable'))
  if (p.has('mall')) return findMall(p.get('mall'))
  if (p.has('postal')) return map.housing?.byPostal.get(p.get('postal')!)
  if (p.has('bus')) return findArrival(game.traffic!, game, p)
  if (p.has('sign')) return game.corners?.find(p.get('sign')!)
  if (p.has('road')) {
    const road = map.roads.find(p.get('road')!)
    return road?.landing && (!p.has('cruise') || road.route !== undefined)
  }
  if (p.has('watch')) {
    const tour = p.get('watch')
    return isStreetTour(tour) || tour === 'full' || tour === 'mbs'
  }
  if (p.has('at')) {
    const pos = readLocation(p)
    return pos && map.data.chunks.includes(Math.floor(pos.x / 2048) + '_' + Math.floor(pos.z / 2048))
  }
  return ['', '?night=1', '?port=1'].includes(url.search)
}

await play({
  start: 'cats',
  hz: 30,
  seconds: 1 / 30,
  controls: () => ({}),
  async enter(world) {
    await Promise.all([world.map.housingReady, world.map.signsReady])
    for (const [file, url] of photos) assert(destination(world, url), file + ' ' + url.search)
  },
})
console.log(photos.size, 'playable gallery pictures decoded and destinations resolved')
