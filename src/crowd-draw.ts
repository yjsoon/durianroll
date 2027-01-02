import * as T from 'three'
import { mat } from './art'
import { walkerPose } from './crowd'

// Six characters in four outfits at four steps make 96 distant walkers, and a
// busy street shows most of them at once. Keep every pose in one texture and
// let the vertex shader look its walker up, so the whole crowd is one draw.
const styles = 6,
  outfits = 4,
  steps = 4
const width = 1024
export const crowdLimit = 512

const shader = `
attribute float walker;
uniform highp sampler2D walkerShape;
uniform lowp sampler2D walkerNormal;
ivec2 walkerTexel() {
  int i = int(walker) + gl_VertexID;
  return ivec2(i % ${width}, i / ${width});
}
`
export class CrowdDraw {
  readonly mesh: T.InstancedMesh
  private readonly walker = new T.InstancedBufferAttribute(new Float32Array(crowdLimit), 1)
  private readonly size: number
  constructor() {
    const poses: T.BufferGeometry[] = []
    for (let style = 0; style < styles; style++)
      for (let outfit = 0; outfit < outfits; outfit++)
        for (let step = 0; step < steps; step++) poses.push(walkerPose(style, step, true, outfit))
    this.size = Math.max(...poses.map((g) => g.index!.count))
    const height = Math.ceil((this.size * poses.length) / width)
    // Position in metres, then the colour's square roots as one 24-bit number.
    const shape = new Float32Array(width * height * 4),
      facing = new Int8Array(width * height * 4)
    poses.forEach((g, n) => {
      const { position: p, normal, color: c } = g.attributes
      const byte = (v: number) => Math.round(Math.sqrt(v) * 255)
      for (let i = 0; i < g.index!.count; i++) {
        const v = g.index!.getX(i),
          at = (n * this.size + i) * 4
        shape.set([p.getX(v), p.getY(v), p.getZ(v)], at)
        shape[at + 3] = byte(c.getX(v)) * 65536 + byte(c.getY(v)) * 256 + byte(c.getZ(v))
        facing.set([normal.getX(v) * 127, normal.getY(v) * 127, normal.getZ(v) * 127], at)
      }
    })
    const walkerShape = new T.DataTexture(shape, width, height, T.RGBAFormat, T.FloatType)
    const walkerNormal = new T.DataTexture(facing, width, height, T.RGBAFormat, T.ByteType)
    walkerNormal.internalFormat = 'RGBA8_SNORM'
    walkerShape.needsUpdate = walkerNormal.needsUpdate = true
    const material = mat.clone()
    material.customProgramCacheKey = () => 'crowd-v1'
    material.onBeforeCompile = (program) => {
      Object.assign(program.uniforms, { walkerShape: { value: walkerShape }, walkerNormal: { value: walkerNormal } })
      program.vertexShader =
        shader +
        program.vertexShader
          .replace(
            '#include <color_vertex>',
            `#include <color_vertex>
            int walkerInk = int(texelFetch(walkerShape, walkerTexel(), 0).w);
            vColor.rgb = vec3(walkerInk >> 16, (walkerInk >> 8) & 255, walkerInk & 255) / 255.;
            vColor.rgb *= vColor.rgb;`,
          )
          .replace(
            '#include <beginnormal_vertex>',
            '#include <beginnormal_vertex>\nobjectNormal = texelFetch(walkerNormal, walkerTexel(), 0).xyz;',
          )
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\ntransformed = texelFetch(walkerShape, walkerTexel(), 0).xyz;',
          )
    }
    // Three needs these attributes to count vertices and pick its shader.
    const geometry = new T.BufferGeometry()
    for (const name of ['position', 'normal', 'color'])
      geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(this.size * 3), 3))
    geometry.setAttribute('walker', this.walker.setUsage(T.DynamicDrawUsage))
    this.mesh = new T.InstancedMesh(geometry, material, crowdLimit)
    this.mesh.name = 'Distant walkers'
    this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
    this.mesh.count = 0
    this.mesh.visible = false
  }
  pose(slot: number, style: number, outfit: number, step: number) {
    this.walker.setX(slot, ((style * outfits + outfit) * steps + step) * this.size)
  }
  upload() {
    if (!this.mesh.count) return
    this.walker.clearUpdateRanges()
    this.walker.addUpdateRange(0, this.mesh.count)
    this.walker.needsUpdate = true
  }
}
