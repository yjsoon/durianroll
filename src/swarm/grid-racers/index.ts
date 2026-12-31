import * as T from 'three'
import { mat } from '../../art'
import { car, lamps } from './car'
import { liveries } from './livery'

export const racerSize = { length: 5.35, width: 1.9, height: 1.06 } as const
export const racerNames = liveries.map((l) => l.name)

// Single sided: rear lamps must not shine through to the front.
const glow = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
const bodies = new Map<string, T.BufferGeometry>()
let lights: T.BufferGeometry | undefined

/**
 * A parked single-seater on y = 0 with its nose towards -Z, centred on its
 * 5.35 x 1.9 m footprint. Two draws, or one when `far`. Geometry and
 * materials are shared between calls, so remove racers without disposing them.
 */
export function racer(livery: number, far = false): T.Group {
  const id = liveries[livery] ? livery : 0,
    key = `${id}/${far}`
  let geometry = bodies.get(key)
  if (!geometry) bodies.set(key, (geometry = car(id, far)))
  const group = new T.Group(),
    body = new T.Mesh(geometry, mat)
  group.name = `racer/${id}`
  body.castShadow = !far
  body.receiveShadow = !far
  group.add(body)
  if (!far) group.add(new T.Mesh((lights ??= lamps()), glow))
  return group
}
