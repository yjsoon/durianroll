import * as T from 'three'

// Three r180 replaces its GL caches on restore. Release the old cache
// listeners while the lost context still owns them. Disposal does not
// discard the CPU arrays, image sources or the objects on the fruit.
export function releaseBuffers(renderer: T.WebGLRenderer, scene: T.Scene, shell?: T.Object3D) {
  const buffers = new Set<T.BufferGeometry | T.Texture | T.Material | T.WebGLRenderTarget>()
  function visit(obj: T.Object3D) {
    if (obj instanceof T.DirectionalLight && obj.shadow.map) buffers.add(obj.shadow.map)
    if (!(obj instanceof T.Mesh)) return
    if (obj instanceof T.InstancedMesh && !obj.morphTexture) obj.dispose()
    buffers.add(obj.geometry)
    for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      if (buffers.has(material) || !renderer.properties.has(material)) continue
      buffers.add(material)
      // Include shader-only textures such as the pile poses and trail.
      const { uniforms } = renderer.properties.get(material) as { uniforms?: Record<string, T.IUniform> }
      for (const { value } of Object.values(uniforms ?? {}))
        if (value instanceof T.Texture && !value.isRenderTargetTexture) buffers.add(value)
    }
  }
  scene.traverse(visit)
  // Jewel and Orchard borrow the shell in their own scenes.
  if (shell?.parent instanceof T.Scene && shell.parent !== scene) shell.parent.traverse(visit)
  for (const buffer of buffers) buffer.dispose()
}

// setPixelRatio itself resizes the previous drawing buffer in WebGL.
// Set the final dimensions and ratio together, including on rotation.
export function sizeCanvas(renderer: T.WebGLRenderer, w: number, h: number, ratio: number) {
  const style = renderer.domElement.style
  if (style.width === w + 'px' && style.height === h + 'px' && renderer.getPixelRatio() === ratio) return
  renderer.setDrawingBufferSize(w, h, ratio)
  style.width = w + 'px'
  style.height = h + 'px'
}
