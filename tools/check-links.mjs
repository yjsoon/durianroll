// Run against source on a branch or `node tools/check-links.mjs dist` after building.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { runInNewContext } from 'node:vm'
import { parseHTML } from 'linkedom'
import { loadImage } from '@napi-rs/canvas'
import { parseConfigFileTextToJson } from 'typescript'
const built = process.argv[2] === 'dist'
const assets = built ? 'dist' : 'public'
const address = 'https://durianroll.tk.sg/'

// The same command runs before the Amp release worker invokes Wrangler.
// Accept JSONC comments and trailing commas. Keep config values out of logs.
const file = 'wrangler.jsonc'
const { config, error } = parseConfigFileTextToJson(file, readFileSync(file, 'utf8'))
assert(!error && config, 'Cannot read the Cloudflare configuration')
assert(config.name === 'durianroll', 'Unexpected production Worker')
assert(config.workers_dev === false && config.preview_urls === false, 'Unexpected public preview hostname')
assert(
  !('route' in config) &&
    isDeepStrictEqual(config.routes, [{ pattern: new URL(address).hostname, custom_domain: true }]),
  'Expected a single custom domain at ' + address,
)
assert(
  !('main' in config) && isDeepStrictEqual(config.assets, { directory: './dist' }),
  'Expected a static release from dist with ordinary 404s',
)
if (built) {
  // Only fingerprinted files can safely inherit the one-year cache rule.
  const headers = readFileSync('dist/_headers', 'utf8')
  assert(headers === readFileSync('public/_headers', 'utf8'), 'Stale cache rules')
  let path
  const pinned = []
  for (const line of headers.split(/\r?\n/)) {
    if (line.startsWith('/')) path = line.trim()
    if (/^\s*cache-control:.*\bimmutable\b/i.test(line)) pinned.push(path)
  }
  assert.deepEqual(pinned, ['/assets/*'], 'Only fingerprinted files can be immutable')
  for (const entry of readdirSync('dist/assets', { withFileTypes: true })) {
    const hashed = /-(?:[\w-]{8}\.(?:js|css|woff2?)|[a-f0-9]{16}\.bin)$/
    assert(entry.isFile() && hashed.test(entry.name), 'Unversioned asset ' + entry.name)
  }
}
const html = readFileSync(built ? 'dist/index.html' : 'index.html', 'utf8')
const { document } = parseHTML(html)
function attr(tag, field) {
  const s = document.querySelector(tag)?.getAttribute(field)
  assert(s, tag + ' missing ' + field)
  return s
}
function asset(href) {
  const url = new URL(href, address)
  assert.equal(url.origin + '/', address)
  return readFileSync(join(assets, url.pathname))
}
assert.equal(attr('link[rel="canonical"]', 'href'), address)
assert.equal(attr('meta[property="og:url"]', 'content'), address)
const card = attr('meta[property="og:image"]', 'content')
assert.equal(card, address + 'cover.jpg')
const cover = await loadImage(asset(card))
assert.deepEqual([cover.width, cover.height], [1200, 630])
assert.equal(attr('meta[name="twitter:card"]', 'content'), 'summary_large_image')
const manifest = JSON.parse(asset(attr('link[rel="manifest"]', 'href')).toString())
assert.equal(manifest.name, 'Durian Roll')
assert.equal(manifest.display, 'standalone')
for (const field of ['id', 'scope', 'start_url']) assert.equal(manifest[field], '/')
const shortcuts = manifest.shortcuts.map((s) => s.url)
assert.deepEqual(shortcuts, ['/?trip=night-lap', '/?pace=free', '/?watch=full'])
const icons = [
  ...manifest.icons,
  {
    src: attr('link[rel="apple-touch-icon"]', 'href'),
    sizes: '180x180',
  },
]
for (const { src, sizes } of icons) {
  const image = await loadImage(asset(src))
  assert.equal(image.width + 'x' + image.height, sizes)
}
for (const sizes of ['192x192', '512x512']) assert(icons.some((i) => i.sizes === sizes && !i.purpose))
assert(icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'))
assert.equal(attr('#waking img', 'src'), '/durian.svg')
assert(document.querySelector('#waking noscript'))
// Static page must leave the guide and promo art off the launch critical path.
for (const el of document.querySelectorAll('img, script, link')) {
  const link = el.getAttribute('src') || el.getAttribute('href') || ''
  assert(!/cover\.jpg|guide\.pdf/.test(link))
}
// These handlers are in index.html so a failed module graph cannot disable
// recovery. Exercise the actual HTML, including Vite's script placement.
function launchScreen(search = '', storage = null) {
  const { document } = parseHTML(html)
  const events = new Map()
  const timers = new Set()
  let reloads = 0
  const guard = document.querySelector('script#entry-recovery')
  assert(guard)
  const bundle = document.querySelector('script[type="module"][src]')
  assert(bundle)
  assert.equal(document.querySelectorAll('#waking .board').length, 1)
  const button = document.getElementById('bootRetry')
  assert(button.hidden)
  runInNewContext(guard.textContent, {
    document,
    URLSearchParams,
    localStorage: {
      getItem(k) {
        if (storage instanceof Error) throw storage
        return k === 'sgNight' ? storage : null
      },
    },
    location: {
      search,
      reload() {
        reloads++
      },
    },
    addEventListener: (name, fn) => events.set(name, fn),
    removeEventListener: (name, fn) => {
      if (events.get(name) === fn) events.delete(name)
    },
    setTimeout: (fn, delay) => {
      assert.equal(delay, 15_000)
      timers.add(fn)
      return fn
    },
    clearTimeout: (fn) => timers.delete(fn),
  })
  assert.equal(
    document.querySelector('meta[name="theme-color"]').content,
    document.documentElement.classList.contains('night-intro') ? '#12214a' : '#75d6f4',
  )
  return {
    button,
    bundle,
    document,
    events,
    timers,
    dark: document.documentElement.classList.contains('night-intro'),
    reloads: () => reloads,
    status: () => document.getElementById('bootStatus').textContent,
  }
}
assert(!launchScreen().dark)
for (const q of ['?trip=night-lap', '?f1=1', '?night=1', '?trip=night-lap&night=0'])
  assert(launchScreen(q).dark, q)
assert(launchScreen('', 'on').dark)
assert(!launchScreen('?night=0', 'on').dark)
assert(!launchScreen('?trip=skyville&f1=1', 'on').dark)
assert(!launchScreen('', new Error('no storage')).dark)
{
  const page = launchScreen('?trip=night-lap')
  page.events.get('error')({ target: page.document.querySelector('img') })
  assert(page.button.hidden)
  assert.equal(page.timers.size, 1)
  for (const fn of page.timers) fn()
  assert(!page.button.hidden)
  assert.match(page.status(), /Still opening/)
  assert.equal(page.reloads(), 0)
  page.events.get('error')({ target: page.bundle })
  assert.match(page.status(), /connection/)
  page.events.get('DOMContentLoaded')()
  assert(!page.events.has('error'))
  assert.equal(page.timers.size, 0)
  assert.equal(page.reloads(), 0)
  page.button.click()
  assert.equal(page.reloads(), 1)
}
{
  const page = launchScreen()
  page.events.get('DOMContentLoaded')()
  assert(!page.button.hidden)
  assert.match(page.status(), /connection/)
}
{
  const page = launchScreen()
  page.document.getElementById('waking').remove()
  page.events.get('DOMContentLoaded')()
  assert(page.button.hidden)
  assert(!page.events.has('error'))
  assert.equal(page.timers.size, 0)
  assert.equal(page.reloads(), 0)
}
const pdf = asset('/guide.pdf')
assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')
assert(pdf.length < 25 * 1024 * 1024)
const gameLinks = Array.from(
  pdf.toString('latin1').matchAll(/\/URI\s*\(https:\/\/durianroll\.tk\.sg\/([^)]*)\)/g),
  (m) => m[1],
)
assert(gameLinks.includes('?trip=night-lap') && gameLinks.includes('?watch=full'))
assert(gameLinks.length >= 890)
console.log(
  built ? 'Build' : 'Source',
  icons.length,
  'icons,',
  shortcuts.length,
  'shortcuts, cover and',
  gameLinks.length,
  'guide links passed.',
)
