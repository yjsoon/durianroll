// Disposable copies of the source without and with integrate.patch, so the
// checks compare the real actor loop on either side of integration.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '../../..')
const patch = join(import.meta.dirname, 'integrate.patch')
export function source(patched: boolean) {
  const dir = mkdtempSync(join(tmpdir(), 'range-pets-'))
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
  for (const name of ['src', 'tools/play-route', 'tiles-test.ts', 'package.json', 'tsconfig.json'])
    cpSync(join(root, name), join(dir, name), { recursive: true })
  for (const name of ['node_modules', 'public']) symlinkSync(join(root, name), join(dir, name))
  const integrated = readFileSync(join(dir, 'src/actors.ts'), 'utf8').includes('swarm/range-pets')
  if (integrated !== patched)
    execFileSync('git', ['apply', ...(patched ? [] : ['-R']), patch], {
      cwd: dir,
      env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() },
    })
  return { dir, load: (name: string) => import(pathToFileURL(join(dir, name)).href) }
}
