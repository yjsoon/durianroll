/** Run the production worker as a separate JS thread. Read the exact bytes
 * published by Vite. Substitute a static file transport so no server, sign-in
 * or API key is required. Covers coalescing, corrupt responses and retry. */
import assert from 'node:assert/strict'
import { Worker as Thread } from 'node:worker_threads'
import { gunzipSync } from 'node:zlib'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { load } from './src/map-loader'
import { reviveSky } from './src/sky-wire'
import { reviveTurns } from './src/turns-wire'
import type { Overview, Sky, Chunk } from './src/game'
import type { SurveyData } from './src/survey'
import { audioFiles, nearbyFiles } from './src/ambience'
import type { JunctionData } from './src/junctions'
import type { CornerLayer } from './src/corners'
import type { Shop } from './src/shopfronts'
import type { Forest } from './src/aerial'
import type { Network } from './src/traffic'
import grounds from './src/grounds.json'
import type { Grounds } from './src/grounds'
import streets from './src/street-files.json'
import walks from './src/footways.json'
import type { Walkway } from './src/survey'
import atlas from './src/atlas-files.json'
import { region, Regions } from './src/regions'
import type { Habitat } from './src/habitats'
import type { Crumbs } from './src/crumbs'
import forestPages from './src/forest-files.json'
import type { ForestData } from './src/forest'

