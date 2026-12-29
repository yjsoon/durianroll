import { loadImage } from '@napi-rs/canvas'
import { tileReader } from './src/relief'
const pending = new Set<Promise<unknown>>()
tileReader.read = async (id) => {
  const p = loadImage('public/map/atlas/' + id + '.webp')
  pending.add(p)
  try {
    return (await p) as unknown as HTMLImageElement
  } finally {
    pending.delete(p)
  }
}
export async function finishTiles() {
  if (pending.size) {
    await Promise.all(pending)
    await new Promise<void>((r) => setImmediate(r))
  }
}
