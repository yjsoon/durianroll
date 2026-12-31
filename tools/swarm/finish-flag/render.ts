// WebGL pictures in headless Chromium: render.ts <output folder> <name> <view> <times> <columns> <width> <height>
// Times are seconds separated by commas, or "steady".
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'

const [folder = '.amp/in/orb-backup/finish-flag', name = 'driver', view = 'driver', times = '0', columns = '1', width = '960', height = '540'] =
  process.argv.slice(2)
const out = resolve(folder)
mkdirSync(out, { recursive: true })
const result = await build({
  configFile: false,
  logLevel: 'error',
  build: {
    write: false,
    lib: { entry: resolve('tools/swarm/finish-flag/preview.ts'), formats: ['iife'], name: 'preview' },
  },
})
const [bundle] = Array.isArray(result) ? result : [result]
if (!('output' in bundle)) throw new Error('No preview bundle')
const code = bundle.output[0].code.replaceAll('</script', '<\\/script')
const page = `${out}/preview.html`
writeFileSync(page, `<!doctype html><style>body{margin:0;overflow:hidden}</style><body><script>${code}</script>`)
const browser = (...args: string[]) =>
  execFileSync('agent-browser', ['--session', 'finish-flag', ...args], { encoding: 'utf8' }).trim()
browser('open', 'about:blank')
browser('set', 'viewport', width, height, '1')
browser('open', `file://${page}#view=${view}&t=${times}&columns=${columns}`)
browser('screenshot', `${out}/${name}.png`)
console.log(name, browser('get', 'title'))
browser('close')
