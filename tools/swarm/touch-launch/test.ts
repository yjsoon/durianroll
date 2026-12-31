import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { Script } from 'node:vm'
import { parseHTML } from 'linkedom'
import postcss from 'postcss'

const patch = 'tools/swarm/touch-launch/integrate.patch'
const read = (path: string) => readFileSync(path, 'utf8')
const hud = 'src/hud.ts'
const before = read(hud)
execFileSync('git', ['apply', '--check', patch])
const after = execFileSync('patch', ['-s', '-o', '-', hud, patch], { encoding: 'utf8' })
assert.match(after, /import '\.\/swarm\/touch-launch\/style\.css'/)

const mount = (source: string) => {
  const template = source.match(/el\('root'\).innerHTML = `([^`]+)`/)![1]
  return parseHTML(`<div id="root">${template.replace(/\$\{[^}]+\}/g, '')}</div>`).document
}
const baseline = mount(before)
assert.ok(baseline.querySelector('#stick[hidden]'))
assert.match(baseline.querySelector('#tips .touch')!.textContent!, /Left to roll/)
const shared = postcss.parse(read('src/style.css'))
assert.ok(shared.nodes.some((rule) => rule.type === 'rule' && rule.selector === '.touch' && rule.nodes[0]?.toString() === 'display: none'))
assert.ok(shared.nodes.some((rule) => rule.type === 'atrule' && rule.params === '(pointer: coarse)' && rule.nodes?.some((child) => child.type === 'rule' && child.selector === '.touch' && child.nodes[0]?.toString() === 'display: inline')))

const css = postcss.parse(read('src/swarm/touch-launch/style.css'))
const [idle, , media] = css.nodes.filter((node) => node.type !== 'comment')
assert.ok(idle.type === 'rule' && idle.selector === '#touchLaunch')
assert.ok(idle.nodes.some((node) => node.toString() === 'display: none'))
assert.ok(idle.nodes.some((node) => node.toString() === 'pointer-events: none'))
assert.ok(media.type === 'atrule' && media.params === 'not (pointer: coarse)')
const show = media.nodes?.[0]
assert.ok(show?.type === 'rule' && show.nodes[0]?.toString() === 'display: inline-flex')
const update = new Script(after.match(/^ +el\('touchLaunch'\)\.hidden = .+$/m)![0])

const cases = [
  { name: 'touch/fine on launch', show: true },
  { name: 'touch/no primary pointer after the launch tips', tipsHidden: true, show: true },
  { name: 'touch/fine with stick held', active: true },
  { name: 'touch/fine after release', tipsHidden: true, show: true },
  { name: 'coarse phone', coarse: true },
  { name: 'non-touch desktop', points: 0 },
  { name: 'gamepad', pad: true },
  { name: 'replay', hudClass: 'watching' },
  { name: 'closeup', hudClass: 'closeup' },
  { name: 'paused', dialog: true },
  { name: 'outing', mode: 'outing' },
  { name: 'plane spotting', mode: 'spotting' },
  { name: 'time trial', mode: 'trial' },
  { name: 'island finale', mode: 'sea' },
  { name: 'cable car skips rolling HUD update', skipUpdate: true },
]

for (const state of cases) {
  const document = mount(after)
  const el = (id: string) => document.getElementById(id)!
  el('hud').hidden = false
  const cue = el('touchLaunch')
  assert.equal(cue.previousElementSibling, el('stick'))
  assert.equal(cue.textContent, 'Drag to roll')
  el('stick').toggleAttribute('hidden', !state.active)
  el('tips').hidden = !!state.tipsHidden
  if (state.pad) el('tips').classList.add('using-pad')
  if (state.hudClass) el('hud').classList.add(state.hudClass)
  if (state.dialog) el('menu').setAttribute('open', '')
  if (!state.skipUpdate) {
    const g = state.mode ? { [state.mode]: state.mode === 'trial' ? { time: 30 } : true } : {}
    update.runInNewContext({ el, navigator: { maxTouchPoints: state.points ?? 2 }, g })
  }
  const visible = !cue.hidden && !state.coarse && cue.matches(show.selector)
  assert.equal(visible, !!state.show, state.name)
}

console.log(`Touch launch: ${cases.length} offline cases passed; idle touch/fine steer cues 0 → 1.`)
