// A disposable copy of the game with integrate.patch applied, so the checks
// run on the real map and View before the parent merges anything.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '../../..')
export function patched() {
  const integrated = readFileSync(join(root, 'src/swarm/void-windows/index.ts'), 'utf8').includes('beacon-decks')
  const dir = mkdtempSync(join(tmpdir(), 'beacon-decks-'))
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
  for (const name of ['src', 'package.json', 'tsconfig.json', 'tiles-test.ts', 'tools/play-route', 'tools/swarm/void-windows'])
    cpSync(join(root, name), join(dir, name), { recursive: true })
  for (const name of ['node_modules', 'public']) symlinkSync(join(root, name), join(dir, name))
  if (!integrated)
    execFileSync('git', ['apply', join(root, 'tools/swarm/beacon-decks/integrate.patch')], {
      cwd: dir,
      env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() },
    })
  return { dir, integrated, load: (name: string) => import(pathToFileURL(join(dir, name)).href) }
}
