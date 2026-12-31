// Compare the integrated actor loop with the same loop drawing one static
// far model per kind. Leave the new close-up dog gait active on both sides.
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '../../..')
export function source(animated: boolean, mode: 'test' | 'film') {
  const film = mode === 'film'
  let dir = root
  if (!animated || film) {
    const scratch = mkdtempSync(join(tmpdir(), 'range-pets-'))
    process.on('exit', () => rmSync(scratch, { recursive: true, force: true }))
    dir = scratch
    for (const name of ['src', 'package.json', 'tsconfig.json'])
      cpSync(join(root, name), join(dir, name), { recursive: true })
    symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'))
    if (film) {
      for (const name of ['tools/play-route', 'tiles-test.ts'])
        cpSync(join(root, name), join(dir, name), { recursive: true })
      symlinkSync(join(root, 'public'), join(dir, 'public'))
    }
  }
  if (!animated) {
    const path = join(dir, 'src/actors.ts')
    let code = readFileSync(path, 'utf8')
    // Restore just the former mesh lookup and batching key. Reversing
    // integrate.patch would rely on the old order of unrelated imports.
    for (const [current, former] of [
      ["import { rangeAnimal, rangePose } from './swarm/range-pets'", "import { distantAnimal } from './crowd'"],
      ['pet && simple ? rangePose(it) : 0', '0'],
      ['rangeAnimal(it.k, trim)', 'distantAnimal(it.k)'],
    ]) {
      assert.equal(code.split(current).length, 2, 'Update the far-pet comparison for ' + current)
      code = code.replace(current, former)
    }
    writeFileSync(path, code)
  }
  // Film at high resolution only in a private source copy.
  if (film) {
    assert.notEqual(dir, root)
    const path = join(dir, 'src/lite.ts')
    const code = readFileSync(path, 'utf8')
    assert.equal(code.split('440000').length, 2, 'The Lite raster cap has moved')
    writeFileSync(path, code.replace('440000', '2100000'))
  }
  return (name: string) => import(pathToFileURL(join(dir, name)).href)
}
