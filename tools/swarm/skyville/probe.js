// Optional browser init script. Counts WebGL submissions, not GPU execution time.
(() => {
  const stats = window.skyStats = { frames: [], calls: 0, triangles: 0 }
  const gl = WebGL2RenderingContext.prototype
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const draw = gl[name]
    gl[name] = function (...args) {
      stats.calls++
      if (args[0] === this.TRIANGLES) stats.triangles += args[name.includes('Arrays') ? 2 : 1] / 3 * (name.endsWith('Instanced') ? args.at(-1) : 1)
      return draw.apply(this, args)
    }
  }
  let last
  function sample(now) {
    if (stats.calls && document.querySelector('#skyville')) {
      stats.first ??= now
      if (last) stats.frames.push([now - last, stats.calls, stats.triangles])
      last = now
    } else last = undefined
    stats.calls = stats.triangles = 0
    requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
})()
