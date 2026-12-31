import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { parseHTML } from 'linkedom'
import { tripFor, trips } from '../../../src/day-trips'
const styles = registerHooks({
  resolve(spec, ctx, next) {
    if (spec.endsWith('.css')) return { url: 'data:text/javascript,export {}', shortCircuit: true }
    return next(spec, ctx)
  },
})
const { setup, showLaunchError, el } = await import('../../../src/hud').finally(() => styles.deregister())
const splash = '<div id="root"></div>'
for (const trip of trips) {
  Object.assign(globalThis, { document: parseHTML(splash).document })
  setup(tripFor(new URLSearchParams({ trip: trip.id })))
  assert.equal(el('loadtext').textContent, 'Opening ' + trip.title + '…')
  assert.equal(el('firstTip').textContent, trip.caption)
  assert.equal(el('splash').classList.contains('under-lights'), trip.id === 'night-lap')
}
assert.equal(tripFor(new URLSearchParams('f1=1'))?.id, 'night-lap')
assert.equal(tripFor(new URLSearchParams('tricks=1'))?.id, 'trick-lines')
assert.equal(tripFor(new URLSearchParams('trip=seletar&f1=1'))?.id, 'seletar')
assert.equal(tripFor(new URLSearchParams('trip=unknown&f1=1')), undefined)

const chunkError = new TypeError('Failed to fetch dynamically imported module')
const graphicsError = new Error('WebGL unavailable')
const cases = [
  ['?trip=southern-ferry&save=street&trial=2&at=1,2&return=%2Fbad#trip', chunkError, '?save=street'],
  ['?trip=southern-ferry', Error('Island survey unavailable'), ''],
  ['?trip=orchard-underground&save=market&watch=full', chunkError, ''],
  ['?f1=1&save=street', chunkError, '?save=street'],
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
  setup(tripFor(url.searchParams))
  const retry = el('retry')
  const log = console.error
  console.error = (cause) => assert.equal(cause, error)
  try {
    await Promise.reject(error).catch(showLaunchError)
  } finally {
    console.error = log
  }

  assert.equal(el('firstTip').hidden, true, query)
  assert.equal(retry.hidden, false, query)
  assert.deepEqual([reloads, replacements, storageCalls], [[], [], []], `${query}: no automatic action`)
  const controls = [...el('splash').querySelectorAll('button')].filter((button) => !button.hidden)
  assert.equal(
    controls.length,
    returnSearch === null ? 1 : 2,
    `${query}: failed trip must offer a second action`,
  )
  if (returnSearch !== null) {
    const back = controls.find((button) => button.textContent === 'Back to my roll')
    assert.ok(back, query)
    back.click()
    assert.deepEqual(
      replacements,
      [base + returnSearch],
      `${query}: replace with only the selected roll slot`,
    )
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

console.log(`${trips.length} splash screens and ${cases.length} failed-loader cases passed (no browser, network or server)`)
