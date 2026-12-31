// Inspect the committed expedition only. Never check out, source or run its files.
import { writeSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, posix } from 'node:path'
import { promisify } from 'node:util'

const teams = [
  'orchard-underground',
  'jewel-interior',
  'river-run',
  'katong-circuit',
  'bus-journey',
  'ubin-trails',
  'sun-shower',
  'rolling-skyline',
  'street-life',
  'skyville',
  'little-india',
  'supertrees',
  'container-port',
  'junction-rally',
  'seletar',
  'kopi-lab',
  'trick-lines',
  'soundwalk',
  'frame-pacing',
  'wok-hei',
  'chope-chain',
  'cargo-tumble',
  'hitchhikers',
  'bus-bends',
  'taxi-ranks',
  'block-stories',
  'sign-trail',
  'lunch-rush',
  'mrt-snake',
  'tower-crowns',
  'wild-encounters',
  'wet-wheels',
  'peel-island',
  'apron-life',
  'keepsakes',
  'mandai-wings',
  'southern-ferry',
  'kallang-wave',
  'phone-mile',
]
const usage = 'node tools/expeditions/preflight.mjs <slug> <base-sha>\n' + teams.join(' • ')
const report = (...fields) => writeSync(1, fields.join(' ') + '\n')
const exec = promisify(execFile)
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))),
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null',
  GIT_NO_REPLACE_OBJECTS: '1',
  GIT_NO_LAZY_FETCH: '1',
  GIT_ALLOW_PROTOCOL: '',
  GIT_OPTIONAL_LOCKS: '0',
  LC_ALL: 'C',
}
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
async function git(args, cwd, input, vars) {
  const job = exec('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', ...args], {
    cwd,
    env: { ...env, ...vars },
    encoding: 'buffer',
    maxBuffer: 32 * 1024 * 1024,
  })
  // A rejected or malformed patch can close its pipe early. Git's exit status
  // carries the useful diagnostic.
  job.child.stdin.on('error', () => {})
  job.child.stdin.end(input)
  return (await job).stdout
}

