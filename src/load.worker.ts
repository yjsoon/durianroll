import { unpackSky } from './sky-wire'
import { unpackTurns } from './turns-wire'
import { unpackLife } from './life-wire'

declare const __MAP_PACKS__: Record<string, string>
const packed = new Map<string, string>(
  typeof __MAP_PACKS__ === 'undefined' ? [] : Object.entries(__MAP_PACKS__),
)

function deliver(name: string, raw: ArrayBuffer) {
  if (name === 'life') {
    self.postMessage({ name, data: unpackLife(raw) })
    return
  }
  const rows = name === 'sky' ? unpackSky(raw) : unpackTurns(raw)
  self.postMessage({ name, rows }, { transfer: [rows.buffer] })
}

// Some static hosts decompress the payload before the worker sees it.
// Inspect the magic bytes, regardless of the advertised content type.
async function payload(r: Response) {
  const raw = await r.arrayBuffer()
  const bytes = new Uint8Array(raw)
  if (bytes[0] !== 31 || bytes[1] !== 139) return new Response(raw)
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip')))
}

self.onmessage = async ({ data: name }) => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const url = packed.get(name)
    if (url) {
      // A tab opened before a release can request an expired asset. Fall
      // back to the canonical map, including the usual timeout and retries.
      try {
        const r = await fetch(url, { signal: controller.signal })
        if (r.ok) {
          deliver(name, await (await payload(r)).arrayBuffer())
          return
        }
      } catch {
        // Also recover from broken gzip, a truncated pack or bad magic.
      }
      packed.delete(name)
    }
    const r = await fetch('/map/' + name + '.bin', { signal: controller.signal })
    if (!r.ok) {
      const retry = r.status >= 500 || r.status === 429 || r.status === 408
      self.postMessage({ name, error: String(r.status), retry })
      return
    }
    const data = await (await payload(r)).json()
    self.postMessage({ name, data })
  } catch (e) {
    self.postMessage({ name, error: String(e) })
  } finally {
    clearTimeout(timeout)
  }
}
