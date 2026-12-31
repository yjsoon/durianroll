// Evaluate in Chromium on the integrated Vite server (see README).
(async () => {
  const { Aviary } = await import('/src/swarm/mandai-wings/view.ts')
  const { Trail, level } = await import('/src/swarm/mandai-wings/trail.ts')
  const { park } = await import('/src/swarm/mandai-wings/park.ts')
  const { LiteRenderer } = await import('/src/lite.ts')
  document.body.replaceChildren()
  Object.assign(document.body.style, { margin: '0', overflow: 'hidden' })
  const renderer = new LiteRenderer(), g = new Trail(), view = new Aviary(g, renderer)
  document.body.append(renderer.domElement)
  const chunks = view.scene.children.filter(o => o.name === 'Mandai static')
  // Build the pre-patch decoration via the unchanged Art path. Swap only
  // decoration in the same scene so labels, animation and camera are identical.
  const reference = new view.scene.constructor()
  park(reference, false)
  const original = reference.children.find(o => o.geometry?.index?.count === 45454 * 3)
  if (!original || chunks.length < 2) throw Error('Expected both the merged and integrated Lite batches')
  original.removeFromParent()
  original.parent = view.scene
  const after = view.scene.children, first = after.indexOf(chunks[0])
  const before = after.slice(), hidden = after.slice()
  before.splice(first, chunks.length, original)
  hidden.splice(first, chunks.length)
  const children = { before, after, hidden }

  const poses = {
    start: [0, 9, 0, 0, false],
    reverse: [0, 9, Math.PI, 0, false],
    low: [0, -6, 0, 0, false],
    left: [-5.5, -14, Math.PI / 2, 0, false],
    deck: [6, -8, 0, 0, true],
    falls: [0, -23.5, 0, 0.2, false],
    glide: [6, -14, Math.PI, 0.17, true, 3.4],
  }
  const pose = ([x, z, yaw, tilt, upper, lift = 0]) => {
    Object.assign(g, { x, z, yaw, upper, roof: (upper ? level(z) : 0) + lift, streetTime: 2.75, stamped: !!lift })
    view.tilt = tilt
    view.update(0)
  }
  const select = mode => { view.scene.children = children[mode] }
  const render = () => renderer.render(view.scene, view.camera)
  const sample = name => {
    pose(poses[name])
    const modes = ['before', 'after', 'hidden']
    const series = Object.fromEntries(modes.map(mode => [mode, []]))
    for (let i = -12; i < 48; i++) {
      for (let j = 0; j < modes.length; j++) {
        const mode = modes[(i + j + 12) % modes.length]
        select(mode)
        const start = performance.now()
        view.update(1 / 30)
        render()
        if (i >= 0) series[mode].push(performance.now() - start)
      }
    }
    const statics = new Set([original, ...chunks].map(o => o.geometry)), draw = renderer.mesh
    return Object.fromEntries(modes.map(mode => {
      let calls = 0, triangles = 0
      renderer.mesh = function (geo, ...args) {
        if (statics.has(geo)) {
          calls++
          triangles += geo.index.count / 3
        }
        return draw.call(this, geo, ...args)
      }
      select(mode)
      render()
      delete renderer.mesh
      const sorted = series[mode].sort((a, b) => a - b)
      return [mode, { calls, triangles, ms: [sorted[23], sorted[45]].map(n => +n.toFixed(2)) }]
    }))
  }
  const compare = p => {
    pose(p)
    select('before')
    render()
    const expected = renderer.buf.slice()
    select('after')
    render()
    let differences = 0
    for (let i = 0; i < expected.length; i++) differences += +(expected[i] !== renderer.buf[i])
    return differences
  }
  const screenshot = (name, mode) => {
    pose(poses[name])
    select(mode)
    render()
    return renderer.domElement.toDataURL()
  }
  window.ark = { poses, sample, compare, screenshot }
  return { viewport: [innerWidth, innerHeight, devicePixelRatio], raster: [renderer.w, renderer.h], chunks: chunks.length }
})()
