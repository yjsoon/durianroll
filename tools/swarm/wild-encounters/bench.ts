import { play } from '../../play-route/route'

// Also runs before applying the patch. No camera or clock overrides.
for (const pass of ['cold', 'warm']) {
  const { loadMs, updateMs, viewMs, rasterMs, captures, trace, mapBytes } = await play({
    start: 'macritchie', hz: 30, seconds: 6,
    controls: () => ({}),
    capture: ({ frame }) => frame % 15 === 0,
  })
  console.log(JSON.stringify({ pass, loadMs, updateMs, viewMs, rasterMs, captures, mapBytes,
    start: trace[0].scene, end: trace.at(-1)!.scene }))
}
