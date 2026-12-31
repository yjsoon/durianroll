/** Emit the generated object centres for the offline surface check in
 * build_curbs.py. Do this with an unmasked copy of the same traffic data. */
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { gunzipSync } from 'node:zlib'
import { Traffic, type Network } from './src/traffic'
import { isCat } from './src/neighbours'
const life: Network = JSON.parse(gunzipSync(readFileSync('public/map/life.bin')).toString())
if (!process.argv.includes('--check')) delete life.excluded
const traffic = new Traffic(life)
for (const [id] of life.roads.entries()) {
  const { objects } = traffic.street(id)
  const chunk = []
  for (const it of objects) {
    if (!it.id.startsWith('edge')) continue
    const [, f, n] = it.id.split('/')
    if (it.motion) {
      const [x, z, u, v] = it.motion.path.line
      chunk.push([id, Number(f), isCat(it.k) ? 10 : 11, x, z, it.s, u, v])
    } else chunk.push([id, Number(f), Number(n), it.x, it.z, it.s, it.x, it.z])
  }
  if (chunk.length && !process.stdout.write(JSON.stringify(chunk) + '\n'))
    await once(process.stdout, 'drain')
  traffic.cached.delete(id)
}
