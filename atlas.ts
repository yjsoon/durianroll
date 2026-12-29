/** Draw overhead terrain textures from source features in projected metres.
 * Rebuild via node --import tsx atlas.ts /path/to/fly-around-sg
 * with the same source snapshot as public/map/build_map.py. */
import { createCanvas } from '@napi-rs/canvas'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { mulberry } from './src/geo'
const base = process.argv[2] + '/public/island/'
const output = 'public/map/atlas/'
mkdirSync(output, { recursive: true })
const get = (path: string) => JSON.parse(gunzipSync(readFileSync(path)).toString())
const { tiles } = JSON.parse(readFileSync(base + 'index.json', 'utf8'))
const world = get('public/map/overview.bin')
const palette: Record<string, string> = {
  residential: '#e5dba8',
  retail: '#e7c29b',
  commercial: '#edd6b9',
  industrial: '#dacdb7',
  aerodrome: '#b5d579',
  apron: '#d3ccc3',
  taxiway: '#a9a8a6',
  runway: '#7a8795',
  construction: '#e0c193',
  school: '#e8dfa0',
  hospital: '#eccbad',
  military: '#b7d083',
  religious: '#f0d4a4',
  park: '#86ca72',
  grass: '#a9d968',
  greenfield: '#9fd96c',
  golf_course: '#8dd278',
  garden: '#86d178',
  pitch: '#62c291',
  track: '#e78659',
  plaza: '#f5d7ae',
  playground: '#f4bc6c',
  bridge_deck: '#e2d6b6',
  platform: '#d5c6bc',
  sand: '#f2dc92',
  beach: '#ffdf9a',
  marina: '#64d2dc',
  pool: '#60d9de',
  water: '#3ac1d5',
  canal: '#54ccd7',
  dock: '#38bed1',
  river: '#4bc3d9',
  wood: '#67ba6c',
  scrub: '#78c562',
  mangrove: '#54b77d',
  wetland: '#6fc485',
  cemetery: '#99cb71',
  parking: '#c8c0ab',
  pier: '#e1c09e',
  breakwater: '#bfb695',
}
const layers = [
  'residential',
  'industrial',
  'commercial',
  'retail',
  'military',
  'aerodrome',
  'construction',
  'hospital',
  'school',
  'religious',
  'greenfield',
  'grass',
  'wood',
  'scrub',
  'mangrove',
  'wetland',
  'cemetery',
  'park',
  'golf_course',
  'garden',
  'pitch',
  'track',
  'plaza',
  'playground',
  'parking',
  'sand',
  'beach',
  'marina',
  'water',
  'river',
  'canal',
  'dock',
  'pool',
  'platform',
  'breakwater',
  'pier',
  'apron',
  'taxiway',
  'runway',
  'bridge_deck',
]
// Local game coordinates run along Seng Poh Road and across it.
const hall = get(base + 't/-6_0.gz').b.find((b: { id: string }) => b.id === 'r21297472')
const local = (line: number[]) => {
  const cs = Math.cos(0.662),
    sn = Math.sin(0.662)
  return Array.from({ length: line.length / 2 }, (_, i) => {
    const x = -6 * 512 + line[2 * i] / 10 + 2643,
      z = line[2 * i + 1] / 10 - 74
    return [+(x * cs - z * sn).toFixed(2), +(x * sn + z * cs).toFixed(2)]
  })
}
const plan = JSON.stringify({
  source: 'OSM relation 21297472, projected into local metres. See CREDITS.txt for ODbL attribution.',
  outer: local(hall.p),
  court: local(hall.H[0]),
})
writeFileSync('src/market-shape.json', plan + '\n')
writeFileSync('public/map/market.json', plan + '\n')
const span = 3840,
  fileNames: string[] = []
const sea = '#39bed2'
const globe = createCanvas(2400, 1600),
  globeCtx = globe.getContext('2d')
