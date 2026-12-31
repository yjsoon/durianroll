import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Exercise the actual patch against the checkout without modifying shared files.
const root = fileURLToPath(new URL('../../../', import.meta.url))
const scratch = join(root, '.amp/in/orb-backup')
mkdirSync(scratch, { recursive: true })
const work = mkdtempSync(join(scratch, 'pinch-help-test-'))
try {
  mkdirSync(join(work, 'src'))
  for (const file of ['index.html', 'src/style.css']) copyFileSync(join(root, file), join(work, file))
  if (!process.argv.includes('--working-tree')) {
    execFileSync('git', ['apply', fileURLToPath(new URL('integrate.patch', import.meta.url))], {
      cwd: work,
      env: { ...process.env, GIT_CEILING_DIRECTORIES: scratch },
    })
  }
  const html = readFileSync(join(work, 'index.html'), 'utf8')
  const viewport = html.match(/<meta\s+name="viewport"\s+content="([^"]+)"/)?.[1]
  assert.ok(viewport, 'viewport meta is present')
  assert.doesNotMatch(viewport, /\b(?:maximum-scale|user-scalable)\s*=/, 'viewport leaves pinch zoom available')
  for (const directive of ['width=device-width', 'initial-scale=1', 'viewport-fit=cover']) {
    assert.ok(viewport.split(',').map((part) => part.trim()).includes(directive), `retain ${directive}`)
  }

  const css = readFileSync(join(work, 'src/style.css'), 'utf8')
  const rules = (selector: string) => [...css.matchAll(/^([^{}\n]+)\{([^{}]*)\}/gm)]
    .filter(([, name]) => name.trim() === selector).map(([, , declarations]) => declarations).join('\n')
  assert.match(rules('#menu'), /touch-action:\s*manipulation\s*;/, 'ordinary menus allow pinch and pan')
  assert.match(rules('#menu'), /overflow:\s*auto\s*;/, 'long menu content can scroll')
  assert.match(rules('#menu'), /max-height:[^;]*86dvh/, 'menu stays within the dynamic viewport')
  assert.match(rules('#menu'), /max-width:[^;]*100vw/, 'menu stays inside narrow viewports')
  assert.match(rules('#entries .row > b'), /overflow-wrap:\s*anywhere\s*;/, 'long collection names can wrap')
  for (const selector of ['#view', '#hud', '#atlas', '#exhibit canvas']) {
    assert.match(rules(selector), /touch-action:\s*none\s*;/, `${selector} keeps control of touch gestures`)
  }
  console.log('Viewport, menu pan/zoom and bounds, and gameplay touch fences passed.')
} finally {
  rmSync(work, { recursive: true, force: true })
}
