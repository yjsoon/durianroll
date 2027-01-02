import * as T from 'three'

// Prop and actor batches have long-lived geometry and wildly different peaks.
// A pavement might contain one bus shelter, or hundreds of copies of a tree.
// Keep the mesh identity so obstacle, sightline and moving-object slots stay
// valid when a denser tile comes into range. The next slot is written in full.
export function growInstances(mesh: T.InstancedMesh) {
  const matrix = mesh.instanceMatrix,
    colour = mesh.instanceColor
  const next = Math.max(matrix.count * 2, 8)
  // WebGL allocates each attribute once. Release the OLD buffers while they
  // are still on the object. Geometry and material remain shared and intact.
  mesh.dispose()
  const transforms = new Float32Array(next * 16)
  transforms.set(matrix.array)
  mesh.instanceMatrix = new T.InstancedBufferAttribute(transforms, 16).setUsage(matrix.usage)
  mesh.instanceMatrix.needsUpdate = true
  if (colour) {
    const colours = new Float32Array(next * 3)
    colours.set(colour.array)
    colours.fill(1, colour.array.length)
    mesh.instanceColor = new T.InstancedBufferAttribute(colours, 3).setUsage(colour.usage)
    mesh.instanceColor.needsUpdate = true
  }
}

// Three's setColorAt serves every kind of array, which makes it slow enough to
// notice in a batch of thousands. Write straight into the colours instead.
export function tintInstance(mesh: T.InstancedMesh, slot: number, color: T.Color) {
  if (!mesh.instanceColor) return mesh.setColorAt(slot, color)
  const colours = mesh.instanceColor.array,
    i = slot * 3
  colours[i] = color.r
  colours[i + 1] = color.g
  colours[i + 2] = color.b
}

// Mark only the populated prefix. The driver can still be waiting for
// a previous update if a batch was out of view or the tab was hidden.
export function uploadInstances(mesh: T.InstancedMesh) {
  const n = mesh.count
  if (!n) return
  const matrix = mesh.instanceMatrix,
    colour = mesh.instanceColor
  matrix.clearUpdateRanges()
  matrix.addUpdateRange(0, n * 16)
  matrix.needsUpdate = true
  if (colour) {
    colour.clearUpdateRanges()
    colour.addUpdateRange(0, n * 3)
    colour.needsUpdate = true
  }
}
