import assert from 'node:assert/strict'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { Network } from '../src/traffic'
import { lifeMagic, unpackLife, type LifeIndex } from '../src/life-wire'

// Build-only. Keep the unmodified life.bin as a fallback, including if a
// later data refresh no longer fits the decimetre or flag conventions.
export function packLife(source: Uint8Array): Buffer {
  const network: Network = JSON.parse(gunzipSync(source).toString('utf8'))
  const { roads, excluded } = network
  const names = new Map<string, number>()
  // Keep common street clearance masks in single-byte table slots.
  const frequency = new Map<number, number>()
  for (const values of Object.values(excluded ?? {}))
    for (let i = 1; i < values.length; i += 2) frequency.set(values[i], (frequency.get(values[i]) ?? 0) + 1)
  const flags = [...frequency.keys()].sort((a, b) => frequency.get(b)! - frequency.get(a)!)
  const flagIds = new Map(flags.map((mask, i) => [mask, i]))
  const index: LifeIndex = {
    network: { ...network, roads: [], excluded: {} },
    names: [],
    flags,
    stations: [],
    count: roads.length,
  }
  // At most five bytes per coordinate or field. A fixed byte buffer
  // avoids the growing number[] that would otherwise back the stream.
  const capacity = roads.reduce((n, row, i) => n + 5 + row[3].length + (excluded?.[i]?.length ?? 0), 0)
  const bytes = Buffer.alloc(capacity * 5)
  let pos = 0
  const write = (n: number) => {
    if (!Number.isInteger(n) || n < 0 || n > 0x7fffffff) throw Error('Unencodable traffic integer')
    while (n >= 128) {
      bytes[pos++] = (n & 127) | 128
      n >>>= 7
    }
    bytes[pos++] = n
  }
  const delta = (n: number) => write((n << 1) ^ (n >> 31))
  const previous = new Map<string, number>()
  for (const [i, [name, width, direction, line, stops]] of roads.entries()) {
    if (!names.has(name)) names.set(name, names.size)
    write(names.get(name)!)
    write(Math.round(width * 10) * 4 + direction * 2 + Number(stops.length > 0))
    if (stops.length) index.stations.push(stops)
    const reversed: number[] = []
    for (let j = line.length - 2; j >= 0; j -= 2) reversed.push(line[j], line[j + 1])
    const reverse = previous.get(reversed.join())
    if (reverse !== undefined) {
      write(0)
      write(reverse)
    } else {
      if (!line.length) throw Error('Empty road')
      previous.set(line.join(), i)
      write(line.length / 2)
      let x = 0,
        z = 0
      for (let j = 0; j < line.length; j += 2) {
        const a = Math.round(line[j] * 10),
          b = Math.round(line[j + 1] * 10)
        delta(a - x)
        delta(b - z)
        x = a
        z = b
      }
    }
    const values = excluded?.[i] ?? []
    write(values.length / 2)
    for (let j = 0; j < values.length; j += 2) {
      write(values[j] - (values[j - 2] ?? 0))
      write(flagIds.get(values[j + 1])!)
    }
  }
  index.names = [...names.keys()]
  const meta = Buffer.from(JSON.stringify(index))
  const header = Buffer.alloc(8)
  header.writeUInt32LE(lifeMagic)
  header.writeUInt32LE(meta.length, 4)
  const raw = Buffer.concat([header, meta, bytes.subarray(0, pos)])
  const checked = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer
  assert.deepEqual(unpackLife(checked), network)
  return gzipSync(raw, { level: 9 })
}
