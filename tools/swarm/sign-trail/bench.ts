import { play } from '../../play-route/route'
import { readLocation } from '../../../src/location'
import { streetStarts } from '../../../src/street-tour'
import { writeFileSync } from 'node:fs'

for (const run of ['cold', 'warm']) {
  const r = await play({
    start: readLocation(new URLSearchParams(streetStarts.bugis))!,
    hz: 30,
    seconds: 11,
    controls: ({ time }) => ({ forward: Number(time > 0.35 && time < 10.04), boost: true }),
    capture: ({ frame }) => [1, 60, 120, 180, 240, 300, 330].includes(frame),
    png: ({ frame }, image) => {
      if (process.argv[2] && run === 'warm') writeFileSync(`${process.argv[2]}/bugis-${frame}.png`, image)
    },
  })
  console.log(
    JSON.stringify({
      run,
      load: r.loadMs,
      map: r.mapBytes,
      update: r.updateMs,
      view: r.viewMs,
      raster: r.rasterMs,
      draws: r.captures,
      end: r.trace.at(-1),
    }),
  )
}