const assets = 'dist/assets'
const filename = readdirSync(assets).find((f) => /^load\.worker-.*\.js$/.test(f))
assert(filename, 'Run npm run build before testing the worker')
const packs = ['sky', 'turns', 'life'] as const
const production = readFileSync(resolve(assets, filename), 'utf8')
const wire = new Map<string, string>()
for (const name of packs) {
  const files = readdirSync(assets).filter((file) =>
    new RegExp('^' + name + '-[0-9a-f]{16}[.]bin$').test(file),
  )
  assert.equal(files.length, 1, name + ' pack')
  const url = '/assets/' + files[0]
  assert(production.includes(url), name + ' pack must be referenced by the worker')
  wire.set(name, url)
}
const counts = new Map<string, number>()
const server = `
const {workerData,parentPort}=require('node:worker_threads')
const {readFile}=require('node:fs/promises')
const {gunzipSync}=require('node:zlib')
globalThis.self=globalThis
const urls=new Map()
globalThis.postMessage=(m,options)=>{
  if (urls.has(m.name)) {
    m.urls=urls.get(m.name)
    urls.delete(m.name)
    if (m.rows) {
      if (options?.transfer?.[0]!==m.rows.buffer) throw Error('Missing transfer')
      parentPort.postMessage(m,options.transfer)
      if (m.rows.byteLength!==0) throw Error('Retained transfer buffer for '+m.name)
      return
    }
  }
  parentPort.postMessage(m)
}
let transient=true
globalThis.fetch=async(url,{signal})=>{
  const name=url.split('/').at(-1).split(/[-.]/)[0]
  if(workerData.packs.includes(name)){
    if(!urls.has(name)) urls.set(name,[])
    urls.get(name).push(url)
  }
  if(url.startsWith('/assets/')){
    if(workerData.mode==='missing')return new Response(null,{status:404})
    if(workerData.mode==='invalid')return new Response('<html>missing pack</html>')
    if(workerData.mode==='short')return new Response(gunzipSync(await readFile('dist'+url)).subarray(0,40))
    if(workerData.mode==='plain')return new Response(gunzipSync(await readFile('dist'+url)))
  }
  if(url==='/map/missing.bin')return new Response(null,{status:404})
  if(url==='/map/brief.bin'){
    if(transient){transient=false;return new Response(null,{status:503})}
    return Response.json({ok:true})
  }
  if(url==='/map/corrupt.bin')return new Response('<html>Invalid payload</html>')
  if(url==='/map/plain.bin'){
    return new Response(gunzipSync(await readFile('dist/map/overview.bin')))
  }
  return new Response(await readFile('dist'+url,{signal}))
}
import(workerData.module).then(()=>{
  parentPort.on('message',data=>self.onmessage({data}))
})
`
let current: Transport
class Transport {
  onmessage: any
  onerror: any
  thread: Thread
  constructor(url: URL | string) {
    const mode = typeof url === 'string' ? url : 'gzip'
    this.thread = new Thread(server, {
      eval: true,
      workerData: { module: resolve(assets, filename!), mode, packs },
    })
    current = this
    this.thread.on('message', (data) => {
      if (mode === 'gzip' && wire.has(data.name)) {
        if (data.name === 'sky') assert(data.rows instanceof Int16Array)
        if (data.name === 'turns') assert(data.rows instanceof Int32Array)
        assert.deepEqual(data.urls, [wire.get(data.name)])
      }
      this.onmessage({ data })
    })
    this.thread.on('error', (e) => {
      console.error(e)
      this.onerror(e)
    })
  }
  postMessage(name: string) {
    counts.set(name, (counts.get(name) ?? 0) + 1)
    this.thread.postMessage(name)
  }
  terminate() {
    void this.thread.terminate()
  }
}
const splash = { loadtext: { textContent: 'Walk unavailable' }, retry: { hidden: false } }
Object.assign(globalThis, { Worker: Transport, document: { getElementById: (id: keyof typeof splash) => splash[id] } })
try {
  const one = load<Overview>('overview')
  const two = load<Overview>('overview')
  assert.equal(one, two)
  const overview = await one
  assert.equal(counts.get('overview'), 1)
  assert.deepEqual(await load('plain'), overview)
  await assert.rejects(load('missing'), /404/)
  assert.equal(counts.get('missing'), 1)
  const [brief, bad] = await Promise.allSettled([load('brief'), load('corrupt')])
  assert.deepEqual(brief, { status: 'fulfilled', value: { ok: true } })
  assert.equal(bad.status, 'rejected')
  assert.equal(counts.get('brief'), 2)
  assert.equal(counts.get('corrupt'), 3)
  assert.equal(splash.loadtext.textContent, 'Walk unavailable', 'background retry overwrote recovery choices')
  const [sky, life, relief, shops, forest, corners, junctions, flats] = await Promise.all([
    load<{ sky: Sky[] }>('sky'),
    load<Network>('life'),
    load<{ h: number[][] }>('relief'),
    load<Shop[]>('shops'),
    load<Forest>('canopy'),
    load<CornerLayer>('corners'),
    load<JunctionData>('junctions'),
    load<import('./src/housing').Flat[]>('housing'),
  ])
  const results = { sky, life, turns: await load('turns') }
  for (const name of packs) {
    const path = '/map/' + name + '.bin'
    const source = readFileSync('public' + path)
    assert(source.equals(readFileSync('dist' + path)), 'Unchanged canonical ' + name)
    const reference = JSON.parse(gunzipSync(source).toString())
    assert.deepEqual(results[name], reference, 'Exact decoded ' + name)
    for (const mode of ['plain', 'missing', 'invalid', 'short']) {
      const saved = current!
      const probe = new Transport(mode)
      try {
        const reply: any = await new Promise((resolve, reject) => {
          probe.onmessage = ({ data }: MessageEvent) => resolve(data)
          probe.onerror = reject
          probe.postMessage(name)
        })
        if (mode === 'plain') {
          assert.deepEqual(reply.urls, [wire.get(name)])
          const decoded =
            name === 'sky' ? reviveSky(reply.rows) : name === 'turns' ? reviveTurns(reply.rows) : reply.data
          assert.deepEqual(decoded, reference, 'Plain pack ' + name)
        } else {
          assert.deepEqual(reply.urls, [wire.get(name), path])
          assert.deepEqual(reply.data, reference, 'Canonical fallback ' + name + ' ' + mode)
        }
      } finally {
        probe.terminate()
        current = saved
      }
    }
    const bytes = statSync('dist' + wire.get(name)).size
    assert(bytes < source.length)
    console.log(name, source.length, 'to', bytes, 'gzip bytes, exact match and fallback verified')
  }
  const roofline = await load<import('./src/roof-data').RoofRecord[]>('roofline')
  assert(roofline.length > 15000 && roofline.every(([i]) => sky.sky[i]))
  const beaches = await load<import('./src/beaches').BeachData>('beaches')
  assert.equal(beaches.length, 66)
  assert(beaches.every(([, , p, t]) => p.length % 3 === 0 && t.length > 0 && t.length % 3 === 0))
  const port = await load<import('./src/harbour').HarbourData>('harbour')
  assert.equal(port.movers.length, 30)
  assert.equal(port.ships.length, 886)
  assert.equal(port.quays.length, 28)
  assert(port.movers.every((m) => port.routes[m[1]].length >= 2))
  const greenery = await load<import('./src/groves').Greenery>('greenery')
  assert(Object.keys(greenery).length > 1000)
  for (const [key, stride, target] of [
    ['park-canopy', 5, 32010],
    ['park-meadow', 2, 17697],
  ] as const) {
    const extra = await load<import('./src/groves').Greenery>(key)
    assert.equal(
      Object.values(extra).reduce((n, q) => n + q.length / stride, 0),
      target,
    )
  }
  assert(Object.values(greenery).every((rows) => rows.length > 0 && rows.length % 5 === 0))
  const [areaNames, elevations, heights] = await load<import('./src/rows').Streetscape>('rows')
  assert(areaNames.includes('Joo Chiat Road') && elevations.length > 7100 && heights.length > 600)
  const passages = await load<import('./src/passages').PassageRow[]>('passages')
  assert(passages.length > 5000 && passages.every(([i, h]) => sky.sky[i] && h > 0))
  const highways = await load<import('./src/expressways').ExpressData>('expressways')
  assert(highways.routes.length === 20 && highways.arteries.length > 300)
  assert(flats.length > 10000 && flats.every((r) => sky.sky[r[0]] && /^\d{6}$/.test(r[3])))
  assert(Object.values(junctions.poles).flat().length > 11000)
  assert(Object.values(junctions.corners).flat().length > 6000)
  assert(Object.values(corners).flat().length > 10000)
  assert(shops.length >= 5000 && shops.every((s) => sky.sky[s[0]] && s[5]))
  assert(forest.canopy.length + forest.street.length > 10000 && forest.coast)
  assert(life.stops.length > 5000 && relief.h.length > 220)
  const ids = new Set<number>()
  for (const id of overview.chunks) {
    const chunk = await load<Chunk>(id)
    assert(chunk.r && chunk.b)
    for (const b of chunk.b) {
      assert(sky.sky[b[4]] && !ids.has(b[4]))
      ids.add(b[4])
    }
  }
  assert.equal(ids.size, sky.sky.length)
  for (const key of streets) {
    const detail = await load<SurveyData>('streets/' + key)
    assert(detail.foot && detail.kerb && detail.lane)
  }
  assert.deepEqual(
    readdirSync('dist/map/grounds')
      .filter((name) => name.endsWith('.bin'))
      .sort(),
    grounds.map((key) => key + '.bin').sort(),
  )
  for (const key of grounds) {
    assert(streets.includes(key))
    const sites = await load<Grounds>('grounds/' + key)
    assert(Object.values(sites).some((a) => Array.isArray(a) && a.length))
  }
  assert.deepEqual(
    readdirSync('dist/map/forest')
      .filter((name) => name.endsWith('.bin'))
      .sort(),
    forestPages.map((key) => key + '.bin').sort(),
  )
  for (const key of forestPages) {
    assert(streets.includes(key))
    const trails = await load<ForestData>('forest/' + key)
    assert(Array.isArray(trails.paths))
  }
  const regions = Array.from(new Set(streets.map(region)))
  async function verifyRegions<T>(folder: string, validate: (data: T, key: string) => void) {
    const cache = new Regions<T>(folder)
    assert.deepEqual(
      readdirSync('dist/map/' + folder)
        .filter((name) => name.endsWith('.bin'))
        .sort(),
      regions.map((key) => key + '.bin').sort(),
    )
    for (const id of regions) {
      const keys = streets.filter((key) => region(key) === id)
      const batch = await Promise.all(keys.map((key) => cache.get(key)))
      assert.equal(counts.get(folder + '/' + id), 1)
      for (const [i, key] of keys.entries()) {
        const data = batch[i]
        assert(data, folder + '/' + key)
        validate(data, key)
        assert.equal(await cache.get(key), data)
      }
    }
  }
  await verifyRegions<Habitat>('habitats', (page) => {
    assert(page.c.length % 5 === 0 && Array.isArray(page.p))
  })
  await verifyRegions<Crumbs>('crumbs', (page) => {
    assert(Object.values(page).every((cell) => typeof cell === 'string' && cell.length % 5 === 0))
  })
  for (const key of walks) {
    assert(streets.includes(key))
    const patches = await load<Walkway[]>('footways/' + key)
    assert(patches.length > 0)
    for (const [kind, ...rings] of patches) {
      assert([3, 4, 5, 8].includes(kind))
      assert(rings.length > 0)
      for (const r of rings) {
        assert(r.length >= 6 && r.length % 2 === 0)
        assert(
          r.every((x) => Number.isInteger(x) && x >= -1500 && x <= 21980),
          key,
        )
      }
    }
  }
  for (const k of ['island', 'rows', 'hawker', ...atlas])
    assert(statSync('dist/map/atlas/' + k + '.webp').size > 250)
  const files = readdirSync('dist/sounds')
  const sounds = [...audioFiles, ...nearbyFiles]
  assert.deepEqual(files.filter((f) => f.endsWith('.mp3')).sort(), sounds.map((id) => id + '.mp3').sort())
  for (const id of sounds) assert(statSync('dist/sounds/' + id + '.mp3').size > 200)
  const html = readFileSync('dist/index.html', 'utf8')
  for (const match of html.matchAll(/(?:href|src)="(\/[^"]+)"/g)) assert(statSync('dist' + match[1]).size > 0)
  console.log(
    'Built worker decoded',
    overview.chunks.length,
    'chunks,',
    streets.length,
    'surveys,',
    walks.length,
    'paving tiles,',
    grounds.length,
    'estate tiles,',
    forestPages.length,
    'reserve tiles,',
    regions.length,
    'neighbourhood packs,',
    regions.length,
    'street pickup packs and',
    ids.size,
    'buildings. Plain and compressed responses, duplicate requests, 404, 503, corrupt data and asset inventory passed.',
  )
} finally {
  current?.terminate()
}
