import * as T from 'three'
import type { Game } from '../game'
import type { View } from '../view'
import type { Sightline } from '../sightline'
import { BayLights } from './bay-lights'
import { LampGlow } from './streets'
import { haze, nightSky } from './sky'
import { setSkylineLighting } from './windows'
import { hallLocal } from '../market'
import { smooth } from '../geo'
import { CanopyLight, groveId } from '../swarm/canopy-light'

// This operates on each View's *own* illumination and terrain. Materials
// shared with the gallery, collectibles, and other play spaces stay intact.
export class AfterDark {
  readonly sky = nightSky()
  readonly street = new LampGlow()
  readonly bay: BayLights
  private weekend?: import('./weekend').RaceWeekend
  private requested = false
  readonly canopy: CanopyLight
  private active = false
  private cloud: T.MeshBasicMaterial
  private indoor = -1
  private readonly dayFog = new T.Color()
  private readonly nightSea = new T.Color(0x123558)
  private readonly hidden = (name: string) => {
    const id = 'L' + name
    return this.v.game.taken.has(id) || !this.v.map.specials.get(id)?.visible
  }
  constructor(
    private v: View,
    private fill: T.HemisphereLight,
    sightline: Sightline,
  ) {
    const clouds = v.sky.children[1] as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
    this.cloud = clouds.material
    this.sky.visible = false
    v.sky.add(this.sky)
    this.bay = new BayLights(
      (name) => v.map.specials.get('L' + name),
      (mesh) => sightline.use(mesh),
    )
    this.canopy = new CanopyLight((mesh) => sightline.use(mesh))
    v.scene.add(this.street.root, this.bay.root, this.canopy.root)
    this.bay.root.visible = this.street.root.visible = false
  }

  update(g: Game, finale: number) {
    const { v, fill } = this
    const { map, camera, scene, sunlight, sky } = v
    if (!g.night && !this.active) return
    if (g.night !== this.active) {
      this.active = g.night
      this.indoor = -1
      if (this.active) this.dayFog.copy(v.fog.color)
      this.sky.visible = this.active
      sky.children[0].visible = !this.active
      this.cloud.color.setHex(this.active ? 0x344878 : 0xffffff)
      if (this.active) v.fog.color.setHex(haze)
      else v.fog.color.copy(this.dayFog)
      scene.userData.night = this.active
      g.trail.night.value = +this.active
      map.strait.wind.night.value = +this.active
      map.seaPlane.material.color.setHex(this.active ? 0x5575a5 : 0xffffff)
      if (v.wake) v.wake.surface.mesh.material.color.setHex(this.active ? 0x538fca : 0xffffff)
      v.setFruitLighting(this.active)
      if (!this.active) {
        this.weekend?.hide()
        sunlight.color.setHex(0xfff1d2)
        sunlight.intensity = 2
        fill.color.setHex(0xfffaff)
        fill.groundColor.setHex(0xc4d8ff)
        fill.intensity = 1.93 + finale * 0.34
        this.bay.root.visible = this.street.root.visible = false
        scene.userData.litInterior = 0
      }
    }
    map.central.lightOffices(this.active)
    setSkylineLighting(map.horizon.material, this.active)
    this.canopy.update(g, camera, map.specials.get(groveId))
    if (!this.active) return
    // The market stays warmly lit even at night. Fade the ceiling lights
    // out as the player leaves the open side of the upstairs hall.
    const interior = g.indoors ? 1 - smooth(30, 47, hallLocal(g.x, g.z).u) : 0
    if (this.indoor !== interior) {
      fill.color.setHex(0xa7bcff).lerp(warm, interior)
      fill.groundColor.setHex(0x9363af).lerp(warmFloor, interior)
      sunlight.color.setHex(0xa6cfff).lerp(warm, interior)
      sunlight.intensity = 0.86 + interior * 0.65
      scene.userData.litInterior = interior
      v.setFruitLighting(true, interior)
      this.indoor = interior
    }
    fill.intensity = 0.56 + interior * 1.05 + finale * 0.29
    if (scene.background !== null && g.sea && !g.won) scene.background = this.nightSea
    this.street.root.visible = !g.sea && !g.indoors && !g.cableRide
    if (this.street.root.visible) this.street.update(map, camera, g.visual)
    this.bay.root.visible = !g.won && !g.cableRide && !g.indoors && !g.sea
    if (this.weekend) this.weekend.update(g, map, camera)
    else if (
      this.bay.root.visible &&
      !this.requested &&
      g.visual <= 36 &&
      Math.abs(g.x - 930) <= 240 &&
      Math.abs(g.z + 730) <= 334
    ) {
      // Defer the course data until a night visitor approaches the pits.
      this.requested = true
      void import('./weekend')
        .then(({ RaceWeekend }) => {
          this.weekend = new RaceWeekend(scene)
        })
        .catch(() => {
          /* Scenery is optional if the connection drops. */
        })
    }
    if (this.bay.root.visible) {
      this.bay.update(camera, g.streetTime, this.hidden, g.steady)
      map.strait.wind.harbour.value.set(
        +!g.taken.buildings[74438],
        +!g.taken.buildings[74464],
        +!g.taken.buildings[74466],
        +!this.hidden('Singapore Flyer'),
      )
      map.strait.wind.shine.value.set(
        +!this.hidden('Marina Bay Sands'),
        +!this.hidden('ArtScience Museum'),
        +!this.hidden('Esplanade'),
        +!this.hidden('The Fullerton Hotel'),
      )
    }
  }
}
const warm = new T.Color(0xffe1a1),
  warmFloor = new T.Color(0xd1a0bd)
