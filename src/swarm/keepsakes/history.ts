import type { Game, Item } from '../../game'
import { badge } from '../../finds'
import { neighbourhood } from '../../heritage'
import zones from '../../neighbourhoods.json'
import { savedObject, saves } from '../../saves'

const storageKey = 'sgKeepsakes'
const market = 'Tiong Bahru Market'
const offshore = 'Singapore waters'
const station = 'Orchard MRT'
const zoneName = (name: string) => name.replace(/ Subzone$/, '')
const validKey = (key: string) => badge(key) > 0 || /^service\/\d{1,3}[a-z]?\/.{1,60}$/i.test(key)

// No coordinates, player data, wall clock, item IDs or artwork in storage.
// Pin order is independent of the two rolls, just like the field guide.
export class Keepsakes {
  private places = new Map<string, string>()
  private dirty = false
  pins: string[] = []

  constructor(guide: Record<string, boolean>) {
    const data = savedObject(storageKey)
    if (data?.version !== 1) return
    const unlocked = (key: string) => guide[key] === true && validKey(key)
    if (Array.isArray(data.pins)) {
      for (const key of data.pins.slice(0, 3))
        if (typeof key === 'string' && unlocked(key) && !this.pins.includes(key)) this.pins.push(key)
      this.dirty = this.pins.length !== data.pins.length
    }
    // Only public map labels can reach a downloaded image, even after a
    // damaged import. Old guide entries have no recorded pickup location.
    const labels = new Set([market, offshore, station, ...zones.map((row) => zoneName(row[0] as string))])
    for (const [key, area] of Object.entries(data.places ?? {}).slice(0, 1024))
      if (unlocked(key) && typeof area === 'string' && labels.has(area)) this.places.set(key, area)
  }

  record(g: Game, item: Item, bus?: string) {
    const remember = (key: string) => {
      if (this.places.has(key) || !validKey(key) || this.places.size >= 1024) return
      const area = g.indoors ? market : g.orchard?.inside ? station : neighbourhood(item.x, item.z)?.name
      this.places.set(key, area ? zoneName(area) : offshore)
      this.dirty = true
    }
    remember(item.name)
    if (bus) remember(bus)
  }

  location(key: string) {
    return this.places.get(key) ?? 'Place unknown'
  }

  flush() {
    if (!this.dirty) return
    saves.setItem(
      storageKey,
      JSON.stringify({ version: 1, pins: this.pins, places: Object.fromEntries(this.places) }),
    )
    this.dirty = false
  }

  edit(pins: string[]) {
    this.pins = pins
    this.dirty = true
    this.flush()
  }
}