function check(ok, message) {
  if (!ok) throw new Error(message)
}
function safe(path) {
  const parts = path.normalize('NFC').toLowerCase().split('/')
  check(
    !/[\\:\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(path) &&
      !parts.some(
        (p) =>
          !p ||
          /[ .]$/.test(p) ||
          ['.git', '.gitmodules', '.gitattributes', '.gitconfig', 'git~1', '.git~1'].includes(p),
      ),
    'Unsafe path ' + JSON.stringify(path),
  )
  check(
    !parts.some(
      (p) =>
        ['node_modules', 'dist', '.npmrc', '.ssh', '.env'].includes(p) ||
        (p.startsWith('.env.') && p !== '.env.example'),
    ),
    'Generated or private path ' + path,
  )
  check(
    !['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml'].includes(parts.at(-1)),
    'Dependency lockfile ' + path,
  )
  check(!parts.join('/').startsWith('.github/workflows/'), 'Workflow change ' + path)
}
function records(buffer) {
  const rows = utf8.decode(buffer).split('\0')
  check(rows.pop() === '', 'Incomplete Git records')
  return rows
}

// Compare complete trees, including deletions and both ends of renames.
// ls-tree reads blob sizes from Git, never from the checked-out filesystem.
async function tree(revision) {
  const entries = records(await git(['ls-tree', '--full-tree', '-r', '-l', '-z', revision]))
  return new Map(
    entries.map((row) => {
      const tab = row.indexOf('\t')
      const [mode, , id, bytes] = row.slice(0, tab).split(/ +/)
      return [row.slice(tab + 1), { mode, id, bytes: Number(bytes) }]
    }),
  )
}
const regular = (file) => !file || file.mode === '100644' || file.mode === '100755'

async function review(slug, sha) {
  check(teams.includes(slug) && /^[0-9a-f]{4,64}$/i.test(sha ?? ''), usage)
  const branch = utf8.decode(await git(['rev-parse', '--abbrev-ref', 'HEAD'])).trim()
  check(!branch.startsWith('swarm/') || branch === 'swarm/' + slug, 'Wrong team branch ' + branch)
  const base = utf8.decode(await git(['rev-parse', '--verify', sha + '^{commit}'])).trim()
  const head = utf8.decode(await git(['rev-parse', '--verify', 'HEAD^{commit}'])).trim()
  check(base.startsWith(sha.toLowerCase()), 'Supply the base commit SHA')
  check(base !== head, 'No feature commits after the supplied base')
  try {
    await git(['merge-base', '--is-ancestor', base, head])
  } catch {
    throw new Error('Base must be an ancestor of HEAD')
  }
  const roots = ['src', 'public', 'tools'].map((dir) => dir + '/swarm/' + slug + '/')
  const patchPath = roots[2] + 'integrate.patch'
  const before = await tree(base),
    after = await tree(head)
  let changed = 0,
    bytes = 0,
    delta = 0,
    patch
  for (const path of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(path),
      file = after.get(path)
    if (old?.id === file?.id && old?.mode === file?.mode) continue
    safe(path)
    check(
      roots.some((root) => path.startsWith(root)),
      'Outside ' + slug + ' folders: ' + path,
    )
    check(regular(old) && regular(file), 'Symlink or gitlink: ' + path)
    check(
      [old, file].every((f) => !f || Number.isFinite(f.bytes)),
      'Missing committed object: ' + path,
    )
    changed++
    bytes += file?.bytes ?? 0
    if (path.startsWith(roots[1])) delta += (file?.bytes ?? 0) - (old?.bytes ?? 0)
    if (path === patchPath) patch = file
  }
  check(patch, 'Missing committed ' + patchPath)
  const contents = await git(['cat-file', 'blob', patch.id])
  check(!contents.includes(0), 'NUL in integration patch')

  // Git strips one leading component. Reject absolute or traversing
  // headers even when that default would discard the offending prefix.
  const text = contents.toString('latin1')
  check(
    !/^(?:---|\+\+\+) "?(?!\/dev\/null(?:\s|$))(?:\/|\.\.?\/|[A-Za-z]:[\\/])/m.test(text),
    'Unsafe path in patch header',
  )
  check(
    !/^(?:---|\+\+\+) "?(?:[ab]\/)?(?:src|public|tools)\/swarm\//im.test(text),
    'Patch touches team files',
  )
  for (const [, mode] of text.matchAll(
    /^(?:(?:old|new|new file|deleted file) mode|index [a-f\d.]+) (.*)$/gim,
  )) {
    check(mode === '100644' || mode === '100755', 'Symlink, gitlink or unsupported patch mode')
  }
  // Use an empty bare repo so attributes, filters, uncommitted changes, hooks,
  // and the real index cannot affect the check. Local objects are read-only.
  const objectsDir = utf8
    .decode(await git(['rev-parse', '--path-format=absolute', '--git-path', 'objects']))
    .trimEnd()
  const scratch = await mkdtemp(join(tmpdir(), 'durian-preflight-'))
  const run = (args, input) =>
    git(args, scratch, input, { GIT_ALTERNATE_OBJECT_DIRECTORIES: JSON.stringify(objectsDir) })
  const paths = new Set()
  try {
    await run([
      'init',
      '-q',
      '--bare',
      '--template=',
      '--object-format=' + (head.length === 64 ? 'sha256' : 'sha1'),
    ])
    await run(['read-tree', head])
    // -z handles Git quoting. Reverse the report too: forward numstat
    // alone omits the source of a copy or rename.
    for (const flags of [[], ['-R']]) {
      const stats = await run(['apply', '--numstat', '-z', ...flags, '-'], contents)
      for (const row of records(stats)) {
        const path = row.replace(/^[^\t]+\t[^\t]+\t/, '')
        safe(path)
        check(!/^(?:(?:src|public|tools)\/)?swarm(?:\/|$)/i.test(path), 'Patch touches team files: ' + path)
        for (let current = path; current !== '.'; current = posix.dirname(current)) {
          check(regular(after.get(current)), 'Symlink or gitlink in shared path ' + path)
        }
        paths.add(path)
      }
    }
    check(paths.size > 0, 'Integration patch has no shared files')
    await run(['apply', '--cached', '--check', '-'], contents)
  } finally {
    await rm(scratch, { recursive: true, force: true })
  }
  report('OK', slug, 'on', branch)
  report('base', base)
  report('head', head)
  if (branch !== 'HEAD' && branch !== 'swarm/' + slug) report('Delivery branch must be swarm/' + slug)
  report(
    changed,
    'changed paths,',
    bytes,
    'bytes in changed files at HEAD, public asset delta',
    delta,
    'bytes',
  )
  report('Shared patch', contents.length, 'bytes, git apply --cached --check passed')
  for (const path of [...paths].sort()) report(' ', path)
  if ([...paths].some((p) => posix.basename(p.toLowerCase()) === 'package.json'))
    report('Review package.json for dependency or script changes.')
}

const args = process.argv.slice(2)
try {
  if (args.length === 1 && args[0] === '--help') report(usage)
  else {
    check(args.length === 2, usage)
    await review(...args)
  }
} catch (error) {
  const message = error.stderr?.toString().trim() || error.message
  writeSync(2, 'Preflight failed: ' + message.replace(/[\x00-\x09\x0b-\x1f\x7f]/g, '?').slice(0, 1500) + '\n')
  process.exitCode = 1
}
