// Wire format for the optional traffic download after gzip decompression.
// Keep service indices in source order. Reverse carriageways share bytes
// on the wire only, never mutable arrays in the game.
import type { Network, Service } from './traffic'

export const lifeMagic = 0x3146494c // LIF1, little endian
export type LifeIndex = {
  network: Network
  names: string[]
  flags: number[]
  stations: Service[4][]
  count: number
}

export function unpackLife(raw: ArrayBuffer): Network {
  const header = new DataView(raw)
  if (header.getUint32(0, true) !== lifeMagic) throw Error('Unknown traffic format')
  const size = header.getUint32(4, true)
  const { network, names, flags, stations, count }: LifeIndex = JSON.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(raw, 8, size)),
  )
  const bytes = new Uint8Array(raw, 8 + size)
  const { roads, excluded } = network
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > bytes.length ||
    !Array.isArray(roads) ||
    roads.length ||
    !excluded ||
    !Array.isArray(network.centres) ||
    !Array.isArray(network.stops) ||
    !Array.isArray(names) ||
    !Array.isArray(flags) ||
    !Array.isArray(stations)
  )
    throw Error('Invalid traffic index')
  let pos = 0
  // Unsigned base-128 integers, limited to 31 bits. An out-of-bounds
  // read cannot terminate the loop, so truncated payloads also throw.
  const read = () => {
    let value = 0
    for (let shift = 0; shift <= 28; shift += 7) {
      const byte = bytes[pos++]
      if (shift === 28 && byte > 7) break
      value |= (byte & 127) << shift
      if (byte < 128) return value
    }
    throw Error('Invalid traffic integer')
  }
  let service = 0
  for (let i = 0; i < count; i++) {
    const name = names[read()]
    // Low bits denote a stop list and one-way traffic. The remaining
    // bits hold the road width in decimetres.
    const fields = read()
    const stops = fields & 1 ? stations[service++] : []
    if (typeof name !== 'string' || !Array.isArray(stops)) throw Error('Invalid traffic lookup')
    const points = read()
    const line: number[] = []
    if (points) {
      if (points > (bytes.length - pos) / 2) throw Error('Invalid traffic line')
      let x = 0,
        z = 0
      for (let j = 0; j < points; j++) {
        // Zigzag-coded deltas in decimetres.
        const a = read(),
          b = read()
        x += (a >>> 1) ^ -(a & 1)
        z += (b >>> 1) ^ -(b & 1)
        line.push(x / 10, z / 10)
      }
    } else {
      const reverse = read()
      if (reverse >= i) throw Error('Invalid traffic reference')
      const other = roads[reverse][3]
      for (let j = other.length - 2; j >= 0; j -= 2) line.push(other[j], other[j + 1])
    }
    roads.push([name, (fields >>> 2) / 10, (fields >>> 1) & 1, line, stops])
    const pairs = read()
    if (pairs) {
      const values: number[] = []
      excluded[i] = values
      let offset = 0
      for (let j = 0; j < pairs; j++) {
        offset += read()
        const mask = flags[read()]
        if (!Number.isInteger(mask)) throw Error('Invalid traffic mask')
        values.push(offset, mask)
      }
    }
  }
  if (pos !== bytes.length || service !== stations.length) throw Error('Invalid traffic length')
  return network
}
