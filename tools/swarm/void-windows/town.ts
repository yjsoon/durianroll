// The real map in Node: disk tiles and a canvas that only keeps rectangles,
// which is all the window atlases are painted with. Nothing to install.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { Game } from '../../../src/game'

export class Sheet {
  width = 8
  height = 8
  style = {}
  private pixels?: Uint32Array
  private context?: object
  getContext() {
    if (this.context) return this.context
    let at = [0, 0]
    const saved: number[][] = []
    const known: Record<string, unknown> = {
      fillStyle: '#000',
      save: () => saved.push([...at]),
      restore: () => (at = saved.pop() ?? [0, 0]),
      translate: (x: number, y: number) => (at = [at[0] + x, at[1] + y]),
      measureText: () => ({ width: 10 }),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      fillRect: (x: number, y: number, w: number, h: number) => {
        const colour = parseInt(String(known.fillStyle).slice(1), 16)
        this.pixels ??= new Uint32Array(this.width * this.height)
        const [u, v] = at
        for (let j = Math.max(0, Math.round(y + v)); j < Math.min(this.height, y + v + h - 0.5); j++)
          for (let i = Math.max(0, Math.round(x + u)); i < Math.min(this.width, x + u + w - 0.5); i++)
            this.pixels[j * this.width + i] = colour
      },
    }
    return (this.context = new Proxy(known, {
      get: (o, k: string) => (k in o ? o[k] : () => undefined),
    }))
  }
  /** Colour under a texture coordinate, with v upwards and both repeating. */
  sample(u: number, v: number) {
    const i = Math.floor((u - Math.floor(u)) * this.width),
      j = Math.floor((1 - (v - Math.floor(v))) * this.height)
    return this.pixels![Math.min(j, this.height - 1) * this.width + i]
  }
}

const read = (name: string) => JSON.parse(gunzipSync(readFileSync(`public/map/${name}.bin`)).toString())
class DiskWorker {
  onmessage!: (event: { data: { name: string; data: unknown } }) => void
  postMessage(name: string) {
    this.onmessage({ data: { name, data: read(name) } })
  }
}

export async function town() {
  Object.assign(globalThis, {
    Worker: DiskWorker,
    innerWidth: 640,
    innerHeight: 360,
    devicePixelRatio: 1,
    window: { addEventListener() {} },
    document: { body: { prepend() {} }, createElement: () => new Sheet() },
  })
  const { tileReader } = await import('../../../src/relief')
  tileReader.read = async () => new Sheet() as unknown as HTMLImageElement
  const { IslandMap } = await import('../../../src/map')
  const game = new Game(),
    scene = new T.Scene()
  game.outing = true
  game.quick = game.countdown = game.cinematic = false
  const map = new IslandMap(scene, game, read('overview'), read('sky').sky)
  await map.init()
  const visit = async (x: number, z: number, d = 0.85) => {
    game.d = d
    await map.jump(x, z, true)
    map.dirty = true
    map.update(0)
    scene.updateMatrixWorld()
  }
  return { game, scene, map, visit }
}
