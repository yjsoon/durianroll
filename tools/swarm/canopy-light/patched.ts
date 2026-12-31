// Scratch copies of the game, so nothing here touches the shared files.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const repo = resolve(import.meta.dirname, '../../..')
export const integrated = readFileSync(join(repo, 'src/night/lights.ts'), 'utf8').includes('swarm/canopy-light')

/** Import from a copy of the game with integrate.patch applied, or removed. */
export function copy(patched = true) {
  const base = mkdtempSync(join(tmpdir(), 'canopy-light-'))
  process.on('exit', () => rmSync(base, { recursive: true, force: true }))
  for (const path of ['src', 'tools/play-route', 'tiles-test.ts', 'package.json'])
    cpSync(join(repo, path), join(base, path), { recursive: true })
  for (const path of ['node_modules', 'public']) symlinkSync(join(repo, path), join(base, path))
  if (patched !== integrated)
    execFileSync('git', ['apply', ...(patched ? [] : ['-R']), join(import.meta.dirname, 'integrate.patch')], {
      cwd: base,
    })
  return <M>(path: string) => import(pathToFileURL(join(base, path)).href) as Promise<M>
}
