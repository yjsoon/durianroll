// A disposable copy of the game with integrate.patch applied, so the checks
// run the real deck builder and view before the parent merges anything.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'

export const root = resolve(import.meta.dirname, '../../..')
export const read = (name: string) =>
  JSON.parse(gunzipSync(readFileSync(join(root, `public/map/${name}.bin`))).toString())

export function patchedSource() {
  const dir = mkdtempSync(join(tmpdir(), 'jalan-lamps-'))
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
  for (const name of ['src', 'package.json', 'tsconfig.json']) cpSync(join(root, name), join(dir, name), { recursive: true })
  symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'))
  if (!readFileSync(join(dir, 'src/view.ts'), 'utf8').includes('swarm/jalan-lamps'))
    execFileSync('git', ['apply', join(import.meta.dirname, 'integrate.patch')], {
      cwd: dir,
      env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() },
    })
  return { dir, load: (name: string) => import(pathToFileURL(join(dir, 'src', name)).href) }
}

/** Road signs paint text on a canvas. Nothing here looks at them. */
export function stubCanvas() {
  const ink: unknown = new Proxy(
    {},
    {
      get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => ({ addColorStop() {} })),
      set: () => true,
    },
  )
  Object.assign(globalThis, { document: { createElement: () => ({ style: {}, getContext: () => ink }) } })
}
