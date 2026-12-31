// Print the two scene anchors. Source stations and lanes use different
// polyline lengths, so sample chainage on the road, not on a through lane.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { Traffic } from '../../../src/traffic'
import { position } from '../../../src/motion'
import { laneData } from '../../../src/lanes'
import { sites } from '../../../src/swarm/taxi-ranks/ranks'

const traffic = new Traffic(JSON.parse(gunzipSync(readFileSync('public/map/life.bin')).toString()))
for (const { road, at, bay, lane, start, end } of sites) {
  assert(traffic.data.roads[road][2], 'one-way')
  const { path } = traffic.street(road)
  const p = { x: 0, z: 0, yaw: 0 }
  position(path, at, p, bay)
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  for (const row of laneData[road]) {
    const dx = row.at(-2)! - row[0],
      dz = row.at(-1)! - row[1]
    assert((dx * c - dz * s) / Math.hypot(dx, dz) > 0.98, 'heading disagrees with paint')
  }
  console.log(JSON.stringify({ road, ...p, shift: lane - bay, start, end }))
  // LTA Taxi Stop, July 2026. Compare the surveyed points to our
  // hand-placed front bumper area in the rank's local coordinate system.
  const points =
    road === 8183
      ? [
          [15661, 1.277435211, 103.848900806],
          [15662, 1.279052523, 103.849842876],
        ]
      : [[15589, 1.301160462, 103.839766933]]
  for (const [id, lat, lon] of points) {
    const dx = (lon - 103.856) * 111291.6 - p.x,
      dz = (1.285 - lat) * 110574.6 - p.z
    console.log(id, 'along', (dx * c - dz * s).toFixed(1), 'right', (dx * s + dz * c).toFixed(1))
  }
}
