import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parse, type Rule } from 'postcss'

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8')
const patch = 'tools/swarm/trip-insets/integrate.patch'
const trips = ['kopi-lab', 'soundwalk', 'jewel-interior', 'southern-ferry', 'container-port']
execFileSync('git', ['apply', '--check', patch], { cwd: new URL('../../..', import.meta.url) })
const stats = execFileSync('git', ['apply', '--numstat', patch], { cwd: new URL('../../..', import.meta.url), encoding: 'utf8' })
assert.deepEqual(stats.trim().split('\n').sort(), trips.map(id => `1\t0\tsrc/swarm/${id}/index.ts`).sort())
assert.deepEqual(read(patch).match(/^\+[^+].*$/gm), trips.map(() => "+import '../trip-insets/trips.css'"))

const css = parse(read('src/swarm/trip-insets/trips.css'))
const rules: Rule[] = []
css.walkRules(rule => { rules.push(rule) })
function value(selector: string, property: string, width: number, height: number) {
  let result: string | undefined
  for (const rule of rules) {
    if (rule.selector !== selector) continue
    const at = rule.parent
    if (at?.type === 'atrule') {
      assert.equal(at.name, 'media')
      if (!at.params.split(',').some(query => [...query.matchAll(/\((min|max)-(width|height): (\d+)px\)/g)]
        .every(([, op, axis, px]) => {
          const size = axis === 'width' ? width : height
          return op === 'min' ? size >= Number(px) : size <= Number(px)
        }))) continue
    }
    rule.walkDecls(property, decl => { result = decl.value })
  }
  return result
}

const safe = (side: string) => `env(safe-area-inset-${side}, 0px)`
const sides = ['top', 'right', 'bottom', 'left']
const dock = ':is(main#ferry, main#port)'
const dialog = ':is(main#ferry, main#port, div#jewel) dialog,\n#hud:is(.listening, :has(#kopiOrder)) ~ #menu'
const sizes = [[320, 568], [390, 844], [568, 320], [844, 390], [1024, 768]] as const
for (const [w, h] of sizes) {
  const get = (selector: string, prop: string) => value(selector, prop, w, h)
  assert.equal(get(dock, 'inset')?.replace(/\s+/g, ' '), sides.map(safe).join(' '))
  assert.equal(get(dialog, 'inset')?.replace(/\s+/g, ' '), sides.map(s => `calc(${safe(s)} + 10px)`).join(' '))
  assert.equal(get(dialog, 'overflow'), 'auto')
  assert.equal(get(dialog, 'max-height'), `calc(100dvh - ${safe('top')} - ${safe('bottom')} - 20px)`)
  assert.equal(get(dialog, 'max-width'), `calc(100% - ${safe('left')} - ${safe('right')} - 20px)`)
  assert.equal(get('#hud.listening #soundwalk', 'grid-area'), w > 930 ? undefined : h <= 560 && w >= 730 ? '1 / 2' : '2 / 1 / auto / -1')
  assert.equal(get('#hud:has(#kopiOrder) #kopiOrder', 'grid-area'), w <= 930 ? '2 / -2' : undefined)
  assert.equal(get('#hud:has(#kopiOrder) #finds', 'grid-area'), h <= 560 && w >= 568 ? '2 / 1' : w <= 930 ? '3 / -2' : undefined)
  assert.equal(get('#jewel .route', 'grid-area'), w <= 790 || h <= 500 ? 'route' : undefined)
  assert.equal(get('#jewel :is(.help, output)', 'grid-area'), w <= 790 || h <= 500 ? 'status' : undefined)
  assert.equal(get('main#ferry.phone #sf-tip', 'max-width'), h <= 480 ? 'calc(100% - 258px)' : undefined)
  assert.equal(get('#port #pt-mission:has(#pt-panel:not([hidden])) :is(#pt-tip, #pt-sail)', 'position'), h <= 560 ? 'static' : undefined)
}
assert(!rules.some(rule => /#view|:root|^body\b/.test(rule.selector)), 'leave the canvas and global layout alone')
console.log(`Trip insets: five lazy CSS imports and layout declarations at ${sizes.map(s => s.join('×')).join(', ')}`)
