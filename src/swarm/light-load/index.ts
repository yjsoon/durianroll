import * as T from 'three'
import type { Forest } from '../../aerial'
import type { Game } from '../../game'
import { cbd } from '../../cbd'
import { malls } from '../../malls'
import { gather } from './slices'

export { gather, slices } from './slices'

// The aerial city is hidden below 46 m, which is most of an ordinary roll.
// Nothing here is downloaded, surveyed or allocated until the durian is
// big enough to be on its way there. From then on every step is small.

/** Diameter at which the canopy download and the building survey begin.
 * The fastest roll needs 17 s to grow from here into view. */
export const prefetchAt = 16
/** The aerial city draws above this diameter. */
export const showAt = 46
/** Footprints read per map update. All 129,861 take 22 updates. */
export const stride = 6000

// Instance pools. A batch starts with no storage and keeps the original
// pool size as a ceiling, so nothing more is ever drawn or dropped.

/** Give an empty batch its ceiling. */
export function lean<M extends T.InstancedMesh>(mesh: M, limit: number) {
  mesh.userData.limit = limit
  return mesh
}
/** The most instances a batch may ever hold. Slot tables are sized by this. */
export function limit(mesh: T.InstancedMesh): number {
  return mesh.userData?.limit ?? mesh.instanceMatrix.count
}
function resize(mesh: T.InstancedMesh, count: number) {
  const copy = (old: T.InstancedBufferAttribute) => {
    const array = new Float32Array(count * old.itemSize)
    array.set(old.array)
    // As Three leaves a new pool: identity transforms and white. The aerial
    // city writes only the cells of a matrix that a turn about Y changes.
    if (old.itemSize === 3) array.fill(1, old.array.length)
    else for (let i = old.array.length; i < array.length; i += 16) array[i] = array[i + 5] = array[i + 10] = array[i + 15] = 1
    const next = new T.InstancedBufferAttribute(array, old.itemSize).setUsage(old.usage)
    next.needsUpdate = true
    return next
  }
  // WebGL sizes each buffer once. Release the old pair while it is still
  // on the mesh. Geometry and material are shared and stay as they are.
  mesh.dispose()
  mesh.instanceMatrix = copy(mesh.instanceMatrix)
  if (mesh.instanceColor) mesh.instanceColor = copy(mesh.instanceColor)
}
/** Whether slot `mesh.count` can be written, doubling the pool if needed. */
export function room(mesh: T.InstancedMesh) {
  const held = mesh.instanceMatrix.count
  if (mesh.count < held) return true
  const most = limit(mesh)
  if (held >= most) return false
  resize(mesh, Math.min(most, Math.max(1024, held * 2)))
  return true
}
/** Take whole pools at once, ahead of a pass that indexes them directly. */
export function reserve(...meshes: T.InstancedMesh[]) {
  for (const mesh of meshes) if (mesh.instanceMatrix.count < limit(mesh)) resize(mesh, limit(mesh))
}

// The far roofs. This is the scan from the AerialCity constructor, able to
// stop and resume: keep each estate slab, even when two share a map cell,
// and sample the rest more sparsely to stay within the roof pool.
export class Survey {
  private slabs: number[] = []
  private winners = new Map<number, number>()
  private next = 0
  constructor(private game: Game) {}
  get done() {
    return this.next >= this.game.sky.length
  }
  step(count = Infinity) {
    const { sky, omitted } = this.game
    const size = (i: number) => sky[i][4] + Math.sqrt(Math.min(sky[i][5] * sky[i][6], 39000)) * 0.38
    const end = Math.min(sky.length, this.next + count)
    for (let i = this.next; i < end; i++) {
      if (omitted.has(i) || cbd.has(i) || malls.has(i)) continue
      const a = sky[i],
        style = a[8] ?? 0
      if (style >= 4 && style <= 6) {
        this.slabs.push(i)
        continue
      }
      if (a[4] < 9 && a[2] < 36 && a[3] < 36) continue
      const cell = Math.floor(a[0] / 160) * 10000 + Math.floor(a[1] / 160)
      const other = this.winners.get(cell)
      if (other === undefined || size(i) > size(other)) this.winners.set(cell, i)
    }
    this.next = end
  }
  /** Every drawn building, in the original pool order. */
  list() {
    this.step()
    return [...this.slabs, ...this.winners.values()]
  }
}

/** The canopy from a worker of its own, which ends with the download. A
 * whole forest in one message, as the map loader's worker sends, also works. */
export function fetchForest() {
  return new Promise<Forest>((resolve, reject) => {
    const worker = new Worker(new URL('./slices.worker.ts', import.meta.url), { type: 'module' })
    const forest: Forest = { canopy: [], street: [], coast: {} }
    const end = (error?: unknown) => {
      worker.terminate?.()
      if (error) reject(new Error('Failed to load canopy (' + error + ')'))
      else resolve(forest)
    }
    worker.onmessage = ({ data: { data, error, more } }) => {
      if (error) return end(error)
      gather(forest, data)
      if (!more) end()
    }
    worker.onerror = worker.onmessageerror = () => end('worker stopped')
    worker.postMessage('canopy')
  })
}

/** Decides when the aerial city is worth having, then builds it once. */
export class LightLoad {
  state: 'idle' | 'loading' | 'ready' = 'idle'
  attempts = 0
  private forest?: Forest
  private survey?: Survey
  private retryAt = 0
  private waiting = new Set<() => void>()
  constructor(
    private game: Game,
    private build: (forest: Forest, skyline: number[]) => void,
    private source = fetchForest,
    private now = () => performance.now(),
  ) {}
  /** Once per map update. Free below prefetchAt and once the city exists. */
  tick(d = this.game.visual) {
    if (this.state === 'ready' || d < prefetchAt) return
    if (this.state === 'idle' && this.now() >= this.retryAt) {
      this.state = 'loading'
      this.source().then(
        (forest) => {
          this.forest = forest
          this.advance(this.game.visual, 0)
        },
        () => {
          // Individual trees are still part of each street tile. Ask again,
          // less and less often, for as long as the roll is this large.
          this.state = 'idle'
          this.retryAt = this.now() + Math.min(30000, 1500 * 2 ** this.attempts++)
        },
      )
    }
    this.advance(d, stride)
  }
  private advance(d: number, count: number) {
    const survey = (this.survey ??= new Survey(this.game))
    // A restored or relocated roll can already be in view. Finish at once.
    survey.step(d > showAt ? Infinity : count)
    if (!this.forest || !survey.done) return
    this.build(this.forest, survey.list())
    this.state = 'ready'
    this.forest = this.survey = undefined
    for (const done of this.waiting) done()
  }
  /** Lets a roll that arrives already in view wait for its canopy, for at
   * most `patience` ms. Smaller rolls don't wait. */
  settle(d = this.game.visual, patience = 3500) {
    this.tick(d)
    if (this.state === 'ready' || d <= showAt) return Promise.resolve()
    return new Promise<void>((resolve) => {
      // Release timed-out callers even if a network outage lasts the whole run.
      const done = () => {
        clearTimeout(timer)
        this.waiting.delete(done)
        resolve()
      }
      const timer = setTimeout(done, patience)
      this.waiting.add(done)
    })
  }
}
