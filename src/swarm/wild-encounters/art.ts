import * as T from 'three'
import { Art, gem, mat } from '../../art'
import { Body } from '../../coachwork'
import { macRitchieStart } from '../../forest'
import type { Game } from '../../game'
import { restSpot, tree } from './encounters'

// The forked limb meets the existing 16 m trunk, not the path centre.
function bough() {
  const a = new Body()
  a.tube([13.9, 1.36, 7], [11, 2.24, 5.1], 0.24, 0x734029, 7)
  a.tube([11.2, 2.18, 5.23], [8.24, 2.16, 3.42], 0.15, 0x985432, 7, true)
  a.tube([10.7, 2.19, 4.97], [9.45, 2.96, 5.3], 0.087, 0x79412b)
  a.tube([8.59, 2.16, 3.61], [7.63, 2.05, 3.56], 0.07, 0x78442d)
  for (const [x, y, z] of [[9.45, 3, 5.3], [7.63, 2.05, 3.56], [11.6, 2.24, 5.65]]) {
    for (let j = 0; j < 6; j++) {
      const angle = j * 2.4
      a.add(gem, [0x206849, 0x76ba32, 0xb9da42][j % 3], x + 0.31 * Math.cos(angle),
        y + j * 0.028, z - 0.31 * Math.sin(angle), 0.92, 0.14, 0.38, angle, -0.25 + j * 0.11)
    }
  }
  const mesh = new T.Mesh(a.geo(), mat)
  mesh.position.set(macRitchieStart.x, 0, macRitchieStart.z)
  mesh.rotation.y = Math.PI / 2 - macRitchieStart.yaw
  return mesh
}

function glint() {
  const a = new Art()
  for (let j = 0; j < 3; j++) {
    const yaw = j * Math.PI * 2 / 3
    for (const pitch of [0, Math.PI / 2])
      a.add(gem, pitch ? 0xffde38 : 0xfffaab, 0.29 * Math.cos(yaw), 0.25 + j * 0.12,
        0.29 * Math.sin(yaw), 0.095, pitch ? 0.23 : 0.35, 0.095, yaw, pitch)
  }
  return new T.Mesh(a.geo(), new T.MeshBasicMaterial({ vertexColors: true }))
}

function leash() {
  const a = new Body()
  a.tube([0, 0, 0], [0, -0.07, 0.5], 0.028, 0x123d68)
  a.tube([0, -0.07, 0.5], [0, 0, 1], 0.028, 0x087290)
  a.add(gem, 0xffbe35, 0, 0, 0, 0.09)
  return new T.Mesh(a.geo(), mat)
}

function dapple() {
  const a = new Art()
  for (let j = 0; j < 9; j++) {
    const angle = j * 2.4
    a.add(gem, 0x254d51, 0.43 * Math.cos(angle), 0, 0.26 * Math.sin(angle), 0.95, 0.004, 0.64, angle)
  }
  return new T.Mesh(a.geo(), new T.MeshBasicMaterial({ vertexColors: true, transparent: true,
    opacity: 0.16, depthWrite: false, side: T.FrontSide }))
}

// Like actor poses, bake these small meshes only on first sight. Hand
// and collar must both survive actor culling before we draw the lead.
export class WildlifeArt {
  private branch?: T.Mesh
  private sparks?: T.Mesh
  private lead?: T.Mesh
  private shade?: T.Mesh
  private end = new T.Vector3()
  constructor(private root: T.Group) {}

  draw(g: Game, showDog: boolean, showWalker: boolean) {
    const { fruit, cat, dog, walker } = g.wild
    if (this.branch) this.branch.visible = false
    if (this.sparks) this.sparks.visible = false
    if (this.lead) this.lead.visible = false
    if (this.shade) this.shade.visible = false
    if (fruit && !g.taken.has(tree)) {
      if (!this.branch) this.root.add(this.branch = bough())
      this.branch.visible = true
      if (!g.taken.has(fruit.id) && Math.hypot(g.x - fruit.x, g.z - fruit.z) < 15) {
        if (!this.sparks) this.root.add(this.sparks = glint())
        this.sparks.visible = true
        this.sparks.position.set(fruit.x, 0.04 + (fruit.lift ?? 0), fruit.z)
        this.sparks.rotation.y = g.streetTime * 3
        this.sparks.scale.setScalar(Math.min(2.6, 0.52 + 0.59 * g.d) + 0.22 * Math.sin(g.streetTime * 9))
      }
    }
    if (cat && !this.shade) {
      this.root.add(this.shade = dapple())
      const p = { x: 0, z: 0, yaw: 0 }
      restSpot(cat.motion!.path, 1, p)
      this.shade.position.set(p.x, 0.041, p.z)
    }
    if (this.shade) this.shade.visible = !!cat
    if (!showDog || !showWalker || !walker || !dog) return
    if (!this.lead) this.root.add(this.lead = leash())
    const { sin, cos, PI } = Math
    const side = Math.sign((dog.x - walker.x) * sin(walker.yaw) + (dog.z - walker.z) * cos(walker.yaw))
    const swing = sin(Math.round(walker.motion!.phase * 8 / PI) * PI / 8) * side
    const reach = side > 0 ? 0.03 : 0.03 - 0.155 * swing
    this.end.set(reach, 0.41, side * 0.196).multiplyScalar(walker.s)
      .applyAxisAngle(T.Object3D.DEFAULT_UP, walker.yaw)
    this.end.x += walker.x
    this.end.y += 0.086
    this.end.z += walker.z
    this.lead.position.set(dog.x + 0.14 * cos(dog.yaw), 0.315, dog.z - 0.14 * sin(dog.yaw))
    this.lead.lookAt(this.end)
    this.lead.scale.z = this.lead.position.distanceTo(this.end)
    this.lead.visible = true
  }
}
