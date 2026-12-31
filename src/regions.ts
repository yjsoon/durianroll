import { load } from './map-loader'

// Group sixteen neighbouring street supplements per request. Keep the market
// and its exit in the same region and let older regions go during long trips.
export function region(key: string) {
  const [i, j] = key.split('_').map(Number)
  return Math.floor((i + 2) / 4) + '_' + Math.floor((j + 1) / 4)
}

export class Regions<T> {
  private recent = new Map<string, Record<string, T>>()
  constructor(private directory: string) {}

  async get(key: string): Promise<T | undefined> {
    const id = region(key)
    let pages = this.recent.get(id)
    if (!pages) {
      try {
        // Simultaneous neighbours share one pending job in map-loader.
        pages = await load<Record<string, T>>(this.directory + '/' + id)
      } catch {
        // The original street layer has its own walking fallback.
        return
      }
    }
    this.recent.delete(id)
    if (this.recent.size >= 3) this.recent.delete(this.recent.keys().next().value!)
    this.recent.set(id, pages)
    return pages[key]
  }
}
