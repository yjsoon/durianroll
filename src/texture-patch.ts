import * as T from 'three'

// A large data texture that sends only the rows that changed.
// three.js resends the whole texture, and its partial uploads first read
// the unpack settings back with getParameter. Chrome answers that by
// waiting for the GPU to finish its queue, which costs 10–80 ms on a
// real GPU at km sizes. So upload each run of changed rows directly
// before the next draw, setting the unpack state and restoring it without
// reading it. The first upload and large changes use three.js as before.
export class TexturePatch {
  readonly texture: T.DataTexture
  // A full upload is pending until three.js reports it done.
  private full = true
  // For each row, the first and last texel changed since the last upload.
  private left: Int32Array
  private right: Int32Array
  private rows = 0
  constructor(
    private data: Uint8Array | Float32Array,
    private width: number,
    private height: number,
    format: T.PixelFormat,
    type: T.TextureDataType,
  ) {
    this.texture = new T.DataTexture(data as Uint8Array<ArrayBuffer>, width, height, format, type)
    this.texture.onUpdate = () => (this.full = false)
    this.texture.needsUpdate = true
    this.left = new Int32Array(height).fill(width)
    this.right = new Int32Array(height).fill(-1)
  }
  mark(row: number, first: number, last: number) {
    if (this.right[row] < 0) this.rows++
    this.left[row] = Math.min(this.left[row], first)
    this.right[row] = Math.max(this.right[row], last)
  }
  // Call from onBeforeRender, before three.js binds the texture to draw.
  send(renderer: T.WebGLRenderer) {
    if (!this.rows) return
    const { left, right, height } = this
    const handle = (renderer.properties.get(this.texture) as { __webglTexture?: WebGLTexture }).__webglTexture
    // A pending full upload reads the array when it runs, so it includes these rows.
    if (this.full || !handle || this.rows * 2 > height) {
      this.full = true
      this.texture.needsUpdate = true
    } else {
      const gl = renderer.getContext() as WebGL2RenderingContext
      const { format, type } = this.texture
      renderer.state.bindTexture(gl.TEXTURE_2D, handle)
      // three.js sets these three before each of its own uploads.
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, this.width)
      for (let top = 0; top < height; top++) {
        if (right[top] < 0) continue
        let bottom = top,
          first = left[top],
          last = right[top]
        while (bottom + 1 < height && right[bottom + 1] >= 0) {
          bottom++
          first = Math.min(first, left[bottom])
          last = Math.max(last, right[bottom])
        }
        gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, first)
        gl.pixelStorei(gl.UNPACK_SKIP_ROWS, top)
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          first,
          top,
          last - first + 1,
          bottom - top + 1,
          format === T.RedFormat ? gl.RED : gl.RGBA,
          type === T.FloatType ? gl.FLOAT : gl.UNSIGNED_BYTE,
          this.data,
        )
        top = bottom
      }
      // Nothing else sets these, and three.js restores what it read.
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0)
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0)
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0)
    }
    left.fill(this.width)
    right.fill(-1)
    this.rows = 0
  }
}
