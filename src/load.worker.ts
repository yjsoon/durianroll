// Some static hosts decompress the payload before the worker sees it.
// Inspect the magic bytes, regardless of the advertised content type.
self.onmessage = async ({ data: name }) => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const r = await fetch('/map/' + name + '.bin', { signal: controller.signal })
    if (!r.ok) {
      const retry = r.status >= 500 || r.status === 429 || r.status === 408
      self.postMessage({ name, error: String(r.status), retry })
      return
    }
    const raw = await r.arrayBuffer()
    const bytes = new Uint8Array(raw)
    const blob = new Blob([raw])
    const stream =
      bytes[0] === 31 && bytes[1] === 139
        ? blob.stream().pipeThrough(new DecompressionStream('gzip'))
        : blob.stream()
    const data = await new Response(stream).json()
    self.postMessage({ name, data })
  } catch (e) {
    self.postMessage({ name, error: String(e) })
  } finally {
    clearTimeout(timeout)
  }
}