globeCtx.fillStyle = sea
globeCtx.fillRect(0, 0, 2400, 1600)
for (let j = 0; j < 10; j++) {
  for (let i = 0; i < 15; i++) {
    const x0 = -28170 + i * span,
      z0 = -20940 + j * span
    const local = tiles.filter(
      ([u, v]: number[]) =>
        u * 512 < x0 + span + 45 && u * 512 > x0 - 557 && v * 512 < z0 + span + 45 && v * 512 > z0 - 557,
    )
    if (!local.length) continue
    const id = i + '_' + j
    const high = i >= 6 && i <= 7 && j >= 4 && j <= 5
    const size = high ? 1536 : local.length < 30 ? 512 : 768
    const g = createCanvas(size, size),
      p = g.getContext('2d')
    p.fillStyle = sea
    p.fillRect(0, 0, size, size)
    p.scale(size / span, size / span)
    p.translate(-x0, -z0)
    p.lineCap = 'round'
    p.lineJoin = 'round'
    const trace = (a: number[], x = 0, z = 0, f = 1) => {
      p.moveTo(x + f * a[0], z + f * a[1])
      for (let n = 2; n < a.length; n += 2) p.lineTo(x + f * a[n], z + f * a[n + 1])
    }
    p.beginPath()
    for (const a of world.land) {
      trace(a)
      p.closePath()
    }
    p.fillStyle = '#bbdb80'
    p.fill()
    p.strokeStyle = '#f9df9d'
    p.lineWidth = 9
    p.stroke()
    const data = local.map(([u, v]: number[]) => ({
      x: u * 512,
      z: v * 512,
      tile: get(base + 't/' + u + '_' + v + '.gz'),
    }))
    const roads: any[] = [],
      zones = new Map<string, any[]>()
    for (const { x, z, tile } of data) {
      for (const a of tile.a || []) {
        if (!palette[a.k]) continue
        if (!zones.has(a.k)) zones.set(a.k, [])
        zones.get(a.k)!.push({ x, z, a })
      }
      for (const r of tile.r || []) {
        if (r.tn || ['steps', 'bridleway', 'cycleway', 'footway', 'path', 'track'].includes(r.k)) continue
        if (r.k === 'service' && !high) continue
        roads.push({ x, z, r })
      }
    }
    for (const k of layers) {
      p.fillStyle = palette[k]
      for (const { x, z, a } of zones.get(k) || []) {
        p.beginPath()
        trace(a.p, x, z, 0.1)
        p.closePath()
        for (const h of a.H || []) {
          trace(h, x, z, 0.1)
          p.closePath()
        }
        p.fill('evenodd')
      }
    }
    // The detailed townscape and towers are still geometry. Reserve their
    // footprint as a concrete pad even after the building rolls away.
    for (const { x, z, tile } of data) {
      p.fillStyle = '#efdebe'
      for (const b of tile.b || []) {
        if (b.pr || b.h < 2) continue
        p.beginPath()
        trace(b.p, x, z, 0.1)
        p.fill()
      }
      const t = tile.t || []
      const rand = mulberry((x + 30000) * 33 + z)
      for (let k = 0; k < (tile.t0 ?? t.length); k += 5) {
        const f = rand()
        const radius = Math.max(3.8, t[k + 3] * 0.131)
        p.fillStyle = f < 0.3 ? '#82bf50' : f < 0.7 ? '#70b65b' : '#58ab6b'
        p.beginPath()
        p.arc(x + t[k] * 0.1, z + t[k + 1] * 0.1, radius, 0, 2 * Math.PI)
        p.fill()
      }
    }
    for (const bridges of [false, true]) {
      for (const border of [true, false])
        for (const { x, z, r } of roads) {
          if (Boolean(r.br) !== bridges) continue
          const major = r.w >= 9 || r.k.startsWith('motorway') || r.k.startsWith('trunk')
          const small = r.k === 'service' || r.k === 'pedestrian'
          p.strokeStyle = border ? '#f5e4bc' : small ? '#c5bba8' : major ? '#7f919c' : '#9da4a4'
          p.lineWidth =
            Math.max(4, r.w) * (major ? 1.1 : 1) + (border ? (small ? 1.4 : major ? 6.4 : 4.5) : 0)
          p.beginPath()
          trace(r.p, x, z, 0.1)
          p.stroke()
        }
    }
    globeCtx.drawImage(g, i * 160, j * 160, 160, 160)
    fileNames.push(id)
    writeFileSync(output + id + '.webp', g.toBuffer('image/webp', high ? 94 : 85))
  }
  console.log('Baked row', j + 1, fileNames.length)
}
writeFileSync(output + 'island.webp', globe.toBuffer('image/webp', 92))
writeFileSync('src/atlas-files.json', JSON.stringify(fileNames) + '\n')
