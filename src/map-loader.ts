import { reviveTurns } from './turns-wire'
import { reviveSky } from './sky-wire'

// Multiple consumers (e.g. a jump and a background load) share the same
// response. A permanent failure must release every waiter and the menu.
type Job = {
  result: Promise<unknown>
  resolve: (payload: unknown) => void
  reject: (error: Error) => void
  attempts: number
}
const pending = new Map<string, Job>()
let worker: Worker | undefined
function start() {
  const service = new Worker(new URL('./load.worker.ts', import.meta.url), { type: 'module' })
  service.onmessage = ({ data: { name, data, rows, error, retry } }) => {
    const job = pending.get(name)
    if (!job) return
    if (error && retry !== false && job.attempts < 2) {
      const notice = document.getElementById?.('loadtext')
      // A neighbouring tile can still retry after the launch has failed.
      if (notice && document.getElementById('retry')?.hidden)
        notice.textContent = 'Map download interrupted. Retrying…'
      const delay = job.attempts++ === 0 ? 480 : 1550
      setTimeout(() => {
        if (pending.get(name) === job) service.postMessage(name)
      }, delay)
      return
    }
    pending.delete(name)
    if (error) job.reject(new Error('Failed to load ' + name + ' (' + error + ')'))
    else if (rows) {
      // Keep one transferable buffer on the worker boundary, with ordinary
      // writable arrays in gameplay and no lookup cost on subsequent frames.
      job.resolve(name === 'sky' ? reviveSky(rows) : reviveTurns(rows))
    } else job.resolve(data)
  }
  service.onerror = service.onmessageerror = () => {
    if (service !== worker) return
    service.terminate()
    worker = undefined
    for (const job of pending.values()) job.reject(new Error('The map worker stopped.'))
    pending.clear()
  }
  return service
}
export function load<T>(name: string): Promise<T> {
  const other = pending.get(name)
  if (other) return other.result as Promise<T>
  const service = (worker ??= start())
  let resolve!: Job['resolve'], reject!: Job['reject']
  const result = new Promise<unknown>((success, failure) => {
    resolve = success
    reject = failure
  })
  pending.set(name, { result, resolve, reject, attempts: 0 })
  try {
    service.postMessage(name)
  } catch (e) {
    pending.delete(name)
    reject(e instanceof Error ? e : new Error('Map worker unavailable'))
  }
  return result as Promise<T>
}
