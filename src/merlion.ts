import * as T from 'three'
import { load } from './map-loader'
import { streamEnd } from './merlion-jet'
import { Spout, stone } from './swarm/merlion-water'
import type { Game } from './game'

export type LionData = { p: number[]; c: number[]; i: number[] }

// Decimated sculpture from Fly Around SG (MIT). The water, animation,
// game contacts and pedestal are separate from the sculpted mesh.
export function sculpture(data: LionData) {
  if (
    !data?.p?.length ||
    !data.i?.length ||
    data.p.length % 3 ||
    data.p.length !== data.c?.length ||
    data.i.length % 3 ||
    data.i.some((i) => !Number.isInteger(i) || i < 0 || i * 3 >= data.p.length) ||
    !data.p.every(Number.isFinite)
  )
    throw new Error('Incomplete Merlion mesh')
  const g = new T.BufferGeometry()
  const p = new T.Float32BufferAttribute(data.p, 3)
  for (let i = 0; i < p.count; i++)
    p.setXYZ(i, p.getX(i) * 0.001, 1.18 + p.getY(i) * 0.001, p.getZ(i) * 0.001)
  g.setAttribute('position', p)
  g.setAttribute('color', new T.Uint8BufferAttribute(data.c, 3, true))
  g.setIndex(data.i)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

// All state belongs to this one world. A street jump always has a usable
// model, including slow connections or a missing optional geometry pack.
export class MerlionPark {
  fountain?: Spout
  ready?: Promise<void>
  detail?: T.Mesh
  private coarse?: T.Mesh
  private base?: T.Mesh
  constructor(readonly root: T.Group) {}
  private load() {
    this.ready = load<LionData>('merlion')
      .then((data) => {
        const m = new T.Mesh(sculpture(data), stone)
        m.name = 'Merlion sculpture'
        m.receiveShadow = m.castShadow = true
        m.visible = false
        this.detail = m
        this.root.add(m)
      })
      .catch(() => {
        /* Keep the small statue. */
      })
  }
  update(g: Game, range: number) {
    if (g.taken.has('LMerlion')) {
      this.fountain?.dispose()
      this.fountain = undefined
      return
    }
    if (!this.root.visible) return
    if (!this.coarse) {
      this.coarse = this.root.getObjectByName('Merlion miniature') as T.Mesh
      this.base = this.root.getObjectByName('Merlion mosaic') as T.Mesh
    }
    if (!this.ready && range < 470 && g.visual < 50) this.load()
    // Keep the sculpture visible as the player crosses its 34.4 m pickup
    // gate. Swap to the miniature on the shell after actual contact.
    const near = !!this.detail && range < 186 && g.visual < 50
    if (this.detail) this.detail.visible = near
    this.coarse.visible = !near
    this.base!.visible = near
    const spray = range < 285 && g.visual < 58
    if (spray && !this.fountain) {
      this.fountain = new Spout()
      this.root.add(this.fountain.root)
    }
    if (this.fountain) {
      this.fountain.root.visible = spray
      if (spray) this.fountain.update(g, streamEnd(g))
    }
  }
}

// The gallery can show the sculpture. A rotating pickup only needs the
// small model. Neither should clone the live fountain or its GPU buffers.
export function lionCopy(root: T.Group, detailed = false) {
  const copy = new T.Group()
  const statue = detailed && root.getObjectByName('Merlion sculpture')
  const parts = statue
    ? [root.getObjectByName('Merlion mosaic')!, statue]
    : [root.getObjectByName('Merlion miniature')!]
  for (const source of parts) {
    const part = source.clone()
    part.visible = true
    copy.add(part)
  }
  return copy
}
