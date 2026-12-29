self.onmessage = async ({ data: name }) => {
  try {
    const r = await fetch('/map/' + name + '.bin')
    if (!r.ok) throw Error(String(r.status))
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
  }
}
