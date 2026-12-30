import * as T from 'three'
import { Art } from './art'
import { mulberry } from './geo'

// High cumulus heads, a flatter shadow shelf and small scudding fragments.
// Treat these as part of the skybox so they never intersect the city even
// when the far plane changes from a few streets to the entire island.
export function tradeWinds() {
  const sky = new T.Group()
  const sun = new T.Vector3(0.87, 0.254, -0.41).normalize()
  const dome = new T.Mesh(
    new T.SphereGeometry(0.94, 20, 12),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sunDirection: { value: sun } },
      vertexShader: `
        varying vec3 ray;
        void main(){
          ray = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec3 ray;
        uniform vec3 sunDirection;
        void main(){
          vec3 v=normalize(ray);
          float y=v.y;
          vec3 air=mix(vec3(.69,.883,.984),vec3(.22,.717,1.),smoothstep(-.08,.205,y));
          air=mix(air,vec3(.061,.394,.873),smoothstep(.12,.9,y));
          float r=length(sunDirection-v);
          float a=atan(v.y-sunDirection.y,dot(v,vec3(.426,0.,.904)));
          float rayGlow=pow(max(0.,cos(a*11.+sin(a*7.))),8.);
          air+=vec3(.66,.38,.145)*(.4*exp(-4.2*r)+.073*rayGlow*exp(-5.*r));
          air=mix(air,vec3(1.,.956,.683),.66*exp(-10.*r));
          air=mix(air,vec3(1.,.98,.766),.28*(1.-smoothstep(.082,.086,r)));
          air=mix(air,vec3(1.,1.,.92),1.-smoothstep(.054,.056,r));
          gl_FragColor=vec4(air,1.);
        }`,
    }),
  )
  dome.name = 'Morning sun'
  dome.renderOrder = -13
  sky.add(dome)
  const random = mulberry(716)
  const puff = new T.IcosahedronGeometry(0.5, 1)
  const smaller = new T.IcosahedronGeometry(0.5, 0)
  // A low, cool underside and warm sunlit edges give the clouds a clear
  // silhouette independent of the mesh's orientation to the street light.
  for (const geo of [puff, smaller]) {
    const colors: number[] = []
    const p = geo.attributes.position
    for (let j = 0; j < p.count; j++) {
      const y = p.getY(j)
      const rgb = new T.Color(y < -0.23 ? 0xa9d1f6 : y < -0.028 ? 0xddefff : y < 0.16 ? 0xfffdf1 : 0xfffffa)
      colors.push(rgb.r, rgb.g, rgb.b)
      if (y < -0.19) p.setY(j, -0.19 + (y + 0.19) * 0.44)
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  }
  const material = new T.MeshBasicMaterial({ fog: false, vertexColors: true })
  for (let layer = 0; layer < 3; layer++) {
    // Contiguous banks have independent bounds. Cull banks behind
    // the lens without changing the silhouettes of individual clouds.
    const strata = Array.from({ length: 8 }, () => new Art())
    const bank = new T.Group()
    const n = [28, 14, 10][layer]
    for (let i = 0; i < n; i++) {
      const angle = ((i + 0.8 * random() + layer * 0.48) * Math.PI * 2) / n
      const a = strata[Math.floor((angle * 4) / Math.PI) % 8]
      const r = [0.716, 0.615, 0.53][layer]
      const c = Math.cos(angle),
        s = Math.sin(angle),
        base =
          layer === 0
            ? -0.012 + random() * 0.058
            : layer === 1
              ? 0.052 + random() * 0.073
              : 0.15 + random() * 0.25
      const scale = (layer === 0 ? 0.62 : layer === 1 ? 1 : 0.64) * (0.64 + 0.84 * random())
      if (c > 0.59 && s < -0.13 && layer === 1 && base > 0.087) continue
      const wide = (0.105 + random() * 0.183) * scale
      function tuft(offset: number, y: number, w: number, h: number, depth: number, flat = false) {
        a.add(
          flat ? smaller : puff,
          layer === 0 ? 0xe3f5ff : 0xffffff,
          c * r - s * offset,
          base + y,
          s * r + c * offset,
          depth,
          h,
          w,
          -angle,
        )
      }
      tuft(0, 0, wide * 0.94, scale * 0.034, scale * 0.049)
      const left = random() * 0.28 - 0.14
      for (let k = 0; k < 8; k++) {
        const pos = (k / 7 - 0.5) * 0.89 + random() * 0.04
        const peak = Math.max(0, 1 - Math.abs(pos - left) * 1.8)
        const h = scale * (0.021 + (0.046 + random() * 0.079) * peak ** 1.73)
        tuft(pos * wide, h * 0.292, wide * (0.14 + random() * 0.235), h, scale * (0.03 + 0.045 * peak))
      }
      for (let k = 0; k < 4; k++) {
        const f = random() > 0.5 ? -1 : 1
        tuft(
          f * wide * (0.46 + random() * 0.35),
          random() * 0.044 * scale - 0.005,
          wide * (0.042 + random() * 0.131),
          (0.006 + random() * 0.019) * scale,
          0.021,
          true,
        )
      }
    }
    bank.name = 'Cumulus ' + layer
    for (const a of strata) {
      if (!a.i.length) continue
      const mesh = new T.Mesh(a.geo(), material)
      mesh.name = bank.name
      mesh.renderOrder = -12 + layer
      bank.add(mesh)
    }
    sky.add(bank)
  }
  smaller.dispose()
  puff.dispose()
  return sky
}
