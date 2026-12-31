import * as T from 'three'

// Singapore Strait and the inland water polygons meet in a number of
// places. Sample the same field in survey coordinates on both sides. A
// single per-view uniform moves the ripples, including when paused for a
// photo. Nothing is read back from the framebuffer.
const main = `
uniform vec4 tide;
uniform float moonlit;
uniform vec4 shine;
uniform vec4 harbour;
varying vec3 waterPoint;

// Project a light onto the viewing plane at the water's surface. Breaking
// this footprint along the view ray makes horizontal slivers that stay with
// each tower as the camera turns, including at oblique angles.
float glint(vec2 s, vec2 corner, float width, float height, float wobble){
  vec2 d = corner - waterPoint.xz;
  float behind = dot(d,s);
  float dist = length(cameraPosition.xz - waterPoint.xz);
  float upto = min(height*5., height * max(.14,dist / max(cameraPosition.y,1.)));
  float across = dot(d,vec2(s.y, -s.x));
  float r=abs(across + wobble * (.11*behind + width*.4)) / (width + .035*max(0.,behind));
  return smoothstep(-2.,5.,behind) * (1.-smoothstep(.17,1.,r)) * (1.-smoothstep(upto*.33,upto,behind));
}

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
  if(moonlit > .5) {
    // Reflected pools are broken into short strips by the wave field.
    vec2 sight = normalize(cameraPosition.xz-p + vec2(.0001));
    // As the crests get subpixel, keep the glow and drop aliased stripes.
    float glare = pow(max(0.,dot(sight,vec2(-.784,.620))),19.);
    float shimmer = smoothstep(.58,.98,field*.49+.5*longCrest);
    vec3 glow = mix(vec3(.032,.35,.55), vec3(.99,.66,.33), smoothstep(.45,.92,slow));
    base = mix(vec3(.012,.121,.23),vec3(.009,.033,.121),farSide)
        + vec3(.014,.042,.075)*field*wide + glow*(.22+.76*glare)*shimmer*wide
        + vec3(.45,.79,1.)*(foam*.8 + mirror*.44 + glare*mix(.024,max(field,0.)*.37,wide));
    // Nothing outside Marina Bay pays for the local reflection field.
    if (max(abs(p.x),abs(p.y)) < 760.) {
      float depth = dot(p - cameraPosition.xz, -sight);
      float k = depth / max(34., cameraPosition.y);
      float stripes = sin(2.76*depth/(1.+.11*k)+swell+t*.87);
      float broken = smoothstep(.03,.76,stripes*.55 + chop*.27 + field*.54);
      float wobble = swell*.65 + chop*.37;
      vec3 hotel = glint(-sight,vec2(444.,243.),48.,196.,wobble)*vec3(.51,.77,1.)
        + glint(-sight,vec2(499.,145.),50.,201.,wobble)*vec3(.97,.65,.38)
        + glint(-sight,vec2(537.,56.),46.,201.,wobble)*vec3(.46,.63,1.);
      vec3 bay = hotel*shine.x
        + glint(-sight,vec2(353.,-121.),57.,68.,wobble)*vec3(.37,.77,1.2)*shine.y
        + glint(-sight,vec2(-70.,-530.),98.,62.,wobble)*vec3(1.,.54,.17)*shine.z
        + glint(-sight,vec2(-326.,-134.),74.,43.,wobble)*vec3(1.,.59,.19)*shine.w;
      bay += glint(-sight,vec2(-387.,-98.),58.,170.,wobble)*vec3(1.,.55,.3)*harbour.x
        + glint(-sight,vec2(-443.,195.),79.,220.,wobble)*vec3(.4,.59,1.)*harbour.y
        + glint(-sight,vec2(-370.,300.),69.,161.,wobble)*vec3(.83,.63,.44)*harbour.z
        + glint(-sight,vec2(793.,-488.),55.,139.,wobble)*vec3(.97,.28,.46)*harbour.w;
      base += bay*mix(.24,.12+.34*broken+.28*broken*broken+.14*field,wide);
    }
  }
  return base * clamp(colour.g * 1.47, .34, 1.08);
}
`

export class WindWater {
  readonly night = { value: 0 }
  readonly harbour = { value: new T.Vector4(0,0,0,0) }
  readonly shine = { value: new T.Vector4(0,0,0,0) }
  private tide = new T.Vector4(0, 0, 1, 0)
  update(x: number, z: number, d: number, time: number) {
    this.tide.set(x, z, 1 / Math.max(2.3, d), time)
  }
  use(mat: T.Material, inland: boolean) {
    mat.userData.waterField = inland ? 1 : 2
    const key = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => key + (inland ? '-reservoir' : '-strait')
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.moonlit = this.night
      shader.uniforms.harbour = this.harbour
      shader.uniforms.shine = this.shine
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
          // Inland polygons share a draw with vegetation. On the strait,
          // blend to the painted highlights just before the existing cutoff.
          (inland
            ? 'if (vColor.b > vColor.r + .35) outgoingLight = ripples(outgoingLight);'
            : `
            float limit = moonlit > .5 ? .005 : .022;
            if (tide.z > limit)
              outgoingLight = mix(outgoingLight, ripples(outgoingLight), smoothstep(limit, limit * 1.375, tide.z));
          `) + '\n#include <opaque_fragment>',
        )
    }
  }
}
