import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas'
import { parseHTML } from 'linkedom'
import { play, type Entry } from '../../play-route/route'
import { ticket, collection, type Exhibit } from '../../../src/collection'
import { isSite } from '../../../src/districts'
import { readRoll, saves } from '../../../src/saves'
import { Keepsakes } from '../../../src/swarm/keepsakes/history'
import { directions, shelf as mountShelf } from '../../../src/swarm/keepsakes/shelf'
import { postcard } from '../../../src/swarm/keepsakes/card'

// One process per rate keeps three full map fixtures within a small orb.
if (!process.argv[3]) {
  execFileSync(process.execPath, ['--import', 'tsx', 'tools/swarm/keepsakes/ui.ts'], { stdio: 'inherit' })
  for (const hz of ['20', '30', '60'])
    execFileSync(process.execPath, ['--import', 'tsx', process.argv[1], process.argv[2] ?? '', hz], {
      stdio: 'inherit',
    })
  process.exit(0)
}
const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
const cat = 'Community cat',
  bus = 'service/33/BEDOK',
  tower = 'Marina Bay Sands'
const routes: [string, 'cats' | Entry, number][] = [
  [cat, 'cats', 4],
  [bus, { x: -2880, z: -104, yaw: -Math.PI / 2, d: 48 }, 1.5],
  [tower, { x: 520, z: 1100, yaw: 0, d: 1360 }, 0.8],
]
const hz = Number(process.argv[3]) as 20 | 30 | 60
{
  saves.removeItem('sgKeepsakes')
  const guide: Record<string, boolean> = {}
  const models = new Map<string, Exhibit>()
  const pins: string[] = []
  for (const [goal, start, seconds] of routes) {
    const history = new Keepsakes(guide)
    const run = await play({
      start,
      seconds,
      hz,
      controls: () => ({ forward: 1 }),
      enter({ game, map }) {
        const pickup = game.pickup
        game.pickup = (t) => {
          pickup(t)
          if (t.k === -1 && !isSite(t)) return
          const key = ticket(t)
          guide[t.name] = true
          if (key) guide[key] = true
          history.record(game, t, key)
          if ((key ?? t.name) === goal) {
            const model = collection(game, map, guide).open.find((e) => e.key === goal)
            assert(model)
            models.set(goal, model)
          }
        }
        const row = parseHTML('<div></div>').document.querySelector('div')!
        let target = ''
        directions(game, [{ key: tower } as Exhibit], [row], (d) => {
          target = d.id!
        })
        row.querySelector('button')?.click()
        assert.equal(target, goal === tower ? 'LMarina Bay Sands' : '')
      },
      capture: ({ frame }) => !!out && hz === 30 && frame === Math.round(hz * seconds),
      png: (_, image) => writeFileSync(`${out}/${pins.length}.png`, image),
    })
    assert(guide[goal] && models.has(goal), `missed ${goal} at ${hz} Hz`)
    assert.equal(run.stalls.length, 0)
    pins.push(goal)
    history.edit([...pins])
    assert.deepEqual(new Keepsakes(guide).pins, pins)
    console.log(hz, goal, history.location(goal), run.pickups.length)
  }
  const restored = new Keepsakes(guide)
  assert.equal(restored.location(cat), 'Tiong Bahru')
  assert.equal(restored.location(tower), 'Bayfront')
  assert.notEqual(restored.location(bus), 'Place unknown')
  if (hz !== 30) process.exit(0)
  for (const [name, weight] of [
    ['Fredoka', 700],
    ['Nunito', 900],
  ])
    GlobalFonts.registerFromPath(
      `node_modules/@fontsource/${name.toLowerCase()}/files/${name.toLowerCase()}-latin-${weight}-normal.woff`,
      name,
    )
  if (out)
    writeFileSync(
      out + '/guide.json',
      JSON.stringify({ sgGuide: guide, sgKeepsakes: JSON.parse(saves.getItem('sgKeepsakes')!) }),
    )
  const root = parseHTML('<section></section>').document.querySelector('section')!
  const browser = root.ownerDocument
  Object.assign(globalThis, { document: browser })
  mountShelf(root, restored, [...models.values()], () => {})(models.get(bus)!)
  const names = [...root.querySelectorAll('.keep-slots b')].map((b) => b.textContent!)
  assert.deepEqual(names, [cat, 'Bus 33 · BEDOK', tower])
  Object.assign(document, {
    createElement: () => Object.assign(createCanvas(1, 1), { style: {}, setAttribute() {} }),
  })
  const card = postcard(
    pins.map((key, i) => ({ model: models.get(key), name: names[i], place: restored.location(key) })),
  )
  const png = (card as any).toBuffer('image/png')
  if (out) writeFileSync(out + '/card.png', png)
  const context = createCanvas(1200, 800).getContext('2d')
  context.drawImage(await loadImage(png), 0, 0)
  for (const x of [232, 600, 968]) {
    const pixels = context.getImageData(x - 137, 263, 274, 248).data
    const colors = new Set(new Uint32Array(pixels.buffer))
    assert(colors.size > 100, `missing model at ${x}`)
  }
}

// The roller has no localStorage. Explicitly deny access as well, so this
// exercises the real save adapter's memory path, including a pre-v4 save.
Object.defineProperty(window, 'localStorage', {
  get() {
    throw Error('Denied')
  },
})
const old = { x: -2637, z: 0, d: 1.24, count: 15, elapsed: 3, taken: ['h0'], yaw: 2.479 }
const { Game } = await import('../../../src/game')
const game = new Game()
const guide = { [cat]: true, [bus]: true, 'Retired find': true }
saves.setItem(
  'sgKeepsakes',
  JSON.stringify({ version: 1, pins: [cat, 'Retired find', tower], places: { [cat]: 'Private text' } }),
)
const shelf = new Keepsakes(guide)
assert.deepEqual(shelf.pins, [cat])
assert.equal(shelf.location(cat), 'Place unknown')
shelf.flush()
assert.deepEqual(JSON.parse(saves.getItem('sgKeepsakes')!).pins, [cat])
for (const [i, slot] of ['sgSave', 'sgMarketSave'].entries()) {
  const original = JSON.stringify({ ...old, count: old.count + i })
  saves.setItem(slot, original)
  assert.equal(readRoll(slot, game)?.count, old.count + i)
  shelf.edit([bus, cat])
  assert.deepEqual(new Keepsakes(guide).pins, [bus, cat])
  assert.equal(saves.getItem(slot), original)
}
// A rolling lime is added after the original checklist. It must survive
// the same allowlist as legacy pins, even with storage disabled.
const lime = game.service.lime
shelf.record(game, lime)
shelf.edit([lime.name, cat, bus])
const back = new Keepsakes({ ...guide, [lime.name]: true })
assert.deepEqual(back.pins, ['Lime', cat, bus])
assert.equal(back.location(lime.name), 'Tiong Bahru Market')
console.log('Three scales, denied storage, old saves and stale pins passed')
