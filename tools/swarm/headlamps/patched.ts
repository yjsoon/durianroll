// A disposable copy of the game source with integrate.patch applied, so the
// checks exercise the real actor loop before the parent merges anything.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '../../..')
export function patchedSource() {
  const dir = mkdtempSync(join(tmpdir(), 'headlamps-'))
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
  for (const name of ['src', 'package.json', 'tsconfig.json']) cpSync(join(root, name), join(dir, name), { recursive: true })
  symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'))
  // After integration the source already has it.
  if (!readFileSync(join(dir, 'src/actors.ts'), 'utf8').includes('swarm/headlamps'))
    execFileSync('git', ['apply', join(root, 'tools/swarm/headlamps/integrate.patch')], {
      cwd: dir,
      env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() },
    })
  return { dir, load: (name: string) => import(pathToFileURL(join(dir, 'src', name)).href) }
}
