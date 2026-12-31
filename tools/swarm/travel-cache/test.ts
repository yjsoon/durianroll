// A trip edit must not rename the boot code.
//
//   node --import tsx tools/swarm/travel-cache/test.ts
//
// Runs the production build in memory, minified, nine times: under the chunk
// plan of the base commit, where it must show the fault, and under the plan
// of integrate.patch, clean and with one statement added to a source file.
// A chunk "changes" when its hashed file name does. Nothing is written and no
// browser, network or server is used. The result is the same whether or not
// the patch is applied to the working tree.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build, type Plugin } from 'vite'
import config from '../../../vite.config'
import { apart, dispatcher } from './chunks'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const patch = fileURLToPath(new URL('integrate.patch', import.meta.url))
type Chunks = (id: string, meta: never) => string | void
const current = config.build!.rollupOptions!.output as { manualChunks: Chunks & { plain?: Chunks } }
const applied = !!current.manualChunks.plain
const before = current.manualChunks.plain ?? current.manualChunks
const after = applied ? current.manualChunks : apart(before as (id: string) => string | void)
// The patch is the plan tested here: it fits the tree, forwards or backwards.
execFileSync('git', ['apply', '--check', ...(applied ? ['-R'] : []), patch], { cwd: root })

const edits = {
  tekka: '/src/swarm/little-india/index.ts',
  main: '/src/main.ts',
  game: '/src/game.ts',
}
type Edit = keyof typeof edits
type Piece = { file: string; gzip: number; entry: boolean; imports: string[]; modules: string[] }

async function make(manualChunks: unknown, edit?: Edit) {
  let edited = !edit
  const plugin: Plugin = {
    name: 'travel-cache-edit',
    enforce: 'pre',
    transform(code, id) {
      if (!edit || !id.endsWith(edits[edit])) return
      edited = true
      return code + '\n;console.info("travel-cache")\n'
    },
  }
  const result = await build({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [plugin],
    build: { write: false, rollupOptions: { output: { manualChunks: manualChunks as never } } },
  })
  assert(edited, 'edited ' + edit)
  assert('output' in result)
  const chunks = new Map<string, Piece>()
  const assets: string[] = []
  let html = ''
  for (const item of result.output) {
    if (item.type === 'asset') {
      if (item.fileName === 'index.html') html = String(item.source)
      else assets.push(item.fileName)
      continue
    }
    assert(!chunks.has(item.name), 'one chunk per name: ' + item.name)
    chunks.set(item.name, {
      file: item.fileName,
      gzip: gzipSync(item.code).length,
      entry: item.isEntry,
      imports: item.imports,
      modules: item.moduleIds,
    })
  }
  return { chunks, assets: assets.sort(), html }
}
type Build = Awaited<ReturnType<typeof make>>

const total = (b: Build) => [...b.chunks.values()].reduce((sum, c) => sum + c.gzip, 0)
// What a returning visitor's cache no longer holds after `next` ships.
function renamed(from: Build, next: Build) {
  const files = new Set([...next.chunks.values()].map((c) => c.file))
  const names = [...from.chunks].filter(([, c]) => !files.has(c.file)).map(([name]) => name)
  return { names: names.sort(), gzip: names.reduce((sum, name) => sum + from.chunks.get(name)!.gzip, 0) }
}
// Chunks fetched before any code runs: the entry and its static imports.
function boot(b: Build) {
  const byFile = new Map([...b.chunks].map(([name, c]) => [c.file, name]))
  const seen = new Set<string>()
  const visit = (name: string) => {
    if (seen.has(name)) return
    seen.add(name)
    for (const file of b.chunks.get(name)!.imports) visit(byFile.get(file)!)
  }
  visit('index')
  return seen
}
const source = (id: string) => id.includes('/src/')

const started = performance.now()
// One at a time: nine module graphs at once exceed Node's default heap.
const old = await make(before)
const oldTekka = await make(before, 'tekka')
const oldMain = await make(before, 'main')
const oldGame = await make(before, 'game')
const fresh = await make(after)
const again = await make(after)
const tekka = await make(after, 'tekka')
const main = await make(after, 'main')
const game = await make(after, 'game')

// The fault at the base: a lazy trip renames the boot chunk and its readers.
const fault = renamed(old, oldTekka)
assert(old.chunks.get('index')!.entry && fault.names.includes('index'))
assert(fault.names.length > 3 && fault.gzip > 10 * old.chunks.get('little-india')!.gzip)

// Unchanged source gives unchanged names, so every difference below is real.
assert.deepEqual(renamed(fresh, again).names, [])
assert.deepEqual(fresh.html, again.html)

