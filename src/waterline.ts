import * as T from 'three'

// The water is backed by opaque map polygons, sometimes just centimetres
// above the island. Keep a shallow window into the rind even at the quay.
// A single reciprocal-depth scale preserves screen position and the order
// of the cargo, eyes and spikes. It does not move the fruit, its shadow,
// the contact solver or any shared world materials.
const vertex = `
#include <project_vertex>
waterOffset = vec3(0.);
if (waterline.w > 0.) {
  vec4 point = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    point = instanceMatrix * point;
  #endif
  waterOffset = ((modelMatrix * point).xyz - waterline.xyz) / waterline.w;
  float eyeHeight = max(cameraPosition.y - waterline.y, .57 * waterline.w);
  float window = min(.58, waterline.w * shallow.x / eyeHeight);
  gl_Position.z += projectionMatrix[3][2] * window;
}
`
const fragment = `
if (lantern > .0) {
  outgoingLight += diffuseColor.rgb * vec3(1., .85, .54) * lantern;
}
if (waterline.w > 0.) {
  vec2 a = waterOffset.xz;
  float phase = shallow.y;
  float ripple = .011*sin(5.23*a.x+7.45*a.y+phase) + .006*cos(10.61*a.y-3.42*a.x-1.12*phase);
  float h = ripple-waterOffset.y;
  float rim = 1.-smoothstep(.003, .016, abs(h));
  if(h>0.) {
    float absorb = smoothstep(.0,.36,h);
    vec3 light = outgoingLight * vec3(.44,.86,.97);
    vec3 depth = mix(vec3(.015,.52,.58), vec3(.025,.32,.48), absorb);
    outgoingLight = mix(light, depth, .36+.57*absorb);
  }
  outgoingLight = mix(outgoingLight,vec3(.70,.99,.96),.86*rim);
}
#include <opaque_fragment>
`
const prefix = 'uniform float lantern;uniform vec4 waterline;uniform vec2 shallow;varying vec3 waterOffset;\n'

export class Waterline {
  readonly lantern = { value: 0 }
  private level = new T.Vector4(0, 0, 0, 0)
  private depth = new T.Vector2()
  private materials = new WeakMap<T.Material, T.Material>()
  update(x: number, y: number, z: number, d: number, immersion: number, t: number) {
    this.level.set(x, y, z, immersion > 0.01 ? d : 0)
    this.depth.set(Math.min(0.33, immersion * 1.16), t * 4.27)
  }
  use(root: T.Object3D) {
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || !o.layers.isEnabled(0) || Array.isArray(o.material)) return
      const original = o.material as T.Material
      if (original.transparent || (original as T.ShaderMaterial).isShaderMaterial) return
      let next = this.materials.get(original)
      if (!next) {
        next = original.clone()
        const key = original.customProgramCacheKey()
        next.customProgramCacheKey = () => key + '-waterline'
        // Cargo sheets install their own transform first. The waterline
        // must be computed from the transformed, rotating object.
        next.onBeforeCompile = (shader, renderer) => {
          original.onBeforeCompile(shader, renderer)
          shader.uniforms.waterline = { value: this.level }
          shader.uniforms.lantern = this.lantern
          shader.uniforms.shallow = { value: this.depth }
          shader.vertexShader = prefix + shader.vertexShader.replace('#include <project_vertex>', vertex)
          shader.fragmentShader =
            prefix + shader.fragmentShader.replace('#include <opaque_fragment>', fragment)
        }
        next.userData.waterline = this.level
        next.userData.shallow = this.depth
        this.materials.set(original, next)
        this.materials.set(next, next)
      }
      o.material = next
    })
  }
}
