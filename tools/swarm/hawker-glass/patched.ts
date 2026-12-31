// Scratch copies of the game source with integrate.patch applied or removed,
// so the shared files in this checkout are never touched.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const repo = resolve(import.meta.dirname, '../../..')
const integrated = readFileSync(join(repo, 'src/hall.ts'), 'utf8').includes('swarm/hawker-glass')

export function copy(patched: boolean) {
  const base = mkdtempSync(join(tmpdir(), 'hawker-glass-'))
  process.on('exit', () => rmSync(base, { recursive: true, force: true }))
  for (const path of ['src', 'package.json']) cpSync(join(repo, path), join(base, path), { recursive: true })
  symlinkSync(join(repo, 'node_modules'), join(base, 'node_modules'))
  if (patched !== integrated)
    execFileSync('git', ['apply', ...(patched ? [] : ['-R']), join(import.meta.dirname, 'integrate.patch')], {
      stdio:'inherit',
      cwd: base,
      env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() },
    })
  return <M>(path: string) => import(pathToFileURL(join(base, 'src', path)).href) as Promise<M>
}
