// Run against source on a branch or `node tools/check-links.mjs dist` after building.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseHTML } from 'linkedom'
import { loadImage } from '@napi-rs/canvas'
const built = process.argv[2] === 'dist'
const assets = built ? 'dist' : 'public'
const address = 'https://durianroll.tk.sg/'
const { document } = parseHTML(readFileSync(built ? 'dist/index.html' : 'index.html', 'utf8'))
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
