import { isDeepStrictEqual } from 'node:util'
import { gzipSync, gunzipSync } from 'node:zlib'
import type { TurnAtlas } from '../src/bus-path'
import { reviveTurns, turnsMagic, unpackTurns } from '../src/turns-wire'

// Keep the original order and decimetre precision. Store edge columns
// separately, runs as ranges of consecutive edge IDs, service names once.
export function packTurns(source: Uint8Array) {
  const atlas: TurnAtlas = JSON.parse(gunzipSync(source).toString())
  const { edges, runs, matches } = atlas
  const stops = Object.entries(matches)
  const services = new Map<string, number>()
  for (const [, calls] of stops)
    for (const route of Object.keys(calls)) if (!services.has(route)) services.set(route, services.size)
  let words = 4 + edges.length * 5
  const bytes: number[] = []
  function put(value: number) {
    if (!Number.isSafeInteger(value) || value < 0 || value > 0xffffffff)
      throw new Error('Invalid turn value: ' + value)
    while (value >= 128) {
      bytes.push((value & 127) | 128)
      value >>>= 7
    }
    bytes.push(value)
  }
  const delta = (value: number) => put(value < 0 ? -2 * value - 1 : 2 * value)
  put(edges.length)
  put(runs.length)
  put(services.size)
  put(stops.length)
  for (let column = 0; column < 5; column++) {
    let next = 0
    for (const edge of edges) {
      delta(edge[column] - next)
      if (column < 2) next = edge[column] + edge[column + 2]
    }
  }
  let next = 0
  for (const [relation, ids] of runs) {
    put(relation)
    put(ids.length)
    words += 2 + ids.length
    for (let i = 0; i < ids.length; ) {
      delta(ids[i] - next)
      let j = i + 1
      while (j < ids.length && ids[j] === ids[j - 1] + 1) j++
      put(j - i - 1)
      next = ids[j - 1] + 1
      i = j
    }
  }
  for (const route of services.keys()) {
    if (!/^[A-Za-z0-9]+$/.test(route)) throw new Error('Invalid bus service ' + route)
    put(route.length)
    for (const char of route) bytes.push(char.charCodeAt(0))
    words += 1 + route.length
  }
  let run = 0
  for (const [stop, calls] of stops) {
    put(Number(stop))
    const entries = Object.entries(calls)
    put(entries.length)
    words += 2 + 3 * entries.length
    for (const [route, [id, at]] of entries) {
      put(services.get(route)!)
      delta(id - run)
      run = id
      put(at)
    }
  }
  const raw = new ArrayBuffer(8 + bytes.length)
  const prefix = new DataView(raw)
  prefix.setUint32(0, turnsMagic, true)
  prefix.setUint32(4, words, true)
  new Uint8Array(raw, 8).set(bytes)
  if (!isDeepStrictEqual(reviveTurns(unpackTurns(raw)), atlas)) throw new Error('Inexact bus turn atlas')
  return gzipSync(new Uint8Array(raw), { level: 9 })
}
