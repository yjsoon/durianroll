import * as T from 'three'
import { smooth } from './geo'
import coverage from './beach-cells.json'

// build_beaches.py includes a short approach to each mapped beach.
// Each row holds inclusive column pairs in a 128 m grid.
const rows: Record<number, number[]> = coverage
export function nearBeach(x: number, z: number) {
  const spans = rows[Math.floor(z / 128)]
  if (!spans) return false
  const col = Math.floor(x / 128)
  for (let i = 0; i < spans.length; i += 2) {
    if (col < spans[i]) return false
    if (col <= spans[i + 1]) return true
  }
  return false
}

// 1,024 m cells. Positions relative to each cell, with signed centimetres
// inland of the same coastline as the ball's water contact.
export type BeachData = [number, number, number[], number[]][]

const paint = `
varying vec3 beachPoint;
uniform float beachTime;

vec4 tidePool() {
  vec2 p=beachPoint.xz;
  float d=beachPoint.y;
  float t=beachTime;
  float pixel=max(length(fwidth(p)),.0001);
  float fade=1.-smoothstep(.07,.57,pixel);
  float swell=sin(.38*p.x+.28*p.y+t*.35);
  float wave=sin(.71*p.y-.47*p.x+.35*swell-t*.24);
  float drift=.17*swell+.12*wave;
  float edge=.69*sin(t*1.14+.66*swell+.4*wave)-.24+drift;
  float sea=d-edge;

  // Small patches of damp sand just above the last run of water.
  float bands=sin(1.14*d+sin(p.y*.49)+.64*cos(p.x*.74));
  // Dry ripples, little shells and stone pairs stay fixed to the ground.
  vec2 q=vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y);
  float wrinkle=sin(2.01*q.y+sin(q.x*.84));
  float comb=sin(11.1*q.y+sin(q.x*2.73+2.1*wrinkle)+2.3*wrinkle);
  vec3 sand=mix(vec3(.84,.49,.223),vec3(.955,.735,.424),smoothstep(-.55,3.2,d+drift));
  sand+=.036*bands+.019*wrinkle+.016*comb*fade;
  if(d>.78 && pixel<.12) {
    vec2 uv=q*.68;
    vec2 f=fract(uv)-.5;
    vec2 id=fract(floor(uv)*vec2(.31953,.44371));
    float h=fract(31.15*id.x*id.y*(id.x+id.y));
    f+=.51*(id-.5);
    vec2 scale=vec2(.79,1.38);
    float spot=min(length(f*scale),1.88*length((f-vec2(.087,.056))/scale));
    float mark=1.-smoothstep(.027,.036+pixel*.54,spot);
    float shell=step(.62,h);
    vec3 tint=mix(vec3(.54,.32,.16),vec3(1.,.98,.83),shell);
    tint+=.095*sign(f.x+.61*f.y);
    float grain=smoothstep(.875,.965,comb)*step(.43,wrinkle);
    sand=mix(sand+.055*grain,tint,mark*step(.32,h)*(1.-smoothstep(.026,.095,pixel)));
  }
  if(d>1.52) return vec4(sand,1.);
  vec3 shallows=mix(vec3(.14,.804,.668),vec3(.57,.82,.62),smoothstep(-4.,1.,d));
  float shoal=.57*smoothstep(-14.,-1.,d);
  float wash=max(1.-smoothstep(-.55,.18,sea),1.-smoothstep(-.01,.23,d));
  vec3 colour=mix(sand,shallows,wash);
  float opacity=mix(1.,shoal,wash);

  // Break up the foam, keeping a narrower line on the retreating wave.
  float a=sin(4.91*p.x+1.7*p.y+swell+t*.8);
  float b=sin(3.8*p.y-1.56*p.x+a*.68-t*.83);
  float scallop=.071*(a+b);
  float run=sea+scallop*fade;
  float w=.076+.018*(a+b)+.026*cos(t*1.14+.66*swell+.4*wave);
  float foam=1.-smoothstep(w,w+.09+min(pixel,.23),abs(run));
  foam+=.52*smoothstep(.13,.65,a*b)*(1.-smoothstep(.1,.46,abs(run+.16)));
  float breaker=sin(2.35*d-1.45*t+drift*3.+.36*b);
  float second=smoothstep(.73,.997,breaker)*smoothstep(-8.,-2.,d)*smoothstep(1.,1.8,-d);
  foam=clamp(foam*mix(.23,.92,fade)+second*fade*.38,0.,1.);
  opacity=mix(opacity,1.,foam);
  return vec4(mix(colour,vec3(.973,1.,.97),foam),opacity);
}
`

export const sandSurface = -0.063
export const sandFloor = sandSurface + 0.005
const stride = 32
type Patch = { cell: BeachData[number]; index: number }

