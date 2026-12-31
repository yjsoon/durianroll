// Historical control for the one module that supplies the display cases.
// The old chwee kueh stall had eight rice moulds, the drinks stalls none.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { Art, white } from '../../../src/art'

export function counterware(i: number) {
  if (i !== 0) return
  const a = new Art()
  for (let n = 0; n < 8; n++) {
    const x = 0.59 + 0.15 * n
    a.cyl(0xb1ccd1, x, 1.066, -0.14, 0.135, 0.069)
    a.cyl(white, x, 1.108, -0.14, 0.115, 0.026)
  }
  return a.geo()
}

// Give just this Hall import its own ESM identity. All other dependencies
// and the unmodified Hall under test use the normal game modules.
export async function controlHall() {
  const url = new URL('../../../src/hall.ts?plain-case', import.meta.url).href
  let redirected = 0
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (context.parentURL === url && specifier === './swarm/hawker-glass') {
        redirected++
        return { url: import.meta.url, shortCircuit: true }
      }
      return next(specifier, context)
    },
  })
  try {
    const { Hall } = (await import(url)) as typeof import('../../../src/hall')
    assert.equal(redirected, 1, 'plain hall must load the control display exactly once')
    return Hall
  } finally {
    hook.deregister()
  }
}
