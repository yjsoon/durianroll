import { slices } from './slices'

// Same download as the map loader's worker, including hosts that have
// already decompressed the payload. Only the reply differs: many small
// messages, each of which the main thread unpacks in under a millisecond.
self.onmessage = async ({ data: name }) => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const r = await fetch('/map/' + name + '.bin', { signal: controller.signal })
    if (!r.ok) throw new Error(String(r.status))
    const raw = await r.arrayBuffer()
    const bytes = new Uint8Array(raw)
    const blob = new Blob([raw])
    const stream =
      bytes[0] === 31 && bytes[1] === 139 ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob.stream()
    const parts = slices(await new Response(stream).json())
    parts.forEach((data, i) => self.postMessage({ name, data, more: i < parts.length - 1 }))
  } catch (e) {
    self.postMessage({ name, error: String(e) })
  } finally {
    clearTimeout(timeout)
  }
}
