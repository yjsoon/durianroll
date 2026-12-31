// The game source with and without integrate.patch. Whichever one the
// checkout is not gets a disposable patched copy, so the comparison still
// runs after the parent integrates.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createCanvas } from '@napi-rs/canvas'

// Bus liveries and the portable renderer ask the page for a canvas.
Object.assign(globalThis, { document: { createElement: () => Object.assign(createCanvas(8, 8), { style: {} }) } })
export const root = resolve(import.meta.dirname, '../../..')
export const patch = join(root, 'tools/swarm/pavement/integrate.patch')
const integrated = readFileSync(join(root, 'src/actors.ts'), 'utf8').includes('swarm/pavement')
export type Source = {
  actors: typeof import('../../../src/actors')
  game: typeof import('../../../src/game')
  traffic: typeof import('../../../src/traffic')
  lanes: typeof import('../../../src/lanes')
}
export async function source(patched: boolean): Promise<Source> {
  let dir = root
  if (patched !== integrated) {
    dir = mkdtempSync(join(tmpdir(), 'pavement-'))
    process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
    for (const name of ['src', 'package.json', 'tsconfig.json']) cpSync(join(root, name), join(dir, name), { recursive: true })
    symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'))
    execFileSync('git', ['apply', ...(patched ? [] : ['-R']), patch], {
      cwd: dir, stdio:'inherit',
      env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() },
    })
  }
  const load = (name: string) => import(pathToFileURL(join(dir, 'src', name + '.ts')).href)
  return { actors: await load('actors'), game: await load('game'), traffic: await load('traffic'), lanes: await load('lanes') }
}
