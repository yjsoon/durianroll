import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseHTML } from 'linkedom'
import { progress as originalProgress } from '../../../src/guide'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const scratch = join(root, '.amp/in/orb-backup')
mkdirSync(scratch, { recursive: true })
const work = mkdtempSync(join(scratch, 'guide-bar-test-'))
try {
  cpSync(join(root, 'src'), join(work, 'src'), { recursive: true })
  execFileSync('git', ['apply', fileURLToPath(new URL('integrate.patch', import.meta.url))], {
    cwd: work, env: { ...process.env, GIT_CEILING_DIRECTORIES: scratch },
  })
  const { nextStage, progress, stages } = await import(pathToFileURL(join(work, 'src/guide.ts')).href)
  const { sizeGuide, sizeGuideMarkup } = await import(pathToFileURL(join(work, 'src/swarm/guide-bar/index.ts')).href)
  const { document } = parseHTML('<main>' + sizeGuideMarkup + '</main>')
  const get = (id: string) => document.getElementById(id)!
  const size = get('size'), bar = get('progress'), limit = get('guideLimit'), goal = get('guideNext')
  const render = sizeGuide(size, bar, limit, goal)
  assert.ok(limit.hidden && goal.hidden)
  const textNodes = [size.firstChild, size.firstElementChild!.firstChild,
    limit.firstElementChild!.firstChild, goal.firstElementChild!.firstChild]

  const update = (d: number) => render(d, progress(d), nextStage(d))
  update(0.6)
  assert.equal(size.textContent, '60 cm')
  assert.equal(limit.textContent, 'Pick up to 15 cm')
  assert.equal(goal.textContent, 'Next 1 m')
  assert.ok(!limit.hidden && !goal.hidden)
  assert.equal(Math.round(parseFloat(bar.style.width)), 31)
  update(0.638)
  assert.equal(size.textContent, '64 cm')
  assert.equal(limit.textContent, 'Pick up to 15 cm', 'never promise a pickup that rounds up to 16 cm')
  update(0.64)
  assert.equal(limit.textContent, 'Pick up to 16 cm')

  for (const [boundary, next, cap] of [[1, 2, '25 cm'], [2, 4, '50 cm'], [4, 8, '1 m'], [8, 16, '2 m']] as const) {
    update(boundary - 0.001)
    assert.equal(goal.textContent, `Next ${boundary} m`)
    assert.ok(parseFloat(bar.style.width) > 99)
    update(boundary)
    assert.equal(bar.style.width, '0%')
    assert.equal(goal.textContent, `Next ${next} m`)
    assert.equal(limit.textContent, `Pick up to ${cap}`)
  }
  for (const stage of stages) {
    for (const d of [stage - 0.001, stage, stage + 0.023]) assert.equal(progress(d), originalProgress(d))
  }
  assert.equal(nextStage(210000), undefined)

  render(8, 0.42)
  assert.ok(limit.hidden && goal.hidden, 'a ride grade uses only its own fill')
  assert.equal(bar.style.width, '42%')
  render(8, 0, 16)
  assert.ok(!limit.hidden && !goal.hidden, 'returning at the same diameter still shows the guide')
  const before = document.toString()
  for (let tick = 0; tick < 1000; tick++) render(8, 0, 16)
  assert.equal(document.toString(), before)
  ;[size.firstChild, size.firstElementChild!.firstChild,
    limit.firstElementChild!.firstChild, goal.firstElementChild!.firstChild].forEach((node, i) => {
    assert.equal(node, textNodes[i], 'updates keep the original text nodes')
  })
  console.log('Guide bar: 31% at launch, four labelled resets, conservative pickup cap, ride fallback and stable nodes.')
} finally {
  rmSync(work, { recursive: true, force: true })
}
