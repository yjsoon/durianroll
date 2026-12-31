// After a build: node --expose-gc --import tsx tools/bench-map.ts [rounds] [sky|turns|life]
// Compare both paths through the *built* worker. Use the exact bytes from
// dist, already in memory. No network, simulated bandwidth, or API keys.
// The payload goes to one MessagePort. The timing record arrives on
// another after postMessage returns. receiveMessageOnPort drains the former
// synchronously, so the UI-side clone is in the measured interval.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { MessageChannel, receiveMessageOnPort, Worker as Thread } from 'node:worker_threads'
import { gunzipSync } from 'node:zlib'
import { load } from '../src/map-loader'

const assets = readdirSync('dist/assets')
const module = resolve('dist/assets', assets.find((f) => /^load\.worker-.*\.js$/.test(f))!)
const server = `
const { parentPort, workerData: { module, port, path, legacy } } = require('node:worker_threads')
const input = require('node:fs').readFileSync(path)
const raw = input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength)
let start, sender, cpu
globalThis.self = globalThis
globalThis.fetch = async url => {
  if (legacy && url.startsWith('/assets/')) return { ok: false, status: 404 }
  if ('dist' + url !== path) throw Error('Unexpected URL ' + url)
  return { ok: true, async arrayBuffer() {
    cpu = process.threadCpuUsage()
    start = performance.now()
    return raw
  }}
}
globalThis.postMessage = (message, options) => {
  sender = performance.now()
  port.postMessage(message, options?.transfer)
  const posted = performance.now()
  if (message.rows?.byteLength) throw Error('Transfer did not detach buffer')
  if (message.error) throw Error(message.error)
  const used = process.threadCpuUsage(cpu)
  parentPort.postMessage({start, sender, posted, workerCPU:(used.user+used.system)/1000})
}
import(module).then(() => {
  parentPort.on('message', data => self.onmessage({ data }))
  parentPort.postMessage(null)
})
`

type Stamp = { start: number; sender: number; posted: number; workerCPU: number }
type Sample = Record<string, number>
let active: Thread
let service: Transport
class Transport {
  onmessage!: (message: { data: unknown }) => void
  constructor() {
    service = this
  }
  postMessage(name: string) {
    active.postMessage(name)
  }
}
Object.assign(globalThis, { Worker: Transport })
async function trial(path: string, name: string, reference: unknown) {
  const { port1, port2 } = new MessageChannel()
  const thread = (active = new Thread(server, {
    eval: true,
    workerData: { module, path, port: port1, legacy: path.startsWith('dist/map/') },
    transferList: [port1],
  }))
  try {
    let result: Promise<unknown>
    return await new Promise<Sample>((resolve, reject) => {
      thread.on('error', reject)
      thread.on('message', (stamp: Stamp | null) => {
        if (!stamp) {
          global.gc?.()
          result = load(name)
          void result.catch(reject)
          return
        }
        const cpu = process.threadCpuUsage()
        const receive = performance.now()
        const data = receiveMessageOnPort(port2)!.message
        const restore = performance.now()
        service.onmessage({ data })
        const done = performance.now()
        const used = process.threadCpuUsage(cpu)
        // Compare the restored data using the same promise consumers use.
        result!
          .then((actual) => {
            assert.deepEqual(actual, reference)
            resolve({
              worker: stamp.sender - stamp.start,
              post: stamp.posted - stamp.sender,
              workerCPU: stamp.workerCPU,
              dispatch: receive - stamp.posted,
              receive: restore - receive,
              restore: done - restore,
              ui: done - receive,
              uiCPU: (used.user + used.system) / 1000,
              wall: done - stamp.start,
            })
          })
          .catch(reject)
      })
    })
  } finally {
    port2.close()
    await thread.terminate()
  }
}
const rounds = Number(process.argv[2] || 5)
assert(Number.isInteger(rounds) && rounds > 0)
const layers = ['sky', 'life', 'turns']
if (process.argv[3]) assert(layers.includes(process.argv[3]))
for (const name of process.argv[3] ? [process.argv[3]] : layers) {
  const file = assets.find((f) => f.startsWith(name + '-') && f.endsWith('.bin'))
  assert(file, 'Build before running the benchmark')
  const packed = 'dist/assets/' + file
  const canonical = 'dist/map/' + name + '.bin'
  const reference = JSON.parse(gunzipSync(readFileSync(canonical)).toString())
  const times = new Map([
    [canonical, [] as Sample[]],
    [packed, [] as Sample[]],
  ])
  for (let i = 0; i < rounds; i++) {
    for (const file of i % 2 ? [packed, canonical] : [canonical, packed]) {
      times.get(file)!.push(await trial(file, name, reference))
    }
  }
  console.log(
    'Node',
    process.version,
    rounds,
    'fresh workers per path, median ms from in-memory gzip to restored ' + name + ' rows',
  )
  const summary: Record<string, Sample> = {}
  for (const [file, records] of times) {
    const median: Sample = { bytes: readFileSync(file).length }
    for (const key of Object.keys(records[0])) {
      const values = records.map((r) => r[key]).sort((a, b) => a - b)
      const mid = values.length >> 1
      median[key] = +((values[mid] + values[(values.length - 1) >> 1]) / 2).toFixed(3)
    }
    summary[file === canonical ? 'original' : 'packed'] = median
  }
  console.table(summary)
}
