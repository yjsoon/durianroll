// Run with npx tsx src/swarm/rain-trees/seed-test.ts
import { rainTree } from './index'

for (const lod of ['near', 'far'] as const) {
  const tree = rainTree(844, lod)
  const other = rainTree(845, lod)
  const repeat = rainTree(844, lod)
  for (const name of ['position', 'color', 'normal'] as const) {
    const values = tree.attributes[name].array
    const copy = repeat.attributes[name].array
    if (values.length !== copy.length || !values.every((v, i) => Number.isFinite(v) && v === copy[i]))
      throw Error(`${lod}: invalid or non-repeatable ${name}`)
  }
  const positions = tree.attributes.position
  if (positions.array.every((v, i) => v === other.attributes.position.array[i]))
    throw Error(`${lod}: seed did not change the shape`)
  const base = []
  for (let i = 0; i < positions.count; i++) {
    if (positions.getY(i) < 0) throw Error(`${lod}: below ground`)
    if (positions.getY(i) === 0) base.push(i)
  }
  for (const axis of ['getX', 'getZ'] as const) {
    const edge = base.map(i => positions[axis](i))
    if (!(Math.max(...edge) > 0 && Math.abs(Math.min(...edge) + Math.max(...edge)) < 1e-6))
      throw Error(`${lod}: trunk not centred at ground level`)
  }
  console.log(lod, tree.index!.count / 3, 'triangles')
}
