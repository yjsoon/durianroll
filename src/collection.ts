import { beachFlat } from './beach-finds'
import { sandCrab } from './sand-crab'
import { gasing, kuti, zeroPoint } from './recess'
import { ketupat, peanutSauce, satay, satayCart } from './satay'
import { stoolStack } from './breakfast-lane'
import { flyerCopy } from './flyer'
import { lionCopy } from './merlion'
import { cabinNames, hang } from './ropeway'
import { gondolaModel, carStories } from './cable-sites'
import { batteryBus, singleDeck } from './fleet'
import { bridgeSite } from './bridge-sites'
import { bridgeModel } from './crossings'
import { malls } from './malls'
import { mallModel } from './mall-art'
import { cbd, cbdModel, cbdStory } from './cbd'
import { civicByName } from './districts'
import { mrtModel, railCode, mrtNames } from './mrt'
import * as T from 'three'
import { animateRiders } from './riders'
import { LiteRenderer } from './lite'
import { poleHeight } from './platform'
import { shelter } from './shelter'
import { signMaterial, postHeight } from './signs'
import { mat } from './art'
import { durian } from './durian'
import { harbourTypes } from './harbour'
import { portModel } from './ships'
import { types, airSize } from './aviation'
import { airModel } from './jets'
import { parkSpecies } from './groves'
import { parkSpecimen } from './park-canopy'
import { postcard, charm } from './bay-souvenirs'
import { parkFlat } from './park-art'
import { forestModel, trailMarker } from './forest-art'
import { specs, model, bus } from './props'
import { souvenir } from './finale'
import { format, requirement, type Game, type Item } from './game'
import { clamp } from './geo'
import type { IslandMap } from './map'

