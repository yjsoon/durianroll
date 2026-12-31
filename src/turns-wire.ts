import type { TurnAtlas } from './bus-path'

export const turnsMagic = 0x314e5254 // TRN1, little-endian

// Worker side. Decompress to one transferable buffer. Four counts precede
// the edges, runs, service names and stop matches, in that order.
export function unpackTurns(raw: ArrayBuffer) {
  const bytes = new Uint8Array(raw)
  const prefix = new DataView(raw)
  const words = prefix.getUint32(4, true)
  function bad(): never {
    throw new Error('Invalid bus turn atlas')
  }
  if (prefix.getUint32(0, true) !== turnsMagic || words < 4 || words > 8_000_000) bad()
  let at = 8
  function read() {
    let value = 0
    for (let shift = 0; shift <= 28 && at < bytes.length; shift += 7) {
      const b = bytes[at++]
      value |= (b & 127) << shift
      if (b < 128) return value >>> 0
    }
    return bad()
  }
  function delta() {
    const n = read()
    return (n >>> 1) ^ -(n & 1)
  }
  const rows = new Int32Array(words)
  const edges = read(),
    runs = read(),
    names = read(),
    stops = read()
  rows.set([edges, runs, names, stops])
  if (4 + edges * 5 + runs * 2 + names + stops * 2 > words) bad()
  let end = 4 + edges * 5
  for (let column = 0; column < 5; column++) {
    for (let i = 4 + column; i < end; i += 5) rows[i] = delta()
  }
  // Almost every edge starts at the previous endpoint. Exact offsets
  // preserve the gaps between borrowed sections of different services.
  for (let i = 9; i < end; i += 5) {
    rows[i] += rows[i - 5] + rows[i - 3]
    rows[i + 1] += rows[i - 4] + rows[i - 2]
  }
  let next = 0
  for (let i = 0; i < runs; i++) {
    rows[end++] = read()
    const count = read()
    rows[end++] = count
    const until = end + count
    if (until > words) bad()
    while (end < until) {
      next += delta()
      const span = read() + 1
      if (next < 0 || next + span > edges || end + span > until) bad()
      for (let j = 0; j < span; j++) rows[end++] = next++
    }
  }
  for (let i = 0; i < names; i++) {
    const n = read()
    if (!n || n > 32 || at + n > bytes.length) bad()
    rows[end++] = n
    for (let j = 0; j < n; j++) {
      const code = bytes[at++]
      // These become property names on the main thread.
      if (!(code >= 48 && code <= 57) && !((code | 32) >= 97 && (code | 32) <= 122)) bad()
      rows[end++] = code
    }
  }
  let run = 0
  for (let i = 0; i < stops; i++) {
    const stop = read(),
      count = read()
    if (stop > 99999 || end + 2 + count * 3 > words) bad()
    rows[end++] = stop
    rows[end++] = count
    for (let j = 0; j < count; j++) {
      const route = read()
      run += delta()
      if (route >= names || run < 0 || run >= runs) bad()
      rows[end++] = route
      rows[end++] = run
      rows[end++] = read()
    }
  }
  if (end !== words || at !== bytes.length) bad()
  return rows
}

// The path sampler expects ordinary arrays (including .map of numbers to
// objects), writable, with no aliasing between routes sharing a sequence.
export function reviveTurns(rows: Int32Array): TurnAtlas {
  const edges: TurnAtlas['edges'] = new Array(rows[0])
  const runs: TurnAtlas['runs'] = new Array(rows[1])
  const names: string[] = new Array(rows[2])
  const matches: TurnAtlas['matches'] = {}
  let p = 4
  for (let i = 0; i < edges.length; i++, p += 5)
    edges[i] = [rows[p], rows[p + 1], rows[p + 2], rows[p + 3], rows[p + 4]]
  for (let i = 0; i < runs.length; i++) {
    const relation = rows[p++]
    const ids = new Array(rows[p++])
    for (let j = 0; j < ids.length; j++) ids[j] = rows[p++]
    runs[i] = [relation, ids]
  }
  for (let i = 0; i < names.length; i++) {
    let route = ''
    for (let j = rows[p++]; j > 0; j--) route += String.fromCharCode(rows[p++])
    names[i] = route
  }
  for (let i = 0; i < rows[3]; i++) {
    const calls: TurnAtlas['matches'][string] = {}
    matches[String(rows[p++]).padStart(5, '0')] = calls
    for (let j = rows[p++]; j > 0; j--, p += 3) calls[names[rows[p]]] = [rows[p + 1], rows[p + 2]]
  }
  return { edges, runs, matches }
}
