import * as T from 'three'
import { mat } from './art'
import { Batch } from './landmarks'
import { flyerPlan as f, flyerYaw, flyerLift } from './flyer-plan'
import { flyerBase, freightDeck, rimModel, podModel } from './flyer-model'
import type { Game } from './game'

function part(name: string, make: (b: Batch) => void) {
  const b = new Batch()
  make(b)
  return b.build(name).children[0] as T.Mesh
}
// Three near draws. Geometry stays resident and the cabins share a
// translation buffer so their floors stay horizontal throughout a turn.
export class Flyer {
  readonly assembly = new T.Group()
  private lift?: T.Mesh
  readonly wheel = new T.Group()
  readonly rim: T.Mesh
  readonly pods: T.InstancedMesh
  private readonly miniature: T.Object3D
  private readonly initial = Array.from({ length: f.capsules }, (_, i) => {
    const a = (i * Math.PI * 2) / f.capsules
    return [f.cabin * Math.cos(a), f.cabin * Math.sin(a)]
  })
  private previous = NaN
  constructor(readonly root: T.Group) {
    this.miniature = root.getObjectByName('Flyer miniature')!
    const tower = part('Marina Promenade terminal', flyerBase)
    this.rim = part('Observation wheel', rimModel)
    const pod = part('Flyer capsule', podModel)
    const pods = (this.pods = new T.InstancedMesh(pod.geometry, pod.material, f.capsules))
    pods.name = 'Singapore Flyer capsules'
    pods.castShadow = pods.receiveShadow = true
    pods.instanceMatrix.setUsage(T.DynamicDrawUsage)
    pods.boundingSphere = new T.Sphere(new T.Vector3(), f.outer + 4)
    this.wheel.position.y = f.hub
    this.wheel.rotation.y = flyerYaw
    this.wheel.add(this.rim, pods)
    this.assembly.add(tower, this.wheel)
    this.assembly.name = 'Singapore Flyer on Marina Promenade'
    root.add(this.assembly)
    this.turn(0)
  }
  turn(time: number) {
    if (time === this.previous) return
    this.previous = time
    const angle = ((time % f.period) * Math.PI * 2) / f.period
    this.rim.rotation.z = angle
    // Only the XY translation changes. Retain the identity basis of
    // each instance so the pods stay upright at every bearing.
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const transforms = this.pods.instanceMatrix
    for (let i = 0; i < f.capsules; i++) {
      const x = this.initial[i][0],
        y = this.initial[i][1]
      transforms.array[i * 16 + 12] = c * x - s * y
      transforms.array[i * 16 + 13] = s * x + c * y
    }
    transforms.needsUpdate = true
  }
  update(g: Game, range: number) {
    const near = range < 900 && g.visual < 204
    this.assembly.visible = near
    this.miniature.visible = !near
    if (near) {
      this.turn(g.streetTime)
      const rise = g.roof > 0.064 ? flyerLift(g.x, g.z, g.d, g.roof, 0) : 0
      if (rise && !this.lift) {
        this.lift = part('Garden lift', freightDeck)
        this.assembly.add(this.lift)
      }
      if (this.lift) {
        this.lift.visible = !!rise
        this.lift.position.y = rise
      }
    }
  }
}
export function flyerCopy(root: T.Group) {
  const out = new T.Group()
  const mesh = root.getObjectByName('Flyer miniature')!.clone() as T.Mesh
  // Do not inherit a live sightline cut from a distant, visited site.
  mesh.material = mat
  mesh.visible = true
  out.add(mesh)
  return out
}
