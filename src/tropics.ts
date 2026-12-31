import * as T from 'three'
import { cloudParade } from './swarm/cloud-parade'

// The painted sun and air, with three banks of cloud in front.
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
  sky.add(...cloudParade())
  return sky
}
