// A throwaway copy of the game with integrate.patch applied, so the checks
// exercise the real hooks while the shared files on this branch stay as is.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

export function patched() {
  const root = resolve('.')
  if (readFileSync('src/mrt.ts', 'utf8').includes('swarm/heartland-signs')) return { dir: root, close() {} }
  const dir = mkdtempSync(join(tmpdir(), 'heartland-signs-'))
  const close = () => rmSync(dir, { recursive: true, force: true })
  try {
    for (const name of ['src', 'tools', 'package.json', 'tsconfig.json', 'tiles-test.ts'])
      cpSync(join(root, name), join(dir, name), { recursive: true })
    for (const name of ['node_modules', 'public']) symlinkSync(join(root, name), join(dir, name))
    execFileSync('git', ['apply', resolve('tools/swarm/heartland-signs/integrate.patch')], {
      cwd: dir,
      env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() },
    })
  } catch (error) {
    close()
    throw error
  }
  return { dir, close }
}
