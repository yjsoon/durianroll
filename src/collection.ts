import * as T from 'three'
import { LiteRenderer } from './lite'
import { signMaterial, postHeight } from './signs'
import { mat } from './art'
import { durian } from './durian'
import { specs, model, bus } from './props'
import { souvenir } from './finale'
import { format, type Game, type Item } from './game'
import { clamp } from './geo'
import type { IslandMap } from './map'

type Exhibit = {
  key: string
  name: string
  description: string
  measure: string
  object: () => T.Object3D
  flat?: boolean
  angle?: number
}
type Entry = { exhibit: Exhibit; known: boolean; threshold: string }

const stories: Record<number, string> = {
  0: 'A twist of paper left over from a sweet. The smallest thing in the collection.',
  1: 'A packet of tissues on a hawker table means someone has choped the seat.',
  2: 'Kopi with condensed milk, poured over ice. Peng means iced.',
  3: 'The crimped seam keeps the curried potato filling tucked inside the pastry.',
  4: 'Cold orange soda. Drop the empty can in the blue recycling bin.',
  5: 'Look for the bright pink skin and the green tips on the scales.',
  6: 'A second durian! This one is small enough to stick to the first.',
  8: 'Red plastic stools stack neatly under a kopitiam awning.',
  9: 'The neighbourhood cat knows all the shady spots.',
  10: 'Smooth-coated otters travel in family groups along Singapore’s waterways.',
  11: 'A shopping trolley for the walk home from the wet market.',
  12: 'Hawker tables come in two sizes here. The ones upstairs are a little smaller.',
  13: 'Look for shared bicycles in racks beside the footpath.',
  14: 'Alternating red and white panels keep the lunch tables in the shade.',
  15: 'The little yellow roof sign gives the game away.',
  18: 'The spreading crown of a rain tree shades both sides of a street.',
  19: 'The green double-decker has a second row of windows above the destination display.',
  22: 'Poached chicken, fragrant rice, cucumber and a spoonful of chilli.',
  23: 'Look for the two prawns and half an egg in the spicy coconut broth.',
  24: 'A cold pink drink made from rose syrup and milk.',
  25: 'Toasted bread with kaya, a coconut and egg spread, and a slice of butter.',
  26: 'A basket of bite-sized dumplings, fresh from the steamer.',
  27: 'Freshly pressed cane juice with a slice of lemon.',
  28: 'When you’re done eating, take your tray and dishes to the return station.',
  29: 'A woven bag for bringing fresh groceries home from the pasar.',
  31: 'Each level holds trays of used dishes from the lunch crowd.',
  35: 'Check the five-digit stop code above the shelter. Search for it on the map to see which services call here.',
  39: 'This octagonal STOP sign is one of several road signs you can collect. Their heights vary.',
  41: 'Railings come off in sections. Short sections are easier to pick up.',
  42: 'Four steamed rice cakes topped with fried preserved radish. Save a little sambal for the last one.',
  43: 'Coconut rice with ikan bilis, peanuts, cucumber, a fried egg and sambal.',
  44: 'Yellow noodles, prawns and slices of pork in a rich prawn broth.',
}
const locations: Record<string, string> = {
  market: 'At 30 Seng Poh Road the food centre sits upstairs, above the wet market.',
  '71': 'A curved corner and horizontal bands of windows give this three-storey block its distinctive shape.',
  '58': 'Look across Seng Poh Road for the low-rise flats of Tiong Bahru.',
  'LMarina Bay Sands': 'Three hotel towers share one long rooftop SkyPark. Now it sits on your durian.',
  'LSingapore Flyer': 'The observation wheel stands 165 metres tall on the Marina Promenade.',
  'LArtScience Museum': 'The white petals surround a central opening beside Marina Bay.',
  'LSupertree Grove': 'The tall branching structures stand in Gardens by the Bay.',
  'LFlower Dome': 'The wider of the two glass conservatories at Gardens by the Bay.',
  'LCloud Forest': 'Look at the rise of the roof. This dome is taller and steeper than its neighbour.',
  LEsplanade: 'Two domes covered in shades. Locals call them the durians.',
  'LThe Fullerton Hotel': 'This building by the Singapore River once housed the General Post Office.',
  LMerlion: 'A lion’s head, a fish’s tail and a stream of water arching over Marina Bay.',
  'LION Orchard': 'The tall residential tower above the mall is The Orchard Residences.',
  'LThe Pinnacle@Duxton': 'Two levels of skybridges link seven housing blocks.',
  'LJewel Changi Airport': 'Follow the curve of the glass dome to the opening over the Rain Vortex.',
  'LChangi Control Tower': 'The round white radome is visible above the dark band of windows.',
  'LNational Stadium': 'Look down through the opening in the stadium roof at Kallang.',
  'LSultan Mosque': 'A gold dome rises above the shophouses of Kampong Gelam.',
  'LBuddha Tooth Relic Temple': 'Turn the model to see the layered rooflines of this Chinatown temple.',
  'LSt Andrew’s Cathedral': 'A white spire beside the Padang, in the Civic District.',
  'LLau Pa Sat': 'Eight sides and a clock tower, tucked between the office towers of the CBD.',
  'LCloud Pagoda': 'Count the seven tiers of this pagoda in the Chinese Garden at Jurong Lake Gardens.',
}
export function collection(g: Game, map: IslandMap, history: Record<string, boolean>) {
  const first: Exhibit = {
    key: 'hero',
    name: 'Your durian',
    description: 'A spiky little fruit with a big appetite. The stem points up when you start.',
    measure: '60 cm at the start',
    angle: 0,
    object: () => {
      const fruit = durian()
      fruit.children[0].rotation.set(-0.14, 0, 0.033)
      return fruit
    },
  }
  const all: Entry[] = []
  const add = (
    name: string,
    size: number,
    object: Exhibit['object'],
    description: string,
    flat = false,
    angle = -0.43,
  ) => {
    const threshold = format(size * 4)
    all.push({
      known: !!history[name],
      threshold,
      exhibit: {
        name,
        key: name,
        measure: format(size) + '  ·  Collect at ' + threshold,
        object,
        description,
        flat,
        angle,
      },
    })
  }
  for (const [k, [name, size, caption]] of specs.entries()) {
    add(
      name,
      k === 39 ? postHeight(2) : size,
      () => new T.Mesh(model(k), k === 39 ? signMaterial() : mat),
      stories[k] ?? caption,
      [0, 1, 3, 22, 23, 25, 26, 28, 37, 42, 43, 44].includes(k),
      [9, 10, 13, 15, 16, 19, 21].includes(k) ? -0.57 : 0.16,
    )
  }
  for (const item of g.special) {
    add(
      item.name,
      item.s,
      () => {
        const replica = map.landmark(item.id).clone()
        replica.visible = true
        return replica
      },
      locations[item.id] ?? 'One of the local landmarks on your Singapore map.',
      false,
      item.id === '71' || item.id === '58' ? 2.08 : item.id === 'LMarina Bay Sands' ? -1.01 : -0.43,
    )
  }
  for (const item of g.islands) {
    add(
      item.name,
      item.s,
      () => souvenir({ map }, item),
      item.id === 'i0'
        ? 'Win liao lor! The whole mainland, coast to coast.'
        : 'An island souvenir cut along the mapped coastline.',
      true,
      0,
    )
  }
  const tickets: Exhibit[] = []
  for (const key of Object.keys(history)) {
    if (!key.startsWith('service/')) continue
    const [, number, ...parts] = key.split('/')
    const to = parts.join('/')
    if (!/^\d{1,3}[a-z]?$/i.test(number) || !to || to.length > 60) continue
    tickets.push({
      key,
      name: 'Bus ' + number,
      description: 'Bound for ' + to + '. The number and destination come from the route you picked up.',
      measure: '12 m  ·  Collect at 48 m',
      angle: -1.018,
      object: () => new T.Mesh(bus(number, to), mat),
    })
  }
  const found = all.filter((a) => a.known).map((a) => a.exhibit)
  return { first, all, tickets, found, open: [first, ...tickets, ...found] }
}

