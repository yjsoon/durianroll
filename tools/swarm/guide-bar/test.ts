import assert from 'node:assert/strict'
import { parseHTML } from 'linkedom'
import { canTake, requirement } from '../../../src/game'
import { nextStage, progress, stages } from '../../../src/guide'
import { sizeGuide, sizeGuideMarkup } from '../../../src/swarm/guide-bar'

// A separate reference protects both the original stage list and the
// fraction shown on either side of every reset.
const milestones = [
  0.42, 1, 2, 4, 8, 16, 35, 48, 100, 250, 500, 1000, 1600, 4000, 10000, 20000, 38560, 51176, 203024, 210000,
]
assert.deepEqual(stages, milestones)
function test() {
  const { document } = parseHTML('<main class="plate">' + sizeGuideMarkup + '</main>')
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
  assert.equal(Math.round(Number(document.querySelector<HTMLElement>('.plate')!.style.getPropertyValue('--p'))), 31, 'the plate rim fills with the bar')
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
  for (const stage of milestones) {
    for (const d of [stage - 0.001, stage, stage + 0.023]) {
      const i = milestones.findIndex(s => s > d)
      const expected = i < 1 ? 1 : (d - milestones[i - 1]) / (milestones[i] - milestones[i - 1])
      assert.equal(progress(d), expected)
      assert.equal(nextStage(d), milestones[i])
      update(d)
      assert.equal(bar.style.width, 100 * expected + '%')
      if (i < 0) {
        assert.ok(goal.hidden && limit.hidden)
      } else {
        assert.equal(goal.textContent, 'Next ' + requirement(milestones[i]))
        const [, n, unit] = /^Pick up to ([\d.]+) (cm|m|km)$/.exec(limit.textContent!)!
        const size = Number(n) * (unit === 'cm' ? 0.01 : unit === 'km' ? 1000 : 1)
        assert(canTake(d, size), `${limit.textContent} at ${d} m`)
        assert(!canTake(d, size + (d < 40 ? 0.01 : 1)), 'largest safe displayed unit')
      }
    }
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
}
test()