export type Exhibit = {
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
  97: 'Four colours under a paper lid, tied up for the trip home. Pick up the box in the Kueh run on Joo Chiat Road.',
  93: 'A rainbow of nine steamed layers on a banana leaf. Roll under the five-foot ways along Joo Chiat Road.',
  94: 'Red tortoise cake with a stamped shell and a soft filling. Look by the pillars on Pagoda Street.',
  95: 'Coconut on the outside, a burst of palm sugar inside. Look for a little green cluster in the shade of a shophouse.',
  96: 'Pandan custard over glutinous rice, with a touch of butterfly pea blue. Try the covered pavements along Serangoon Road.',
  32: 'Blue bins stand by the block entrance. The yellow lid and four little wheels come along for the ride.',
  70: 'A drinking fountain by the park path. Fill up before you set off.',
  71: 'A barbecue pit with a row of satay still on the grill. Look by the East Coast Park paths.',
  72: 'Line up a little durian with the six steps. Roll over the top and the chute gives you a burst of speed.',
  73: 'At a neighbourhood fitness corner, the two footplates swing in opposite directions.',
  74: 'A picnic table with benches on both sides. Roll up on a seat for a better view.',
  75: 'The rim is 3.05 m above the court. A small durian can fit under the backboard.',
  76: 'Look for the white P on blue outside an HDB car park. The code goes with the sign when it sticks.',
  77: 'The green park directory marks the way to the next path.',
  78: 'Orange with black seams. Look between the painted keys of a basketball court.',
  79: 'The little white skirt slows the shuttle on its way over the net.',
  80: 'A seat on a coil spring. Look near the slides on a neighbourhood playground.',
  81: 'Caught in an afternoon shower? A small durian can shelter between the four pillars.',
  82: 'Black pentagons and white panels. A football fits when you reach 88 cm.',
  83: 'A drink left at the edge of the badminton court.',
  84: 'Two posts, a crossbar and a sloping net. Try rolling into the goal from the pitch.',
  85: 'A low net divides the service boxes on a tennis court.',
  86: 'Small enough to roll under a badminton net? Try it at 70 cm, then again at one metre.',
  63: 'See the green street names and brown heritage signs from both sides. This one marks Shenton Way in the CBD.',
  64: 'Look for a blue taxi sign on the pavement beside a taxi stand or stopping point.',
  65: 'A shower of pink blossoms gives these trumpet trees their nickname, Singapore sakura. Try the roads around Orchard.',
  66: 'A red hydrant with silver outlets for fire hoses. Look near a kerb and keep an eye out for its white stripe.',
  68: 'Electronic Road Pricing. Roll under the beam for a free pass, then come back big enough to take the whole gantry. Each frame has its own size.',
  67: 'A green bin with a hood to keep out the afternoon rain.',
  59: 'A traffic light at a mapped junction. The amber light gives approaching drivers a moment to slow down.',
  60: 'A pedestrian crossing with a push button. Some have a countdown beside the blinking green man.',
  69: 'An amber lamp flashes above the striped post at a zebra crossing. Give way to people on foot.',
  61: 'A pedestrian overhead bridge, or POB. This example spans Shenton Way. Each bridge has its own outline and collection size.',
  58: 'One glittering cup on the Tiong Bahru market floor. It pulls in loose food for six seconds, as long as there’s a clear path and you’re big enough.',
  87: 'Follow the fruit sellers beside the market exit. A pomelo has a thick green rind and large, juicy segments.',
  88: 'A melon from the fruit delivery on Seng Poh Road. Look for the dark stripes.',
  89: 'Ong lai sounds like an invitation to good fortune in Hokkien. Find one beside the fruit crates.',
  90: 'Oranges are exchanged in pairs during Chinese New Year. Check the pavement outside Tiong Bahru Market.',
  0: 'A twist of paper left over from a sweet. The smallest thing in the collection.',
  1: 'A packet of tissues on a hawker table means someone has choped the seat.',
  2: 'Kopi with condensed milk, poured over ice. Peng means iced.',
  3: 'The crimped seam keeps the curried potato filling tucked inside the pastry.',
  4: 'Cold orange soda. Drop the empty can in the blue recycling bin.',
  5: 'Look for the bright pink skin and the green tips on the scales.',
  6: 'A second durian! This one is small enough to stick to the first.',
  8: 'Red plastic stools stack neatly under a kopitiam awning.',
  98: 'She has just finished the morning shop. One hand on the groceries, one hand waving.',
  99: 'Look for the running cap on the paths around the parks.',
  100: 'A little sunshade goes a long way on an afternoon walk.',
  101: 'Still holding on to the takeaway kopi, bag and all.',
  102: 'A second lap around the park, this time on a durian.',
  103: 'Find a crowd outside a station or along the Orchard Road shopping belt.',
  104: 'A black coat, white bib and four little socks. Try a quiet estate path.',
  105: 'Each side has a different pattern. Roll the model over to see the other patches.',
  106: 'Look for dark stripes on silver around the void decks.',
  107: 'Dark ears, dark paws, pale fur and bright blue eyes.',
  108: 'The name Singapore Special is often used for a local mixed-breed dog. Look near park paths.',
  109: 'Short legs, upright ears and a very determined walk.',
  110: 'That flash of green and purple at the neck belongs to a rock pigeon.',
  111: 'A black crest, yellow bill and white wing patches. A familiar face around the hawker centre.',
  112: 'The red junglefowl rooster has copper feathers and a fan of curved, dark green tail feathers.',
  113: 'Brown streaks on a hen blend into the leaf litter near the edges of parks.',
  114: 'Look along the MacRitchie Nature Trail. In real life, give wild macaques space and keep food out of sight.',
  115: 'Two papery wings send the keruing fruit spinning down from the forest canopy.',
  116: 'Look for long, curved pods of green beans along the Petai Trail. The beans are often fried with sambal.',
  117: 'Look for five pink petals and bright yellow stamens along the Prunus Trail.',
  118: 'The giant taro has broad leaves with a deep notch at the base. In the reserve, leave the plants where they grow.',
  119: 'The numbers along the MacRitchie loop tell you the distance in each direction around the reservoir.',
  120: 'Toss a little cloth pyramid in the air. Scoop up another and catch the first before it lands.',
  121: 'A stack of rubber discs and a bright tuft of feathers. Keep it off the ground with the inside of your foot.',
  122: 'The woven ball used in sepak takraw. Look for one on the way to the court or near a void deck.',
  123: 'Tap in, tap out. Look for a blue card near the bus stop and try to spot the tiny skyline on it.',
  124: 'A compact red umbrella, rolled up and ready for the afternoon shower.',
  125: 'Spot the little chick on the front pocket. A water bottle fits in the side.',
  126: 'Kopi to go. Hold the little green tie and sip through the straw.',
  127: 'The neighbourhood bakery sends you home with a hot green waffle in a paper sleeve.',
  128: 'A wide insulated bag keeps the orders warm on the trip from the stalls to the lift lobby.',
  129: 'The giant taro can grow five metres tall. Find the younger plants beside the paths near MacRitchie.',
  130: 'Five creamy petals around a golden centre. Look down along a park path after a windy afternoon.',
  131: 'Shiny red seeds spill out of a twisting saga pod. People used to gather them in glass jars.',
  132: 'Each tiny flower in the cluster has four petals. Ixora shrubs often grow in hedges around Singapore.',
  133: 'Look for the paw print on the yellow rubber. Better bring it back before the corgi notices.',
  134: 'A slab of strawberry ice cream peeks out of pink and green bread. Eat quickly in this heat!',
  135: 'Fold a sheet of paper into a boat. The blue hull opens along a crease down the middle.',
  136: 'A breeze off the coast catches the four folded blades. The little red pin holds them together.',
  137: 'A frozen treat in two colours. Start with lime and finish with mint.',
  138: 'Three strands of cotton, two stopper knots and just enough room to share with another dog.',
  139: 'A blue disc with a white paw print. Find one on the path at the edge of the lawn.',
  140: 'The checked cloth hides a picnic. Two cane handles stick out of the load as it rolls.',
  142: 'Look behind the big Merlion. Its little companion faces inland between the flower boxes.',
  143: 'The photo slides out at the top. Did you get the whole fountain in the frame?',
  144: 'Three little towers and a ship in the sky. A view of Marina Bay Sands you can take home.',
  145: 'A tiny Merlion for your keys. This one keeps its mouth shut.',
  147: 'Hold the hinge and count the raised ribs on this little pink fan from the strand.',
  148: 'A short spade with a bright yellow grip. The first line of defence against a rising tide.',
  149: 'Press the damp sand down firmly, turn the pail upside down, then tap the bottom twice.',
  150: 'A puff of wind is enough to send this ball out across the lagoon at Siloso Beach.',
  151: 'The orange swim rings mark the way to a little island off the beach at Sentosa.',
  152: 'A little fort by the water. Collect it before the tide gets there first!',
  153: 'A patch of shade for two, with a striped towel and a pair of slippers beside the pole.',
  154: 'Look for tiny burrows above the tide line. Watch the claws and feet as this ghost crab sidesteps up the sand.',
  [gasing]: 'Wind a string around the wooden top and let it fly. Whose gasing will spin the longest?',
  [kuti]: 'Flick your plastic fish onto the other player’s fish and you get to keep both.',
  [zeroPoint]: 'Link rubber bands into a long rope. Two friends hold the ends. Jump over it at ankle height, then knee height!',
  [ketupat]: 'Rice swells inside a woven palm-leaf pouch. Cut it into cubes and dip them in the satay sauce.',
  [peanutSauce]: 'Look for the little green bowls between the grills at Lau Pa Sat. Save some sauce for the ketupat!',
  [satay]: 'Grilled over charcoal, served with cucumber. Count the bamboo sticks to see how many you ate.',
  [satayCart]: 'When Boon Tat Street closes to traffic in the evening, the satay sellers wheel out their charcoal grills.',
  [stoolStack]: 'Stools nested and taped off beside the counters, keeping a row of breakfast orders for later.',
  146: 'Pink bougainvillea on the promenade. The bright papery petals are actually leaves called bracts.',
  141: 'Two eyes on the sail and four bows on the tail. Try rolling along the East Coast Park paths.',
  9: 'The neighbourhood cat knows all the shady spots.',
  10: 'Smooth-coated otters travel in family groups along Singapore’s waterways.',
  11: 'A shopping trolley for the walk home from the wet market.',
  12: 'Hawker tables come in two sizes here. The ones upstairs are a little smaller.',
  13: 'Look for shared bicycles in racks beside the footpath.',
  14: 'Alternating red and white panels keep the lunch tables in the shade.',
  15: 'The blue hybrid cab has a yellow belt line, an SH plate and a roof display. Its shape takes cues from the Ioniq and Prius taxis.',
  16: 'The short bonnet and almost vertical tail are a common sight in multistorey car parks.',
  54: 'A small four-door family car in pearl white, metallic grey or silver. Look for the low boot and the slim lamps.',
  55: 'Three rows of seats and a sliding door. Leave room at the back for the market shopping.',
  56: 'High wheel arches and a steep rear window give this little crossover its distinctive profile.',
  57: 'A long bonnet, chrome grille and dark paint. Often found in the queue for a hotel driveway.',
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
  45: 'A stack of enamel containers. Soup in one, rice in another, the rest for the dishes.',
  46: 'Tie a few of the fragrant leaves in a knot and put them in the rice cooker.',
  47: 'Tees and towels out for a bit of sun. Quick, bring them in before the rain!',
  48: 'A slab of ice cream, a slice of rainbow bread and a bell you can hear a block away.',
  49: 'Red moves first in xiangqi. The empty strip in the middle of the board is the river.',
  50: 'A little door for every flat in the block. Somebody left a letter sticking out.',
  51: 'A round bamboo cage like the ones hung up in neighbourhood birdsinging corners.',
  52: 'Pick up the morning papers on the way to the coffee shop.',
  53: 'Terrazzo seats under a tree. A good spot to rest the shopping bags.',
}
const locations: Record<string, string> = {
  market: 'At 30 Seng Poh Road the food centre sits upstairs, above the wet market.',
  '71': '71 Seng Poh Road was completed in 1938. Follow the bands of windows around its curved corner.',
  '58': '58 Seng Poh Road dates to 1938. Look behind the shops for drying poles and service balconies.',
  'LMarina Bay Sands': 'Three hotel towers share one long rooftop SkyPark. Now it sits on your durian.',
  'LSingapore Flyer':
    'The observation wheel rises 165 metres above Marina Promenade. All 28 cabins stay level as they turn.',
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
      fruit.rotation.set(-0.14, 0, 0.033)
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
    const threshold = requirement(size * 4)
    all.push({
      known: !!history[name],
      threshold,
      exhibit: {
        name,
        key: name,
        measure: requirement(size) + '  ·  Collect at ' + threshold,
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
      () =>
        new T.Mesh(
          k === trailMarker ? forestModel(k, false, true) : model(k),
          k === 39 ? signMaterial() : mat,
        ),
      k === 91 || k === 92
        ? 'Ride the cable lines above the harbour. The golden bells sit on the left wire and the jade bells on the right. Inspired by the Bells of Happiness at Faber Peak.'
        : k === 62
          ? 'Look for a small green leaf plaque and broad roots. The map lists each Heritage Tree by its NParks name and reference number. The game uses a representative 22 m tree.'
          : (stories[k] ?? caption),
      [
        ...parkFlat,
        ...beachFlat,
        postcard,
        charm,
        kuti,
        zeroPoint,
        peanutSauce,
        satay,
        133,
        0,
        1,
        3,
        22,
        23,
        25,
        26,
        28,
        37,
        42,
        43,
        44,
        93,
        94,
        95,
        96,
        115,
        116,
        117,
        118,
        120,
        123,
        124,
        127,
      ].includes(k),
      k === 123 ||
        k === 127 ||
        k === postcard ||
        k === charm ||
        beachFlat.includes(k) ||
        k === sandCrab ||
        parkFlat.includes(k)
        ? -0.21
        : k >= 98
          ? -0.62
          : [9, 10, 13, 15, 16, 19, 21, 47, 48, 50, 52, 53, 54, 55, 56, 57].includes(k)
            ? -0.57
            : 0.16,
    )
  }
  // The layer varies from 5 to 26 metres. Show the smallest specimen
  // a player can actually collect for each silhouette.
  const treeStories = [
    'A shower of yellow flowers breaks up the green of a park canopy. The smallest examples fit at 20 m.',
    'Look for the pink clusters on the high branches. They stand out against the paths in Bishan.',
    'A curved stem and a fan of long fronds. Head for the coast to find one by a beach path.',
    'Tall and narrow with tiers of fine foliage. Look along the shore at East Coast Park.',
  ]
  for (const [i, story] of treeStories.entries()) {
    add(
      parkSpecies[i + 1],
      5,
      () => parkSpecimen(i + 11),
      story + ' The game estimates the species and height.',
      false,
      -0.51,
    )
  }
  add(
    'Bus stop pole',
    poleHeight,
    () => new T.Mesh(shelter(0), mat),
    'A pole, a stop number and a board of bus services. Look for these where the pavement has no room for a shelter.',
    false,
    -1.19,
  )
  cabinNames.forEach((name, i) => add(name, hang, () => gondolaModel(i), carStories[i], false, -0.62))
  if (g.port) {
    // A class may have several lengths and beams. Quote the smallest
    // actual example, rather than promising the average will always fit.
    const smallest = harbourTypes.map(() => Infinity)
    for (const t of g.port.byId.values()) smallest[t.idx] = Math.min(smallest[t.idx], t.s)
    harbourTypes.forEach((t, idx) => {
      if (!Number.isFinite(smallest[idx])) return
      add(t.name, smallest[idx], () => portModel(idx), t.story, false, -0.42)
      const card = all[all.length - 1].exhibit
      if (idx < 16 || idx === 21) card.measure = 'Smallest pickup at ' + requirement(smallest[idx] * 4)
    })
  }
  types.forEach((t, idx) => add(t.name, airSize(idx), () => airModel({ idx }), t.story, idx < 3, -0.62))
  add(
    'Single-decker',
    12,
    () => new T.Mesh(bus('33', 'BEDOK'), mat),
    'A low-floor green bus with two left-side doors. Only single-deckers fit under the terminal buildings at Changi.',
    false,
    -0.57,
  )
  for (const o of g.footbridges) {
    const site = bridgeSite(o)
    if (site) add(site.name, o.s, () => new T.Mesh(bridgeModel(o), mat), site.story, false, site.angle)
  }
  for (const item of g.special) {
    add(
      item.name,
      item.s,
      () => {
        if (item.id === 'LSingapore Flyer') return flyerCopy(map.landmark(item.id))
        if (item.id === 'LMerlion') return lionCopy(map.landmark(item.id), true)
        const replica = map.landmark(item.id).clone()
        replica.visible = true
        return replica
      },
      civicByName.get(item.name)?.story ??
        locations[item.id] ??
        'One of the local landmarks on your Singapore map.',
      false,
      civicByName.get(item.name)?.angle ??
        (item.id === '71' || item.id === '58' ? 2.08 : item.id === 'LMarina Bay Sands' ? -1.01 : -0.43),
    )
  }
  for (const t of cbd.values())
    if (g.sky[t.index]) {
      add(t.name, g.buildingSize(t.index), () => cbdModel(t.index), cbdStory(t.index), false, t.angle)
    }
  for (const m of malls.values())
    if (g.sky[m.index])
      add(m.name, g.buildingSize(m.index), () => mallModel(m.index), m.story, false, m.yaw - 0.26)
  if (g.mrt) {
    const codes = new Set<string>()
    for (const obj of g.mrt.items) {
      if (codes.has(obj.name)) continue
      codes.add(obj.name)
      const code = railCode(obj)
      const type =
        obj.k === -5
          ? 'Exit ' +
            obj.id.split(':').slice(2).join(':') +
            ' at ' +
            mrtNames[code][0] +
            '. Collect the entrance canopy and its station sign.'
          : obj.k === -6
            ? 'The elevated station at ' +
              mrtNames[code][0] +
              '. Look underneath the platforms to see the ticket hall.'
            : obj.k === -7
              ? 'An elevated span with guide rails and a supporting pillar. Each section of track comes away separately.'
              : 'A single car from a six-car train. Catch it before it reaches the next platform.'
      add(obj.name, obj.s, () => mrtModel(obj, 'detail'), type, false, obj.k === -5 ? -1.2 : -0.48)
      if (obj.k === -7 || obj.k === -8) {
        // Head and middle cars, and the surveyed spans, vary in length.
        const sizes = g.mrt.items.filter((m) => m.name === obj.name).map((m) => m.s)
        const low = Math.min(...sizes),
          high = Math.max(...sizes)
        const entry = all[all.length - 1]
        entry.threshold = 'From ' + requirement(low * 4)
        entry.exhibit.measure =
          format(low) + ' to ' + format(high) + ' · Collect from ' + requirement(low * 4)
      }
    }
  }
  for (const item of g.islands) {
    add(
      item.name,
      item.s,
      () => souvenir({ map }, item),
      item.id === 'i0'
        ? 'Win liao lor! The whole mainland, coast to coast.'
        : 'Measured across the longest line on the mapped coast. Area ' +
            item.area.toFixed(item.area < 1 ? 3 : 1) +
            ' km². Its area determines how much you grow.',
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
      description:
        (batteryBus(number)
          ? 'Three-door electric bus'
          : singleDeck(number)
            ? 'Single-decker'
            : 'Double-decker') +
        ' bound for ' +
        to +
        '. The number and destination come from the route you picked up.',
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
  private victory = false
  private passengers: T.Object3D[] = []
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
    // Other expressions, reduced-detail alternatives and hidden
    // pieces on the far side must not change the framing.
    item.updateMatrixWorld(true)
    const bounds = new T.Box3()
    this.passengers.length = 0
    item.traverseVisible((o) => {
      if (o.userData.rider) this.passengers.push(o)
      if (!(o instanceof T.Mesh)) return
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
      bounds.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld))
    })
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
      exhibit.key.startsWith('service/') ||
      exhibit.name === 'Double-decker' ||
      exhibit.name === 'Single-decker'
        ? 1.42
        : proportions.y < 0.47 * Math.max(proportions.x, proportions.z)
          ? 1.522
          : 1.91
    this.yaw = exhibit.angle ?? 0
    // Keep the finale's ring facing the player until they turn it themselves.
    this.victory = exhibit.key === 'victory'
    this.pitch = this.victory ? 0.06 : exhibit.flat ? 1.016 : exhibit.key === 'hero' ? 0.168 : 0.333
    this.slow = !this.victory && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    this.dirty = true
    this.started = -1
    this.draw()
  }
  turn(yaw: number, pitch: number) {
    this.slow = false
    this.yaw += yaw
    this.pitch = clamp(this.pitch + pitch, -1.48, 1.54)
    this.dirty = true
  }
  frame(now: number) {
    if (this.started < 0) {
      this.started = now
      this.last = now
    }
    if (this.slow && now - this.started < 5200 && now - this.last > 55) {
      if (this.passengers.length) animateRiders(this.passengers, (now - this.started) * 0.001)
      this.yaw += (now - this.last) * 0.000133
      this.dirty = true
    }
    if (!this.dirty) return
    this.last = now
    this.draw()
  }
  // Use the actual depth buffer to cut out the fruit, including the
  // gaps between bicycle spokes. No second WebGL context or network call.
  cutout(pixels = 968) {
    this.slow = false
    if (this.dirty) this.draw()
    const r = new LiteRenderer()
    r.backdrop = 0xffe4f1ca
    r.setSize(pixels, pixels)
    const c = this.camera.clone()
    c.aspect = 1
    c.updateProjectionMatrix()
    r.render(this.scene, c)
    const out = document.createElement('canvas')
    out.width = out.height = pixels
    const { image, depth } = r
    // A paper rim separates the little green islands from the trees on the card.
    const rim = this.victory ? Math.round(pixels / 190) : 0
    const row = rim * pixels
    let left = pixels,
      right = 0,
      top = pixels,
      bot = 0
    for (let j = 0; j < depth.length; j++) {
      if (!depth[j]) {
        if (rim && (depth[j - rim] || depth[j + rim] || depth[j - row] || depth[j + row]))
          r.buf[j] = 0xffddf9ff
        else {
          image.data[j * 4 + 3] = 0
          continue
        }
      }
      const x = j % pixels,
        y = Math.floor(j / pixels)
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bot = Math.max(bot, y)
    }
    const span = Math.max(1, right - left + 1, bot - top + 1)
    out.width = out.height = span
    out
      .getContext('2d')!
      .putImageData(image, Math.round((span - right - left - 1) / 2), Math.round((span - bot - top - 1) / 2))
    return out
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
