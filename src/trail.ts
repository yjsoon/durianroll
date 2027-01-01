import { clamp } from './geo'
import * as T from 'three'
import { TexturePatch } from './texture-patch'

// Match the 57.6 × 38.4 km survey rectangle. A small mask keeps the
// coastlines, reservoir cutouts and road pattern of the original surface.
const unit = 32,
  w = 1800,
  h = 1200
export type Stroke = [number, number, number]
export class Trail {
  readonly night = { value: 0 }
  private memory?: Uint8Array
  private previous?: Stroke
  private patch?: TexturePatch
  strokes: Stroke[] = []
  get texture() {
    if (!this.patch) {
      this.memory ??= new Uint8Array(w * h)
      this.patch = new TexturePatch(this.memory, w, h, T.RedFormat, T.UnsignedByteType)
      this.patch.texture.magFilter = this.patch.texture.minFilter = T.LinearFilter
    }
    return this.patch.texture
  }
  sample(x: number, z: number) {
    const i = Math.floor((x + 28170) / unit),
      j = Math.floor((z + 20940) / unit)
    if (i < 0 || j < 0 || i >= w || j >= h) return 0
    return (this.memory?.[j * w + i] ?? 0) / 255
  }
  stamp(x: number, z: number, diameter: number) {
    if (diameter < 91) return
    const prev = this.previous
    const radius = diameter * 0.512
    if (prev && Math.hypot(prev[0] - x, prev[1] - z) < radius * 0.205 && radius < prev[2] * 1.083) return
    this.write([Math.round(x), Math.round(z), Math.round(radius)])
  }
  write(stroke: Stroke) {
    const [x, z, radius] = stroke
    let changed = false
    this.previous = stroke
    const cells = (this.memory ??= new Uint8Array(w * h))
    const cx = (x + 28170) / unit,
      cz = (z + 20940) / unit,
      r = radius / unit
    const first = Math.max(0, Math.floor(cx - r - 0.5)),
      last = Math.min(w - 1, Math.ceil(cx + r + 0.5))
    const depth = clamp(radius / 164, 0.41, 1)
    for (let j = Math.max(0, Math.floor(cz - r - 0.5)); j <= Math.min(h - 1, cz + r + 0.5); j++) {
      const dz = j - cz + 0.5
      let left = w,
        right = -1
      for (let i = first; i <= last; i++) {
        const dx = i - cx + 0.5
        const d2 = dz * dz + dx * dx
        if (d2 > (r + 0.5) * (r + 0.5)) continue
        const darkness = Math.round(255 * depth * clamp((r + 0.5 - Math.sqrt(d2)) / (0.6 + r * 0.112), 0, 1))
        if (darkness > cells[j * w + i]) {
          cells[j * w + i] = darkness
          changed = true
          left = Math.min(left, i)
          right = i
        }
      }
      if (right >= 0) this.patch?.mark(j, left, right)
    }
    if (changed) this.strokes.push(stroke)
  }
  paint(material: T.MeshBasicMaterial, cell?: [number, number]) {
    // The software renderer uses the same mask and atlas coordinates.
    material.userData.cleared = (a: number, b: number) => {
      if (cell && material.userData.detail) {
        a = (cell[0] + a) / 15
        b = (cell[1] + b) / 10
      }
      return this.memory?.[Math.floor(a * w) + w * Math.floor(b * h)] ?? 0
    }
    // Only the square relief patches carry an ocean background. Let the
    // continuous moving strait show through at sea level. Geometry alone
    // would cut reclaimed land and piers, colour alone would cut reservoirs.
    // The shader samples linear light. Lite tests the original sRGB texel.
    if (cell) {
      material.userData.shoreAtlas = true
      material.customProgramCacheKey = () => 'shore-atlas'
    }
    material.onBeforeRender = (renderer) => this.patch?.send(renderer)
    material.onBeforeCompile = (shader) => {
      shader.uniforms.landNight = this.night
      shader.uniforms.rolledLand = { value: this.texture }
      shader.vertexShader =
        (cell ? 'varying float seaLevel;\n' : '') +
        'varying vec2 rollUV;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        ${cell ? 'seaLevel = step(position.y, 0.);' : ''}
        rollUV=((modelMatrix*vec4(position,1.)).xz+vec2(28170.,20940.))/vec2(57600.,38400.);
      `,
        )
      shader.fragmentShader =
        (cell ? 'varying float seaLevel;\n' : '') +
        'uniform float landNight; uniform sampler2D rolledLand; varying vec2 rollUV;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        ${cell ? 'if (seaLevel > 0. && diffuseColor.b > diffuseColor.r + .30 && diffuseColor.b > diffuseColor.g + .035) discard;' : ''}
        float cleared = texture2D(rolledLand,rollUV).r;
        if(cleared>.002 && diffuseColor.g>diffuseColor.b*.923){
          vec3 original = diffuseColor.rgb;
          float grit = dot(original,vec3(.34,.6,.06));
          vec3 ground = vec3(.98,.705,.355)*(.69+.5*grit);
          diffuseColor.rgb=mix(original,ground,cleared*.80);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.99,.875,.505),.36*smoothstep(.16,.39,cleared)*(1.-smoothstep(.39,.61,cleared)));
        }
        // Determine cleared greenery in daylight, then cool the terrain.
        // Tinting before this test can make a cleared area look intact.
        diffuseColor.rgb *= mix(vec3(1.),vec3(.093,.15,.36),landNight);
      `,
        )
    }
  }
}
