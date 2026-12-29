// Build the location list from the same data as the in-game place picker.
// Pipe to public/map/build_arrivals.py with npm run arrivals.
import { spots } from './src/game'
import { landmarks } from './src/landmarks'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import type { Network } from './src/traffic'
const { centres }: Network = JSON.parse(gunzipSync(readFileSync('public/map/life.bin')).toString())
console.log(
  JSON.stringify({
    landmarks: landmarks.map(({ name, x, z, radius }) => [name, x, z, radius]),
    destinations: [
      ...spots.slice(1).map(([s, x, z]) => [s, x, z, 0]),
      ...landmarks.map(({ name, x, z, radius }) => [name, x, z + Math.max(radius * 1.3, 20), 1]),
      ...centres.filter((p) => p[2] !== 'Tiong Bahru Market').map(([x, z, s]) => [s, x, z, 2]),
    ],
  }),
)
