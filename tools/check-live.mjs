// Read-only release verification from a clean build of the deployed commit.
// Never needs a Cloudflare account, deployment token or browser session.
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join, extname } from 'node:path'
import { gunzipSync } from 'node:zlib'

const host = new URL('https://durianroll.tk.sg/')
const all = process.argv.includes('--all')
async function walk(dir = '') {
  const paths = []
  for (const entry of await readdir(join('dist', dir), { withFileTypes: true })) {
    const key = dir + entry.name
    if (entry.isDirectory()) paths.push(...(await walk(key + '/')))
    else if (entry.isFile() && !['_headers', '_redirects', '.assetsignore'].includes(key)) paths.push(key)
  }
  return paths
}
const files = await walk()
const trips = files.flatMap((file) => {
  const match = file.match(/^trips\/([a-z-]+)[.]webp$/)
  return match ? ['?trip=' + match[1]] : []
})
assert(trips.includes('?trip=night-lap') && trips.length >= 16, 'Missing trip cards')
const routes = [
  '',
  '?pace=free',
  '?f1=1',
  '?night=1',
  '?watch=full',
  '?road=Helix',
  '?road=Cavenagh',
  ...trips,
]
const queue = routes.slice()
for (const file of files) {
  if (file === 'index.html') continue
  if (
    all ||
    file.startsWith('assets/') ||
    [
      'map/overview.bin',
      'map/sky.bin',
      'map/life.bin',
      'map/turns.bin',
      'map/-2_0.bin',
      'map/canopy.bin',
      'map/LAP.txt',
      'trips/night-lap.webp',
      'durian.svg',
      'cover.jpg',
      'apple-touch-icon.png',
      'game.webmanifest',
      'icon-192.png',
      'icon-512.png',
      'masked-512.png',
      'guide.pdf',
      'DATA_LICENSES.md',
      'notices.txt',
    ].includes(file)
  )
    queue.push(file)
}
const loader = files.find((f) => f.startsWith('assets/load.worker-'))
assert(loader, 'Map worker missing in dist')
const workerCode = await readFile(join('dist', loader), 'utf8')
for (const name of ['sky', 'life', 'turns']) {
  const packed = files.filter((f) => new RegExp('^assets/' + name + '-[a-f0-9]{16}[.]bin$').test(f))
  assert.equal(packed.length, 1, 'Missing or duplicate pack ' + name)
  assert(workerCode.includes('/' + packed[0]), 'Stale pack URL for ' + name)
  assert(queue.includes(packed[0]) && queue.includes('map/' + name + '.bin'), 'Verify all formats of ' + name)
}
assert(files.includes('map/-2_0.bin'), 'Market tile missing in dist')
const mime = {
  '.html': /^text\/html$/,
  '.js': /^(text|application)\/javascript$/,
  '.css': /^text\/css$/,
  '.bin': /^application\/octet-stream$/,
  '.pdf': /^application\/pdf$/,
  '.webmanifest': /^application\/(manifest\+)?json$/,
  '.png': /^image\/png$/,
  '.jpg': /^image\/jpeg$/,
  '.webp': /^image\/webp$/,
  '.svg': /^image\/svg\+xml$/,
}
let next = 0,
  total = 0,
  injected = 0,
  maps = 0
const hasRules = (await readFile('dist/_headers', 'utf8').catch(() => '')).includes('immutable')
const errors = []
async function check(path) {
  const file = !path || path.startsWith('?') ? 'index.html' : path
  const url = new URL('/' + path, host)
  assert.equal(url.origin, host.origin)
  const expected = await readFile(join('dist', file))
  const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(25_000) })
  const raw = Buffer.from(await r.arrayBuffer())
  assert.equal(r.status, 200, 'HTTP ' + r.status)
  const ext = extname(file)
  const type = r.headers.get('content-type')?.split(';')[0].trim().toLowerCase() || ''
  if (mime[ext]) assert.match(type, mime[ext])
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(r.headers.get('referrer-policy'), 'strict-origin-when-cross-origin')
  const policy = r.headers.get('cache-control') || ''
  if (file === 'index.html') assert.match(policy, /\b(no-cache|max-age=0|no-store)\b/i)
  if (path.startsWith('assets/')) {
    if (hasRules) {
      assert.match(policy, /\bimmutable\b/i)
      assert.match(policy, /\bmax-age=31536000\b/i)
    }
  } else assert.doesNotMatch(policy, /\bimmutable\b/i)
  let extra = false
  if (file === 'index.html' && !raw.equals(expected)) {
    // The only acceptable host transformation is the optional, integrity-tagged
    // Cloudflare Insights beacon immediately before the closing body tag.
    const source = raw.toString()
    const index = source.lastIndexOf('<script ')
    const addition = source.slice(index).match(/^<script [^<>]+><\/script>\s*(?=<\/body>)/)?.[0]
    assert(
      addition &&
        / src="https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js\/[a-z0-9]+"/i.test(addition) &&
        / integrity="sha(256|384|512)-/.test(addition) &&
        addition.includes('data-cf-beacon=') &&
        source.replace(addition, '') === expected.toString(),
      'Unexpected HTML change',
    )
    extra = true
  } else assert(raw.equals(expected), 'Delivered bytes differ from dist')
  if (ext === '.bin') {
    gunzipSync(raw)
    maps++
  }
  if (extra) injected++
  total += raw.length
}
async function worker() {
  while (next < queue.length) {
    const path = queue[next++]
    for (let attempt = 0; ; attempt++) {
      try {
        await check(path)
        break
      } catch (e) {
        if (attempt < 1 && (e.name === 'TypeError' || e.name === 'TimeoutError' || /^HTTP 5/.test(e.message)))
          continue
        errors.push('/' + path + ' • ' + (e.cause?.code || e.message).slice(0, 140))
        break
      }
    }
  }
}
await Promise.all(Array.from({ length: 4 }, worker))
// This must be an actual 404. A fallback to index.html for a stale map
// would make a map worker try to decompress HTML after a release.
const absent = await fetch(new URL('/map/missing-release-probe.bin', host), {
  redirect: 'error',
  signal: AbortSignal.timeout(25_000),
})
await absent.body?.cancel()
assert.equal(absent.status, 404, 'Missing map file must return 404')
console.log(
  host.href,
  queue.length - errors.length,
  'of',
  queue.length,
  'passed,',
  maps,
  'map files decompressed,',
  (total / 1e6).toFixed(2),
  'MB decoded,',
  injected,
  'HTML responses with Cloudflare Insights, missing map returned 404',
)
if (errors.length) {
  console.error(errors.slice(0, 12).join('\n'))
  process.exitCode = 1
}
