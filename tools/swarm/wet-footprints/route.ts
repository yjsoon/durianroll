import { mkdirSync, writeFileSync } from 'node:fs'
import type { Mesh } from 'three'
import { play } from '../../play-route/route'
import { makeProp } from '../../../src/items'

// Same script with or without integrate.patch. Only ordinary steering after entry.
const bike = process.argv.includes('--bike')
const out = process.argv.slice(2).find((arg) => arg !== '--bike')
if (out) mkdirSync(out, { recursive: true })
const frames = new Set([80, 220, 300, 318, 330, 341, 352, 370, 420])
let wet = false
let exit = Infinity
const edges: { frame: number; wet: boolean }[] = []
const prints: { frame: number; triangles: number; lugs: boolean }[] = []
const run = await play({
  start: bike ? { x: -5100, z: 3175, yaw: Math.PI, d: 7.3, pitch: 0.24 } : 'siloso',
  enter({ game }) {
    if (bike) game.stock.push(makeProp('shore-proof/bike', 13, -5100, 3188))
  },
  hz: 30,
  seconds: 14,
  size: [720, 480],
  controls: ({ time }) => ({ forward: time < 12 ? 1 : 0 }),
  capture: ({ frame, game }) => {
    if (wet !== game.waterContact) {
      edges.push({ frame, wet: (wet = game.waterContact) })
      if (!wet) exit = frame
    }
    return !!out && (bike ? frame >= exit && frame <= exit + 68 && frame % 4 === 0 : frames.has(frame))
  },
  png: ({ frame }, image) => writeFileSync(`${out}/${frame}.png`, image),
  done({ frame, view }) {
    const layer = view.scene.getObjectByName('Shore prints') as Mesh | undefined
    const geo = layer?.geometry
    const n = geo?.drawRange.count ?? 0
    if (!geo || !n) return false
    const p = geo.attributes.position
    let lugs = false
    for (let i = 0; i < n / 48 * 20; i += 20) {
      lugs ||= Math.hypot(p.getX(i + 1) - p.getX(i), p.getZ(i + 1) - p.getZ(i)) < view.d * 0.045
    }
    prints.push({ frame, triangles: n / 3, lugs })
    return false
  },
})
console.log(JSON.stringify({ edges, prints, ...run }, null, 2))
