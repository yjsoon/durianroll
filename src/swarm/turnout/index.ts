import type { MRT } from '../../mrt-data'

// A terminal has two platform rails, 14 m apart at Pasir Ris and Tuas Link
// and 32 m at Jurong East. A set berths at its own rail's platform and
// changes rails on a crossover at the first place past the platform where
// the two mapped rails run side by side. Beyond it the timetable and the
// rail are the original ones; the terminal dwell absorbs the difference.
type Track = MRT['trains'][number]['path']
export type Way = { path: Track; lead: number }

const length = 90, // crossover, about 1 in 9 at its steepest
  beside = 7, // metres between rails that one deck can carry
  clear = 110, // whole train and its braking curve past the platform
  step = 10,
  cuts = 12
const ways = new WeakMap<Track, Way>()
const a = [0, 0, 0], b = [0, 0, 0]

// Decimetres, as stored. Returns the segment.
function at(p: Track, s: number, out: number[]) {
  let i = 0, r = p.dist.length - 1
  while (i + 1 < r) {
    const m = (i + r) >> 1
    if (p.dist[m] <= s) i = m
    else r = m
  }
  const f = (s - p.dist[i]) / (p.dist[i + 1] - p.dist[i]), j = i * 4
  for (let k = 0; k < 3; k++) out[k] = p.data[j + k] + f * (p.data[j + 4 + k] - p.data[j + k])
  return i
}

function project(p: Track, x: number, z: number) {
  let best = Infinity, s = 0
  for (let i = 0, j = 0; i + 1 < p.dist.length; i++, j += 4) {
    const ux = p.data[j + 4] - p.data[j], uz = p.data[j + 5] - p.data[j + 1]
    const f = Math.max(0, Math.min(1, ((x - p.data[j]) * ux + (z - p.data[j + 1]) * uz) / (ux * ux + uz * uz)))
    const gap = (p.data[j] + ux * f - x) ** 2 + (p.data[j + 1] + uz * f - z) ** 2
    if (gap < best) {
      best = gap
      s = p.dist[i] + f * (p.dist[i + 1] - p.dist[i])
    }
  }
  return s
}

/** The route a set takes on `run` when its platform is on `berth`. Add
 * `lead` to a schedule position measured on `run`. Without a second rail
 * or a place to cross, this is `run` itself. */
export function turnout(run: Track, berth: Track, terminal: number): Way {
  let way = ways.get(run)
  if (way) return way
  ways.set(run, (way = { path: run, lead: 0 }))
  const first = terminal === 0, out = first ? 1 : -1
  const stop = berth.pauses[terminal]
  at(run, run.pauses[terminal], a)
  at(berth, stop, b)
  // One reversible rail, as on the Changi shuttle at Tanah Merah.
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 5) return way
  const room = Math.abs((berth.pauses[terminal + out] ?? (first ? berth.end : 0)) - stop) - clear
  let near = -1
  for (let u = clear, n = 0; u <= room && near < 0; u += step) {
    at(berth, stop + out * u, b)
    at(run, project(run, b[0], b[1]), a)
    n = Math.hypot(a[0] - b[0], a[1] - b[1]) <= beside * 10 && Math.abs(a[2] - b[2]) <= 3 ? n + 1 : 0
    if (n > length / step) near = stop + out * (u - length)
  }
  if (near < 0) return way
  const lo = Math.min(near, near + out * length), hi = lo + length
  at(berth, lo, b)
  const low = project(run, b[0], b[1])
  at(berth, hi, b)
  const high = project(run, b[0], b[1])
  // The lower distances come from `head`, the higher ones from `tail`.
  const [head, h0, h1, tail, t0, t1] = first ? [berth, lo, hi, run, low, high] : [run, low, high, berth, lo, hi]
  const data: number[] = [], dist: number[] = [], spans: Track['spans'] = []
  for (let i = 0; head.dist[i] < h0 - 0.01; i++) {
    data.push(...head.data.slice(i * 4, i * 4 + 3), 0)
    dist.push(head.dist[i])
    spans.push(head.spans[i])
  }
  for (let q = 0; q <= cuts; q++) {
    // Each piece reports the mapped span under its middle, nearer rail first.
    const f = q / cuts, w = f * f * (3 - 2 * f), g = Math.min(1, f + 0.5 / cuts)
    spans.push(g < 0.5 ? head.spans[at(head, h0 + g * (h1 - h0), a)] : tail.spans[at(tail, t0 + g * (t1 - t0), b)])
    at(head, h0 + f * (h1 - h0), a)
    at(tail, t0 + f * (t1 - t0), b)
    for (let k = 0; k < 3; k++) a[k] += w * (b[k] - a[k])
    const n = data.length
    dist.push(q ? dist[dist.length - 1] + Math.hypot(a[0] - data[n - 4], a[1] - data[n - 3]) / 10 : h0)
    data.push(a[0], a[1], a[2], 0)
  }
  const shift = dist[dist.length - 1] - t1
  for (let j = 0; j < tail.dist.length; j++) {
    if (tail.dist[j] <= t1 + 0.01) continue
    data.push(...tail.data.slice(j * 4, j * 4 + 3), 0)
    dist.push(tail.dist[j] + shift)
    if (j < tail.spans.length) spans.push(tail.spans[j])
  }
  way.path = {
    ...run,
    data,
    dist,
    spans,
    end: dist[dist.length - 1],
    pauses: run.pauses.map((p, k) =>
      (first ? k === 0 : k < terminal) ? head.pauses[k] : (k === terminal ? berth.pauses[k] : p) + shift,
    ),
  }
  way.lead = first ? shift : 0
  return way
}
