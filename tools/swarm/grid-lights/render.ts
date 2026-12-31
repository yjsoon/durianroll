// WebGL night frames in headless Chromium: render.ts <output folder> [view...]
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import { views } from './stage'

const [folder = '.amp/in/orb-backup/grid-lights', ...names] = process.argv.slice(2)
const out = resolve(folder)
mkdirSync(out, { recursive: true })
const result = await build({
  configFile: false,
  logLevel: 'error',
  build: {
    write: false,
    lib: { entry: resolve('tools/swarm/grid-lights/preview.ts'), formats: ['iife'], name: 'preview' },
  },
})
const [bundle] = Array.isArray(result) ? result : [result]
if (!('output' in bundle)) throw new Error('No preview bundle')
const code = bundle.output[0].code.replaceAll('</script', '<\\/script')
const page = `${out}/preview.html`
writeFileSync(page, `<!doctype html><style>body{margin:0;overflow:hidden}</style><body><script>${code}</script>`)
const browser = (...args: string[]) =>
  execFileSync('agent-browser', ['--session', 'grid-lights', ...args], { encoding: 'utf8' }).trim()
for (const name of names.length ? names : Object.keys(views)) {
  browser('open', 'about:blank')
  browser('set', 'viewport', '844', '390', '2')
  browser('open', `file://${page}#view=${name}`)
  browser('screenshot', `${out}/${name}.png`)
  console.log(name, browser('get', 'title'))
}
browser('close')
