import * as T from 'three'

// Singapore Strait and the inland water polygons meet in a number of
// places. Sample the same field in survey coordinates on both sides. A
// single per-view uniform moves the ripples, including when paused for a
// photo. Nothing is read back from the framebuffer.
const main = `
uniform vec4 tide;
varying vec3 waterPoint;

vec3 ripples(vec3 colour) {
  vec2 offset = waterPoint.xz - tide.xy;
  float reach = length(offset) * tide.z;
  float t = tide.w;
  float farSide = smoothstep(3.0, 28.0, reach);
  // Keep world-space crests in place as the durian grows. Two bands of
  // wind cross the surface. Suppress the fine lines at grazing angles.
  vec2 p = waterPoint.xz;
  vec2 q = vec2(.89*p.x + .456*p.y, -.456*p.x + .89*p.y);
  float size = max(fwidth(q.x), fwidth(q.y));
  vec3 haze = vec3(.046,.312,.572);
  vec3 lagoon = vec3(.024,.617,.607);
  vec3 base = mix(lagoon, haze, .85*farSide);
  float slow = sin(q.x*.191 - q.y*.228 - t*.26);
  float chop = sin(q.y*1.59 + slow*.82 + t*.84);
  float bent = sin(q.x*1.38 + q.y*.494 - t*.78 + chop*.57);
  float swell = sin(q.y*.777 + .77*slow + .78*bent + t*.31);
  vec2 bands = vec2(4.61*q.y + .83*sin(1.69*q.x + t*.68 + slow) + t*1.81,
                    8.85*q.y - 1.28*q.x + 1.17*bent - t*1.33);
  float crest = sin(bands.x)*.55 + sin(bands.y)*.45;
  float field = (chop*.26 + bent*.24 + slow*.15 + swell*.35);
  float wide = 1.0-smoothstep(.18, 1.3, size);
  float near = 1.0-smoothstep(.064, .42, size);
  float density = (.5 + .5*field);
  base += wide * (vec3(.024,.073,.062) * field + vec3(.006,.03,.018)*step(.66, density));
  base += vec3(.004,.018,.014) * crest * near;
  float foam = smoothstep(.91, .998, crest) * smoothstep(.06,.65,field)*near;
  float longCrest = sin(2.55*q.y + .5*bent + .65*slow + t*.87);
  float mirror = smoothstep(.96,1.,longCrest)*smoothstep(.41,.9,field)*wide;
  base = mix(base, vec3(.87,1.,.98), foam*.76 + mirror*.30);
  // The underlying paint carries contact shadows from boats, bridges
  // and the Merlion. Preserve these even at the brightest crests.
  return base * clamp(colour.g * 1.47, .34, 1.08);
}
`

export class WindWater {
  private tide = new T.Vector4(0, 0, 1, 0)
  update(x: number, z: number, d: number, time: number) {
    this.tide.set(x, z, 1 / Math.max(2.3, d), time)
  }
  use(mat: T.Material, inland: boolean) {
    const key = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => key + (inland ? '-reservoir' : '-strait')
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.tide = { value: this.tide }
      shader.vertexShader =
        'varying vec3 waterPoint;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nwaterPoint = (modelMatrix * vec4(transformed,1.)).xyz;',
        )
      shader.fragmentShader =
        main +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          // Vegetation and water share one draw on the island surface.
          (inland ? 'if (vColor.b > vColor.r + .35)' : 'if (tide.z > .022)') +
            ' { outgoingLight = ripples(outgoingLight); }\n#include <opaque_fragment>',
        )
    }
  }
}
