// Real game captures with a mocked night, in headless Chromium. Apply integrate.patch first.
// node --import tsx tools/swarm/quay-lights/shoot.ts OUT_DIR shot[,shot] [--lite] [--day]
import { execFile } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { promisify } from 'node:util'
import { createServer } from 'vite'

// Ship, metres from it, bearing off its bow in degrees (starboard positive), roll diameter.
const shots: Record<string, [string, number, number, number]> = {
  container: ['hm10', 620, 55, 12],
  tanker: ['hm8', 480, -60, 12],
  bow: ['hm15', 420, 0, 12],
  aft: ['hm5', 330, 170, 12],
  ferry: ['hm27', 75, 70, 3],
  tug: ['hm19', 70, -50, 3],
  strait: ['hm11', 1100, 60, 60],
  far: ['hm12', 4600, -70, 330],
}
const flags = process.argv.slice(2).filter((s) => s.startsWith('--')),
  [dir, list] = process.argv.slice(2).filter((s) => !s.startsWith('--'))
const lite = flags.includes('--lite'),
  day = flags.includes('--day'),
  out = resolve(dir)
mkdirSync(out, { recursive: true })

// Stand-in for the shared night palette, injected into the served copy only.
const pose = `
  { const w = globalThis, s = w.quayShot, m = this.map
    if (s && m?.harbour && g.port) {
      g.night = !s.day
      if (!s.day) {
        this.fill.intensity = 0.56; this.sunlight.intensity = 0.86
        this.fog.color.set(0x515988); m.seaPlane.material.color.set(0x34406f)
        this.sky.visible = false; this.scene.background = this.haze ??= new T.Color(0x515988)
        if (this.renderer instanceof LiteRenderer) this.renderer.backdrop = 0xff885951
      }
      w.quayView = this
    }
  }
`
const server = await createServer({
  server: { port: 4397 },
  logLevel: 'error',
  plugins: [
    {
      name: 'quay-night',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/view.ts')) {
          code = code.replace('    this.gleam.update(g, cam, t)\n', pose + '    this.gleam.update(g, cam, t)\n')
          if (lite) code = code.replace('return new T.WebGLRenderer({', 'throw 0; return new T.WebGLRenderer({')
          return code
        }
        if (id.endsWith('/src/lite.ts') && !day)
          return code
            .replace(/mix \* 193/g, 'mix * 81')
            .replace(/mix \* 238/g, 'mix * 89')
            .replace(/mix \* 246/g, 'mix * 136')
            .replace(/fog \* 246/g, 'fog * 136')
            .replace(/fog \* 238/g, 'fog * 89')
            .replace(/fog \* 193/g, 'fog * 81')
            .replace(/246 \* fog/g, '136 * fog')
            .replace(/238 \* fog/g, '89 * fog')
            .replace(/193 \* fog/g, '81 * fog')
      },
    },
  ],
})
await server.listen()
const run = promisify(execFile)
const ab = async (...args: string[]) =>
  (await run('agent-browser', ['--session', 'quay-lights', ...args], { timeout: 170000 })).stdout.trim()
try {
  await ab('open', 'about:blank')
  await ab('set', 'viewport', '1280', '720', '1')
  await ab('open', `http://localhost:${server.config.server.port}/?at=1.2300,103.8300&d=12`)
  await ab('eval', `globalThis.quayShot={day:${day}}`)
  await ab('wait', '--fn', '!!globalThis.quayView')
  for (const name of list ? list.split(',') : Object.keys(shots)) {
    const [id, distance, bearing, d] = shots[name]
    const info = await ab(
      'eval',
      `(async()=>{
        const v=quayView,g=v.game,t=g.port.byId.get('${id}')
        g.step=()=>{}
        const a=${(bearing * Math.PI) / 180}, c=Math.cos(t.yaw), s=Math.sin(t.yaw)
        g.d=v.d=${d}
        g.x=t.x+${distance}*(c*Math.cos(a)+s*Math.sin(a)); g.z=t.z+${distance}*(-s*Math.cos(a)+c*Math.sin(a))
        g.yaw=Math.atan2(t.x-g.x,g.z-t.z)+0.12
        v.arrive()
        for(let i=0;i<4;i++) await new Promise(requestAnimationFrame)
        document.getElementById('root').style.display='none'
        const l=v.map.harbour.lights.mesh
        return JSON.stringify({visible:!!l?.visible,triangles:l?l.geometry.drawRange.count/3:0,calls:v.renderer.info?.render.calls,taken:g.taken.has('${id}')})
      })()`,
    )
    const file = `${out}/${lite ? 'lite-' : ''}${day ? 'day-' : ''}${name}.png`
    await ab('screenshot', file)
    console.log(file, info)
  }
  console.log(await ab('errors'))
} finally {
  await ab('close').catch(() => {})
  await server.close()
}
