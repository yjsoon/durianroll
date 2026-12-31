import * as T from 'three'

// A downloaded sheet used to be copied into a 2D canvas, and that copy lived
// as long as its texture. The canvas exists for LiteRenderer, which samples
// canvas pixels. WebGL uploads a decoded picture as it is, and the browser
// re-decodes the picture from its compressed bytes after a lost context.
let direct = false

/** Call once with the renderer that draws the island. Lite keeps canvases. */
export function drawnBy(renderer: object) {
  direct = renderer instanceof T.WebGLRenderer
}

/**
 * The image for a texture made from a downloaded picture. Pass `lite` for a
 * sheet the Collection can also show: it draws through LiteRenderer even
 * when WebGL draws the island. The size only applies to the canvas copy.
 */
export function picture(img: CanvasImageSource, lite = false, w?: number, h?: number) {
  if (direct && !lite && typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement)
    return img
  const c = document.createElement('canvas')
  c.width = w ?? (img as HTMLImageElement).width
  c.height = h ?? (img as HTMLImageElement).height
  const p = c.getContext('2d')!
  if (w === undefined) p.drawImage(img, 0, 0)
  else p.drawImage(img, 0, 0, c.width, c.height)
  return c
}

/** A texture for a downloaded picture, uploaded on its first draw. */
export function sheet(img: CanvasImageSource, lite = false) {
  const map = new T.Texture(picture(img, lite))
  map.needsUpdate = true
  return map
}