export class Beaches {
  // Dry triangles are binned only when their display cell is built. Use
  // the actual coast in the loaded survey, not the broad download gate.
  private readonly sand = new Map<number, Patch[]>()
  private indexSand(cell: BeachData[number]) {
    const [x, z, p, f] = cell
    for (let i = 0; i < f.length; i += 3) {
      const a = f[i] * 3,
        b = f[i + 1] * 3,
        c = f[i + 2] * 3
      if (p[a + 2] < 0) continue
      const u = Math.floor((x + 0.01 * Math.min(p[a], p[b], p[c])) / stride)
      const v = Math.floor((z + 0.01 * Math.min(p[a + 1], p[b + 1], p[c + 1])) / stride)
      const r = Math.floor((x + 0.01 * Math.max(p[a], p[b], p[c])) / stride)
      const t = Math.floor((z + 0.01 * Math.max(p[a + 1], p[b + 1], p[c + 1])) / stride)
      const patch = { cell, index: i }
      for (let j = v; j <= t; j++)
        for (let k = u; k <= r; k++) {
          const key = j * 4096 + k
          let row = this.sand.get(key)
          if (!row) this.sand.set(key, (row = []))
          row.push(patch)
        }
    }
  }

  onSand(x: number, z: number) {
    if (!this.root.visible) return false
    const row = this.sand.get(4096 * Math.floor(z / stride) + Math.floor(x / stride))
    if (!row) return false
    // An inclusive edge can sit in a bin shared by two cells. Use the
    // triangle's own origin so its last centimetre stays on the coast.
    for (const { cell, index } of row) {
      const u = (x - cell[0]) * 100,
        v = (z - cell[1]) * 100
      const p = cell[2],
        f = cell[3]
      const a = f[index] * 3,
        b = f[index + 1] * 3,
        c = f[index + 2] * 3
      // build_beaches.py winds every surface upwards.
      if ((v - p[a + 1]) * (p[b] - p[a]) > (u - p[a]) * (p[b + 1] - p[a + 1])) continue
      if ((v - p[b + 1]) * (p[c] - p[b]) > (u - p[b]) * (p[c + 1] - p[b + 1])) continue
      if ((v - p[c + 1]) * (p[a] - p[c]) <= (u - p[c]) * (p[a + 1] - p[c + 1])) return true
    }
    return false
  }
  readonly root = new T.Group()
  private readonly time = { value: 0 }
  private readonly finish = new T.MeshLambertMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  })

  constructor(private readonly data: BeachData) {
    this.root.visible = false
    this.root.name = 'Singapore beaches'
    this.finish.onBeforeCompile = (s) => {
      s.uniforms.beachTime = this.time
      s.vertexShader =
        'attribute float beachDistance; varying vec3 beachPoint;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nbeachPoint=vec3(position.x,beachDistance,position.z);',
        )
      s.fragmentShader =
        paint + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor *= tidePool();')
    }
    this.finish.customProgramCacheKey = () => 'tropical-beach'
  }

  private build(cell: BeachData[number]) {
    const [x, z, p, f] = cell
    this.indexSand(cell)
    const geo = new T.BufferGeometry()
    const position = new Float32Array(p.length)
    const normal = new Float32Array(p.length)
    const distance = new Float32Array(p.length / 3)
    const rgba = new Uint8Array(distance.length * 4)
    for (let j = 0, i = 0; j < distance.length; j++, i += 3) {
      position[i] = x + p[i] * 0.01
      position[i + 1] = sandSurface
      position[i + 2] = z + p[i + 1] * 0.01
      normal[i + 1] = 1
      const d = (distance[j] = p[i + 2] * 0.01)
      // Flat, lightly graded colours for the software renderer.
      const wet = d < 0
      rgba[j * 4] = wet ? 77 : 249
      rgba[j * 4 + 1] = wet ? 210 : 188
      rgba[j * 4 + 2] = wet ? 183 : 104
      // Lite shades an entire triangle from one vertex. Keep the signed
      // shore-distance wash quiet enough to see the surface and wake.
      rgba[j * 4 + 3] = wet ? 26 + 42 * smooth(-14, -1, d) : 255
    }
    geo.setAttribute('position', new T.BufferAttribute(position, 3))
    geo.setAttribute('normal', new T.BufferAttribute(normal, 3))
    geo.setAttribute('color', new T.BufferAttribute(rgba, 4, true))
    geo.setAttribute('beachDistance', new T.BufferAttribute(distance, 1))
    geo.setIndex(f)
    geo.userData.ground = true
    const mesh = new T.Mesh(geo, this.finish)
    mesh.receiveShadow = true
    mesh.renderOrder = -5
    this.root.add(mesh)
    return mesh
  }

  private readonly cells: (T.Mesh | undefined)[] = []
  private active = false
  private lastX = Infinity
  private lastZ = Infinity
  update(x: number, z: number, d: number, time: number) {
    if (d >= 56) {
      this.root.visible = false
      return
    }
    this.finish.opacity = 1 - smooth(40, 56, d)
    this.time.value = time
    if (Math.abs(this.lastX - x) < 120 && Math.abs(this.lastZ - z) < 120) {
      this.root.visible = this.active
      return
    }
    this.lastX = x
    this.lastZ = z
    let active = false
    for (let i = 0; i < this.data.length; i++) {
      const row = this.data[i]
      const near = Math.abs(row[0] + 512 - x) < 2050 && Math.abs(row[1] + 512 - z) < 2050
      let mesh = this.cells[i]
      if (near && !mesh) this.cells[i] = mesh = this.build(row)
      if (mesh) mesh.visible = near
      active ||= near
    }
    this.active = active
    this.root.visible = active
  }
}
