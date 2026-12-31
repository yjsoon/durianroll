// Compare fresh result directories or reopen the compact checked-in traces.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gzipSync, gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'

const runs = [1, 2, 3]
const routes = ['full', 'orchard', 'road']
const devices = ['desktop', 'phone']
const read = file => JSON.parse(file.endsWith('.gz') ? gunzipSync(readFileSync(file)) : readFileSync(file))
function load(dir) {
  const data = { loops: read(`${dir}/loops.json`) }
  for (const route of routes) data[route] = runs.map(i => read(`${dir}/${route}${i}/trace.json.gz`))
  const browser = prefix => runs.map(i => {
    const path = `${dir}/${prefix}${i}`
    return { cold: read(`${path}/cold.json`), warm: read(`${path}/warm.json`) }
  })
  for (const device of devices) data[device] = browser(`lite${device}`)
  if (existsSync(`${dir}/gl1`)) data.gl = browser('gl')
  return data
}
const [base, head, save] = process.argv.slice(2)
const pair = head ? [load(base), load(head)] : read(base || fileURLToPath(new URL('traces.json.gz', import.meta.url)))
const quantiles = (values, qs = [.5, .95, .99, 1]) => {
  const sorted = [...values].sort((a, b) => a - b)
  return qs.map(q => +sorted[Math.ceil(sorted.length * q) - 1].toFixed(3))
}
const median = values => quantiles(values, [.5])[0]
for (const route of routes) {
  const ref = pair[0][route][0]
  for (const run of pair.flatMap(data => data[route])) {
    assert.deepEqual(run.state, ref.state, `${route} simulation, camera or sea buffers drifted`)
    assert.deepEqual(run.shots.map(s => s.slice(2)), ref.shots.map(s => s.slice(2)), `${route} Lite drift`)
    assert.deepEqual(run.reads.map(r => r[1]).sort(), ref.reads.map(r => r[1]).sort(), `${route} requests`)
  }
}
for (const [index, data] of pair.entries()) {
  console.log(index ? 'Patched' : 'Base', 'p50 p95 p99 max (ms)')
  for (const { budget } of data.full) {
    for (const [key, limit] of Object.entries({ cells: 2, civic: 1, roofs: 512 })) {
      assert(index ? budget[key] <= limit : budget[key] > limit, `unexpected ${key} at first exposure`)
    }
  }
  const exposure = (frame, field) => median(data.full.map(run => {
    const row = run.samples[run.budget[frame] - 1]
    return field ? row[8][field] ?? 0 : row[2]
  }))
  console.log('ramp / survey / civic / sea / aerial', exposure('rampFrame'), exposure('rampFrame', 'survey'),
    exposure('rampFrame', 'civic'), exposure('seaFrame'), exposure('seaFrame', 'aerial'), data.full[0].budget)
  console.log('peak aerial work during first two sea seconds', median(data.full.map(({samples, budget, hz}) => {
    const start = budget.seaFrame - 1
    return Math.max(...samples.slice(start, start + 2 * hz).map(row => row[8].aerial ?? 0))
  })))
  for (const route of routes) {
    const all = data[route].flatMap(r => r.samples)
    const samples = all.filter(row => row[0] > 20)
    console.log(route, 'load', median(data[route].map(r => r.loadMs)), 'first 20', quantiles(all.filter(r => r[0] <= 20).map(r => r[2])))
    for (const zone of new Set(samples.map(row => row[1]))) {
      const rows = samples.filter(row => row[1] === zone)
      console.log(zone, rows.length, 'total', quantiles(rows.map(r => r[2])), 'physics', quantiles(rows.map(r => r[3])))
    }
    console.log('play', samples.length, quantiles(samples.map(r => r[2])), '>50ms', samples.filter(r => r[2] > 50).length,
      'Lite', quantiles(data[route].flatMap(r => r.shots.map(s => s[1]))))
    console.table(samples.sort((a,b) => b[2]-a[2]).slice(0,5).map(([f,z,ms,,,,,,cost]) =>
      ({ f, z, ms, causes: Object.entries(cost).slice(0, 3).join(' ') })))
  }
  for (const device of devices) {
    const test = data[device]
    for (const { warm } of test) {
      assert.equal(warm.renderer, 'Lite')
      assert.equal(warm.frames.length, 150)
      assert.equal(warm.coarse, device === 'phone')
      assert.equal(warm.hud, pair[0][device][0].warm.hud)
      assert.deepEqual(warm.frames.map(r => r[5]), pair[0][device][0].warm.frames.map(r => r[5]))
    }
    const frames = test.flatMap(t => t.warm.frames.slice(10))
    const workers = test.flatMap(t => t.warm.workers)
    console.log(device, 'cold/warm', ...['cold','warm'].map(k => median(test.map(t => t[k].ready))),
      'ramp', median(test.map(t => t.warm.frames[104][1])), 'interval', quantiles(frames.map(f => f[0])),
      'callback', quantiles(frames.map(f => f[1])), 'intervals >33.33', frames.filter(f => f[0] > 1000/30).length,
      'worker round trip', quantiles(workers.map(w => w[1])), 'peak pending', Math.max(...workers.map(w => w[2])))
  }
  if (data.gl) {
    const frames = data.gl.flatMap(t => t.warm.frames)
    assert(frames.length === 15 && frames.every(f => f[2] > 0 && f[3] > 0))
    console.log(data.gl[0].warm.renderer, 'opening only: calls', quantiles(frames.map(f => f[2])),
      'triangles', quantiles(frames.map(f => f[3])))
  }
}
if (save) writeFileSync(save, gzipSync(JSON.stringify(pair), { level: 9 }))