export function ticket(item: Item) {
  return item.route && item.dest ? 'service/' + item.route + '/' + item.dest : undefined
}

// Render the actual pickup mesh into a small canvas without allocating
// another WebGL context. The main scene stays paused and unchanged.
export class Turntable {
  private renderer = new LiteRenderer()
  private scene = new T.Scene()
  private holder = new T.Group()
  private camera = new T.PerspectiveCamera(34, 1.6, 0.05, 16)
  private pitch = 0.31
  private yaw = 0
  private radius = 1
  private pointer = -1
  private x = 0
  private y = 0
  private dirty = true
  private started = -1
  private last = 0
  private slow = false
  constructor() {
    const r = this.renderer
    r.backdrop = 0xffe4f1ca
    r.setSize(544, 340)
    this.scene.fog = new T.Fog(0xcaeee4, 10, 14)
    this.scene.add(this.holder)
    const c = r.domElement
    c.style.width = '100%'
    c.style.height = 'auto'
    c.tabIndex = 0
    c.onpointerdown = (e) => {
      c.setPointerCapture(e.pointerId)
      this.pointer = e.pointerId
      this.x = e.clientX
      this.y = e.clientY
      this.slow = false
    }
    c.onpointermove = (e) => {
      if (e.pointerId !== this.pointer) return
      this.turn((e.clientX - this.x) * 0.014, (e.clientY - this.y) * 0.008)
      this.x = e.clientX
      this.y = e.clientY
    }
    c.onlostpointercapture = () => {
      this.pointer = -1
    }
    c.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) return
      e.preventDefault()
      this.turn(
        e.code === 'ArrowLeft' ? -0.32 : e.code === 'ArrowRight' ? 0.32 : 0,
        e.code === 'ArrowUp' ? 0.18 : e.code === 'ArrowDown' ? -0.18 : 0,
      )
    }
  }
  get canvas() {
    return this.renderer.domElement
  }
  select(exhibit: Exhibit) {
    const item = exhibit.object()
    this.canvas.setAttribute('aria-label', exhibit.name + '. Drag or use the arrow keys to rotate.')
    this.holder.clear()
    this.holder.rotation.set(0, 0, 0)
    this.holder.scale.setScalar(1)
    const bounds = new T.Box3().setFromObject(item, true)
    const center = bounds.getCenter(new T.Vector3())
    item.position.sub(center)
    item.updateMatrixWorld(true)
    const vertex = new T.Vector3()
    let squared = 0
    item.traverseVisible((mesh) => {
      if (!(mesh instanceof T.Mesh)) return
      const p = mesh.geometry.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        vertex.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld)
        squared = Math.max(squared, vertex.lengthSq())
      }
    })
    this.holder.add(item)
    this.holder.scale.setScalar(0.5 / Math.max(1e-4, Math.sqrt(squared)))
    const proportions = bounds.getSize(new T.Vector3())
    this.radius =
      exhibit.name.startsWith('Bus ') || exhibit.name === 'Double-decker'
        ? 1.42
        : proportions.y < 0.47 * Math.max(proportions.x, proportions.z)
          ? 1.522
          : 1.91
    this.yaw = exhibit.angle ?? 0
    this.pitch = exhibit.flat ? 1.016 : exhibit.key === 'hero' ? 0.168 : 0.333
    this.slow = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    this.dirty = true
    this.started = -1
    this.draw()
  }
  turn(yaw: number, pitch: number) {
    this.slow = false
    this.yaw += yaw
    this.pitch = clamp(this.pitch + pitch, -0.41, 1.54)
    this.dirty = true
  }
  frame(now: number) {
    if (this.started < 0) {
      this.started = now
      this.last = now
    }
    if (this.slow && now - this.started < 5200 && now - this.last > 55) {
      this.yaw += (now - this.last) * 0.000133
      this.dirty = true
    }
    if (!this.dirty) return
    this.last = now
    this.draw()
  }
  private draw() {
    const { camera: c, pitch: t } = this
    this.holder.rotation.y = this.yaw
    const dist = this.radius + (1.954 - this.radius) * Math.sin(t) ** 2
    c.position.set(0, dist * Math.sin(t), dist * Math.cos(t))
    c.lookAt(0, 0, 0)
    this.renderer.render(this.scene, c)
    this.dirty = false
  }
}