// The entry holds the dispatcher and Vite's preload shim. Nothing reads it.
const entry = fresh.chunks.get('index')!
assert(entry.entry)
assert.equal(entry.modules.filter(source).length, 1)
assert.match(entry.modules.filter(source)[0], dispatcher)
for (const [name, c] of fresh.chunks) assert(!c.imports.includes(entry.file), name + ' reads the entry')

// A trip edit renames the trip and the dispatcher. A dispatcher edit, itself.
assert.deepEqual(renamed(fresh, tekka).names, ['index', 'little-india'])
assert.deepEqual(renamed(fresh, main).names, ['index'])

// Only the old entry was divided: every other module is in the chunk of the
// same name, and the game's modules run in their former order before main.ts.
const place = (b: Build) => new Map([...b.chunks].flatMap(([name, c]) => c.modules.map((id) => [id, name] as const)))
const was = place(old)
const now = place(fresh)
assert.equal(now.size, was.size)
for (const [id, name] of was) {
  const moved = name === 'index' && source(id) && !dispatcher.test(id)
  assert.equal(now.get(id), moved ? 'game' : name, id)
}
const order = (b: Build, name: string) => b.chunks.get(name)!.modules.filter(source)
assert.deepEqual([...order(fresh, 'game'), ...order(fresh, 'index')], order(old, 'index'))

// Lazy stays lazy: the boot set gains `game` and nothing else.
assert.deepEqual([...boot(fresh)].sort(), [...boot(old), 'game'].sort())
assert.deepEqual([...fresh.chunks.keys()].sort(), [...old.chunks.keys(), 'game'].sort())
const gameFile = fresh.chunks.get('game')!.file
assert(fresh.html.includes(`<link rel="modulepreload" crossorigin href="/${gameFile}">`))
assert(fresh.html.includes(`<script type="module" crossorigin src="/${entry.file}">`))
// Stylesheets, fonts and the worker keep their names.
assert.deepEqual(fresh.assets, old.assets)

// The price: a few hundred bytes in all, and on a game edit one more small
// file, the entry, which names the game chunk.
assert(total(fresh) - total(old) < 1024, 'total grows by under 1 KB gzip')
const gameBefore = renamed(old, oldGame)
const gameAfter = renamed(fresh, game)
assert.deepEqual(gameAfter.names, [...gameBefore.names, 'game'].sort())
assert(gameAfter.gzip - gameBefore.gzip < 1024)

const kb = (bytes: number) => (bytes / 1000).toFixed(1).padStart(7) + ' kB'
const row = (label: string, a: ReturnType<typeof renamed>, b: ReturnType<typeof renamed>) =>
  console.log(
    `${label.padEnd(22)} ${String(a.names.length).padStart(2)} files ${kb(a.gzip)}   →  ${String(b.names.length).padStart(2)} files ${kb(b.gzip)}`,
  )
console.log('Renamed JavaScript, gzip'.padEnd(22) + '   base plan            patched plan')
row('Tekka trip edit', fault, renamed(fresh, tekka))
row('main.ts edit', renamed(old, oldMain), renamed(fresh, main))
row('game.ts edit', gameBefore, gameAfter)

// Rollup re-letters export aliases when a chunk joins, so adopting the plan
// renames most files once although their modules are the same.
const size = (b: Build, names: Iterable<string>) => [...names].reduce((sum, name) => sum + b.chunks.get(name)!.gzip, 0)
const adopt = renamed(fresh, old)
const kept = [...fresh.chunks.keys()].filter((name) => !adopt.names.includes(name))
const atBoot = adopt.names.filter((name) => boot(fresh).has(name))
const seconds = ((performance.now() - started) / 1000).toFixed(0)
console.log(`Adopting the plan      ${adopt.names.length} of ${fresh.chunks.size} files ${kb(adopt.gzip)}, once`)
console.log(`  of that at boot      ${atBoot.length} files ${kb(size(fresh, atBoot))}; kept: ${kept.join(', ')}`)
console.log(
  `Entry                  ${kb(size(old, ['index']))}   →  ${kb(entry.gzip)} + game ${kb(size(fresh, ['game']))}`,
)
console.log(`Boot JavaScript        ${size(old, boot(old))} B  →  ${size(fresh, boot(fresh))} B gzip`)
console.log(
  `All JavaScript         ${total(old)} B  →  ${total(fresh)} B gzip, ${old.chunks.size}  →  ${fresh.chunks.size} files`,
)
console.log(`travel-cache: ok, 9 builds in ${seconds} s, patch ${applied ? 'applied' : 'not applied'}`)
