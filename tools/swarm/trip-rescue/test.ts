import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseHTML } from 'linkedom'
import { isTrip, leaveTrip } from '../../../src/day-trips'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
let main = read('../../../src/main.ts')
if (!process.argv.includes('--baseline')) {
  const patch = read('./integrate.patch').trimEnd().split('\n@@ ')
  assert.equal(patch.length, 2, 'expected a single main.ts hunk')
  const lines = patch[1].split('\n').slice(1)
  const before = lines.filter((line) => !line.startsWith('+')).map((line) => line.slice(1)).join('\n')
  const after = lines.filter((line) => !line.startsWith('-')).map((line) => line.slice(1)).join('\n')
  assert.equal(main.split(before).length, 2, 'patch context must match exactly once')
  main = main.replace(before, () => after)
}
const catchAt = main.indexOf('\nlaunch().catch(')
assert.notEqual(catchAt, -1)
const run = new Function('launch', 'el', 'isTrip', 'leaveTrip', 'console', `return ${main.slice(catchAt + 1)}`)
const splash = read('../../../src/hud.ts').match(/<div id="splash">[\s\S]+?\n <\/div>/)?.[0]
assert.ok(splash, 'expected the shared loading splash')

const chunkError = new TypeError('Failed to fetch dynamically imported module')
const graphicsError = new Error('WebGL unavailable')
const cases = [
  ['?trip=southern-ferry&save=street&trial=2&at=1,2&return=%2Fbad#trip', chunkError, '?save=street'],
  ['?trip=southern-ferry', Error('Island survey unavailable'), ''],
  ['?trip=orchard-underground&save=market&watch=full', chunkError, ''],
  ['?tricks=1&save=street', chunkError, '?save=street'],
  ['?trip=night-lap&save=street', chunkError, '?save=street'],
  ['?trip=southern-ferry', graphicsError, ''],
  ['?save=street', chunkError, null],
  ['?trip=unknown&tricks=1', chunkError, null],
  ['', graphicsError, null],
] as const

for (const [query, error, returnSearch] of cases) {
  const base = 'https://game.example/roll/'
  const { document } = parseHTML(splash)
  const el = (id: string) => document.getElementById(id)!
  const retry = el('retry')
  const reloads: string[] = []
  const replacements: string[] = []
  const storageCalls: string[] = []
  const url = new URL(base + query)
  Object.assign(globalThis, {
    document,
    location: {
      href: url.href,
      search: url.search,
      reload: () => reloads.push(url.href),
      replace: (href: string) => replacements.push(href),
    },
    window: {
      get localStorage() {
        storageCalls.push('localStorage')
        throw Error('The return path must leave both saved rolls untouched')
      },
      sessionStorage: { removeItem: (key: string) => storageCalls.push(key) },
    },
  })
  await run(() => Promise.reject(error), el, isTrip, leaveTrip, { error() {} })

  assert.equal(el('firstTip').hidden, true, query)
  assert.equal(retry.hidden, false, query)
  assert.deepEqual([reloads, replacements, storageCalls], [[], [], []], `${query}: no automatic action`)
  const controls = [...el('splash').querySelectorAll('button')].filter((button) => !button.hidden)
  assert.equal(controls.length, returnSearch === null ? 1 : 2, `${query}: failed trip must offer a second action`)
  if (returnSearch !== null) {
    const back = controls.find((button) => button.textContent === 'Back to my roll')
    assert.ok(back, query)
    back.click()
    assert.deepEqual(replacements, [base + returnSearch], `${query}: replace with only the selected roll slot`)
    assert.deepEqual(reloads, [], `${query}: return must not retry`)
    assert.deepEqual(storageCalls, ['sgTrial'], `${query}: only clear the transient trial`)
  }
  assert.equal(
    el('loadtext').textContent,
    error === graphicsError
      ? 'Enable WebGL 2 in your browser to start rolling.'
      : returnSearch === null
        ? 'Couldn’t load Singapore. Check your connection.'
        : 'Couldn’t open this trip.',
    query,
  )
  retry.click()
  assert.deepEqual(reloads, [url.href], `${query}: retry must still reload the original URL`)
}

console.log(`${cases.length} failed-loader cases passed (no browser, network or server)`)
