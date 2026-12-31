import * as T from 'three'

// Buildings stay put when the camera passes behind a facade. On a GPU
// cut a feathered sightline only through fragments between eye and fruit.
// A wall behind the durian or below its contact patch stays opaque.
const originals = new WeakMap<T.Material, T.Material>()
export class Sightline {
  private focus = new T.Vector4(0, 0, 0, 0)
  private materials = new WeakMap<T.Material, T.Material>()
  private visited = new WeakSet<T.Object3D>()
  update(cam: T.PerspectiveCamera, centre: T.Vector3, diameter: number) {
    cam.updateMatrixWorld()
    this.focus.set(centre.x, centre.y, centre.z, 1).applyMatrix4(cam.matrixWorldInverse)
    this.focus.w = diameter
  }
  restore(root: T.Object3D) {
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const material = originals.get(o.material)
      if (material) o.material = material
    })
  }
  use(root: T.Object3D) {
    if (this.visited.has(root)) return
    this.visited.add(root)
    root.traverse((o) => {
      if (!(o instanceof T.Mesh) || Array.isArray(o.material)) return
      const original = o.material as T.Material
      let cut = this.materials.get(original)
      if (!cut) {
        // Never alter a material shared with a pickup or the player.
        cut = original.clone()
        cut.userData.durianEye = this.focus
        if (original.userData.windowLights) cut.userData.windowLights = original.userData.windowLights
        const key = original.customProgramCacheKey()
        cut.customProgramCacheKey = () => key + '-sightline'
        cut.onBeforeCompile = (shader, renderer) => {
          original.onBeforeCompile(shader, renderer)
          shader.uniforms.rollCentre = { value: this.focus }
          shader.vertexShader =
            'varying vec3 posInView;\n' +
            shader.vertexShader.replace(
              '#include <project_vertex>',
              '#include <project_vertex>\nposInView=mvPosition.xyz;',
            )
          shader.fragmentShader =
            'uniform vec4 rollCentre;varying vec3 posInView;\n' +
            shader.fragmentShader.replace(
              '#include <clipping_planes_fragment>',
              `
            #include <clipping_planes_fragment>
            if(rollCentre.w>0. && posInView.z>rollCentre.z+.025*rollCentre.w) {
              float depth=posInView.z/rollCentre.z;
              vec2 off=(posInView.xy-rollCentre.xy*depth)/(rollCentre.w*max(.001,depth));
              float radius=length(off*vec2(1.,.94));
              float edge=.63 + .12*(1.-depth) + .33*(1.-smoothstep(.04,.3,depth));
              // A fixed screen-door fringe avoids sorting any transparent
              // faces and keeps the depth buffer correct through two walls.
              if(radius<edge+.135) {
                float cell=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00583))));
                if(cell>smoothstep(edge,edge+.135,radius)||radius<edge)discard;
              }
            }
          `,
            )
        }
        originals.set(cut, original)
        this.materials.set(original, cut)
        this.materials.set(cut, cut)
      }
      o.material = cut
    })
  }
}
