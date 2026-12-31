import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./preflight.mjs', import.meta.url))
const team = 'river-run',
  patch = 'tools/swarm/' + team + '/integrate.patch'
const add = (path, mode = '100644') =>
  `diff --git a/${path} b/${path}
new file mode ${mode}
--- /dev/null
+++ b/${path}
@@ -0,0 +1 @@
+item
`
test('offline delivery checks against commits in a disposable repository', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'expedition test-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  env.GIT_CONFIG_NOSYSTEM = '1'
  env.GIT_CONFIG_GLOBAL = process.platform === 'win32' ? 'NUL' : '/dev/null'
  const options = { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  const git = (...args) =>
    execFileSync(
      'git',
      [
        '-c',
        'core.hooksPath=/dev/null',
        '-c',
        'commit.gpgsign=false',
        '-c',
        'user.name=Test',
        '-c',
        'user.email=test@example.invalid',
        ...args,
      ],
      options,
    )
  function put(path, content) {
    mkdirSync(join(cwd, dirname(path)), { recursive: true })
    writeFileSync(join(cwd, path), content)
  }
  git('init', '-q', '--template=', '-b', 'swarm/' + team)
  put('src/main.ts', 'old\n')
  put('src/swarm/katong-circuit/other.ts', 'old\n')
  git('add', '.')
  git('commit', '-qm', 'base')
  const base = git('rev-parse', 'HEAD').trim()
  put('src/main.ts', 'new\n')
  const glue = git('diff', '--', 'src/main.ts') + add('src/new route.ts') + add('src/naïve.ts')
  git('restore', 'src/main.ts')
  put('public/swarm/river-run/water.bin', Buffer.from([1, 2, 0, 4]))
  put('src/swarm/river-run/start.ts', 'throw new Error("never run me")\n')
  function commit(content) {
    put(patch, content)
    git('add', '.')
    git('commit', '-qm', 'drop')
  }
  function review(error, slug = team, sha = base) {
    const r = spawnSync(process.execPath, [script, slug, sha], { ...options, timeout: 15000 })
    assert.equal(r.status, error ? 1 : 0, r.stderr || r.stdout)
    if (error) assert.match(r.stderr, error)
    return r.stdout
  }
  commit(glue)
  // A dirty index, hooks and worktree changes must be ignored and preserved.
  put('src/main.ts', 'uncommitted\n')
  git('add', 'src/main.ts')
  put(patch, 'ignored\n')
  put('.git/hooks/post-index-change', '#!/bin/sh\ntouch hook-ran\n')
  chmodSync(join(cwd, '.git/hooks/post-index-change'), 0o755)
  git('config', 'core.hooksPath', '.git/hooks')
  const index = readFileSync(join(cwd, '.git/index'))
  const report = review()
  assert.match(report, /public asset delta 4 bytes/)
  assert.match(report, /src\/main.ts/)
  assert.match(report, /src\/new route.ts/)
  assert.match(report, /src\/naïve.ts/)
  assert.deepEqual(readFileSync(join(cwd, '.git/index')), index)
  assert(!existsSync(join(cwd, 'src/new route.ts')))
  assert(!existsSync(join(cwd, 'hook-ran')))
  assert.equal(readFileSync(join(cwd, patch), 'utf8'), 'ignored\n')
  assert.equal(readFileSync(join(cwd, 'src/main.ts'), 'utf8'), 'uncommitted\n')
  git('restore', '--staged', '--worktree', 'src/main.ts', patch)
  review(/slug/, 'unknown')
  review(/base-sha/, team, '--help')
  git('switch', '-q', '--detach')
  review()
  const submitted = git('rev-parse', 'HEAD').trim()
  git('switch', '-q', '--detach', base)
  review(/ancestor/, team, submitted)
  git('switch', '-q', 'swarm/' + team)
  review(/Wrong team/, 'bus-journey')
  review(/No feature commits/, team, git('rev-parse', 'HEAD').trim())
  for (const [bad, message] of [
    [glue.replace('-old', '-wrong'), /does not apply/],
    [add('src/swarm/ubin-trails/intruder.ts'), /team files/],
    [
      'diff --git a/src/swarm/katong-circuit/other.ts b/src/run.ts\nsimilarity index 100%\ncopy from src/swarm/katong-circuit/other.ts\ncopy to src/run.ts\n',
      /team files/,
    ],
    [add('../escape'), /Unsafe path/],
    [
      add('src/hidden.ts').replaceAll(/([ab])\/src\/hidden.ts/g, '"$1/src/\\163warm/ubin-trails/hidden.ts"'),
      /team files/,
    ],
    [add('src/link', '120000'), /Symlink/],
    [add('src/link', '+120000'), /unsupported/],
    [add('src/link', '160000'), /gitlink/],
    [add('src/swarm/river-run/start.ts'), /team files/],
    [add('package-lock.json'), /lockfile/],
    [add('.env.local'), /private/],
    [add('.git/config'), /Unsafe path/],
    [add('node_modules/extra'), /Generated/],
  ]) {
    commit(bad)
    review(message)
  }
  // Make an index-only symlink without requiring symlink privileges.
  put(patch, glue)
  git('add', patch)
  const blob = git('rev-parse', 'HEAD:src/main.ts').trim()
  const link = 'src/swarm/river-run/link'
  git('update-index', '--add', '--cacheinfo', '120000,' + blob + ',' + link)
  git('commit', '-qm', 'link')
  review(/Symlink/)
  git('rm', '--cached', '-q', link)
  git('rm', '-q', patch)
  git('commit', '-qm', 'missing patch')
  review(/Missing committed/)
  put('src/direct.ts', 'edit\n')
  commit(glue)
  review(/Outside/)
})
