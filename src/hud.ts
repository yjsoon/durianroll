import { depart } from './swarm/trip-quota'
import { cableLines } from './ropeway'
import { CableTouch } from './swarm/cable-touch'
import { trainCaption } from './swarm/mrt-snake/rail'
import { pastries, giftBox } from './kueh'
import { leaveTrip, tripFor, trips, visited } from './day-trips'
import { streetTours, stops as tourStops } from './street-tour'
import { walkKey, walkName, walks, walkNames } from './walks'
import { betterRoar, prizes, readRoar, roarKey, roarLabel, roarTime } from './roar'
import { bookOutFerry } from './tekong'
import { specs } from './props'
import { walkingLimit } from './rows'
import { sessions, type Session } from './after-school'
import { freePass, passTone } from './erp'
import { Directions, expired } from './directions'
import { quality } from './quality'
import { planeHunt as hunt } from './changi'
import { neighbourhood } from './heritage'
import { cruiseControl, joinRoad, takeExit, continuation } from './road-level'
import { roadLink } from './road-directory'
import { clearViewpoint, rollLink } from './location'
import { meter } from './combo'
import { orderStrip } from './swarm/chope-chain/strip'
import { singleDeck } from './fleet'
import { cargoManifest } from './port-run'
import { harbourTypes } from './harbour'
import { sets, type CollectionSet } from './sets'
import { isSite, shortName } from './districts'
import { badgeStyle, badgeTint, badgeTitle, badgeInfo, recent, compareIsland, comparison, distanceLabel } from './finds'
import { malls } from './malls'
import { stationVisits, downtownItems, landingPlace } from './visits'
import { AtlasView, type Destination } from './atlas-view'
import { Ambience } from './ambience'
import { Music, arrangement } from './music'
import { mixer, type Bus } from './audio'
import { drawPaths, radarPickups, RadarBase } from './radar'
import { directory, stopView, searchStops, arrivalLink, type Arrival } from './bus-stops'
import { saves } from './saves'
import { Controller } from './controller'
import { Game, rollLimit, requirement, canTake, format, spots, trials, type Item } from './game'
import { SizeRally } from './size-rally'
import { collection, ticket, Turntable } from './collection'
import { Keepsakes } from './swarm/keepsakes/history'
import { directions, shelf } from './swarm/keepsakes/shelf'
import { keepGuide } from './swarm/parallel-save'
import { haul } from './haul'
import { chit, face } from './order-chit'
import { postcard, savePostcard } from './postcard'
import type { View } from './view'
import { IslandMap, type ReturnSpot } from './map'
import { heading, aisle, start } from './market'
import { MarketBumps } from './swarm/copy-guide'
import {
  Ticker,
  notice,
  knockTone,
  cruiseCue,
  place,
  nearbyBus,
  label,
  pickupTone,
  caption,
  objective as getObjective,
  nextStage,
  progress,
} from './guide'
import { pickupLimit, sizeGuide, sizeGuideMarkup } from './swarm/guide-bar'
import { tables } from './stock'
import '@fontsource/fredoka/latin-700.css'
import '@fontsource/nunito/latin-900.css'
import '@fontsource/nunito/latin-700.css'
import '@fontsource/bungee/latin-400.css'
import '@fontsource/barlow-semi-condensed/latin-600.css'
import '@fontsource/barlow-semi-condensed/latin-700.css'
import '@fontsource/caveat-brush/latin-400.css'
import './style.css'
import './swarm/touch-launch/style.css'
import './swarm/keepsakes/style.css'
import './swarm/guide-bar/style.css'
import './signboard.css'
const paths: Record<string, string> = {
  pace: '<path d="M4 7h15l-4-4M20 17H5l4 4"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4Z" fill="currentColor"/><path d="M16 9q3 3 0 6m3-9q6 6 0 12"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4Z" fill="currentColor"/><path d="m17 10 4 4m0-4-4 4"/>',
  play: '<path d="M6 4v16l14-8Z" fill="currentColor"/>',
  replay: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
  pause:
    '<rect x="5.5" y="4" width="4" height="16" rx="1.5" fill="currentColor" stroke="none"/><rect x="14.5" y="4" width="4" height="16" rx="1.5" fill="currentColor" stroke="none"/>',
  book: '<path d="M4 6q3-2 8 .6Q16 4 21 6v14q-5-2-9 .4Q8 18 3 20V6Zm8 1v13M6 9l3 .5M6 12l3 .5"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16"/>',
  timer: '<circle cx="12" cy="14" r="8"/><path d="M10 2h4m-2 0v3m0 5v4l3 1m3-7 2-2"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z" fill="#fa6250" stroke="#cf4539" stroke-width="1.2"/><circle fill="#fff" stroke="none" r="3.2" cx="12" cy="10"/>',
  mouse: '<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v3"/>',
  star: '<path d="m12 2 3 6.25 7 1-5 5 .99 7-6-3.3-6 3.3 1-7-5-5 7-1Z" fill="#ffc631" stroke-width="1.6"/>',
  grow: '<circle cx="12" cy="12" r="8"/><path d="m8 16 8-8M8 12v4h4m4-4V8h-4"/>',
}
export const icon = (k: string) =>
  `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${paths[k]}</svg>`
// Live trays check the stamp before calling. Different collection sets
// can have the same stamp but always need fresh pictures and names.
function checklist(board: HTMLElement, stamp: number, text: string, names: readonly string[]) {
  board.dataset.tray = String(stamp)
  board.innerHTML =
    '<span>' +
    text +
    '</span><span class="tea-tray">' +
    names
      .map((name, j) => {
        const had = !!(stamp & (1 << j))
        return (
          '<i class="thumb' +
          (had ? ' packed' : '') +
          '" role="img" aria-label="' +
          name +
          (had ? ' collected' : ' missing') +
          '" style="' +
          badgeStyle(name) +
          '"></i>'
        )
      })
      .join('') +
    '</span>'
}
// One Good Roar: the clock, the next size and three pictured lions. The lit
// lion banks on contact. A struck-off lion is an ordinary pickup again.
function roarBoard(board: HTMLElement, g: Game) {
  const roar = g.roar!,
    live = roar.live(g),
    next = roar.next(g),
    left = Math.ceil(roar.left(g))
  const stamp = live + ':' + next + ':' + left + ':' + roar.banked
  if (board.dataset.tray === stamp) return
  board.dataset.tray = stamp
  board.classList.add('fixture')
  board.classList.toggle('urgent', left <= 15 && roar.banked < 0)
  board.innerHTML =
    '<span>' +
    (roar.banked < 0 ? time(left) + ' · ' : '') +
    roar.status(g) +
    '</span><span class="tea-tray roar">' +
    prizes
      .map((p, i) => {
        const counts = roar.banked < 0 ? i === live : i === roar.banked
        return (
          '<i class="thumb' +
          (counts ? ' packed' : i < next ? ' gone' : '') +
          '" role="img" aria-label="' +
          p.name +
          (counts ? ' counts now' : i < next ? ' outgrown' : ' needs ' + requirement(p.need)) +
          '" style="' +
          badgeStyle(p.name) +
          '"></i>'
        )
      })
      .join('') +
    '</span>'
}

export const el = (id: string) => document.getElementById(id)!
const escapeHTML = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const btn = (id: string, text: string, k = id) =>
  `<button class="round" id="${id}" aria-label="${text}" title="${text}">${icon(k)}</button>`
const name = `<div class="logo" role="img" aria-label="Durian Roll"><span>Durian</span> <span>Roll</span></div>`
// The same stall signboard as the first screen in index.html.
const board = `<div class="board"><p><b>#01-60</b><i lang="zh-Hans">榴莲滚滚来</i><b>Tiong Bahru</b></p>${name}<p>Roll · Chope · Tabao the whole island</p><strong>Open!</strong></div>`
// The durian's plate. Its rim fills towards the next size.
const dial = `<svg class="dial" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49"/><circle cx="50" cy="50" r="43" pathLength="100"/><circle cx="50" cy="50" r="43" pathLength="100"/><circle cx="50" cy="50" r="36"/></svg>`
const fruit = '<img src="/durian.svg" class="durian" alt="">'
export function offerRetry(message: string, canReturn: boolean) {
  el('loadtext').textContent = message
  el('firstTip').hidden = true
  el('launchBack').hidden = !canReturn
  el('retry').hidden = false
}
// A day trip or a walk link has a saved roll to go back to.
const wayBack = () => {
  const params = new URLSearchParams(location.search)
  return !!tripFor(params) || !!walkName(params.get('walk'))
}
// Offer an exit without cancelling a slow module, survey or map download.
// Jewel reuses the same splash when the player leaves for Changi.
export function watchLaunch() {
  el('firstTip').hidden = false
  el('launchBack').hidden = el('retry').hidden = true
  return setTimeout(() => {
    if (el('splash')?.hidden !== false) return
    offerRetry('Still loading… You can wait or try again.', wayBack())
  }, 15000)
}
export function showLaunchError(e: unknown) {
  console.error(e)
  const trip = tripFor(new URLSearchParams(location.search))
  const message = String(e).includes('WebGL')
    ? 'Enable WebGL 2 in your browser to start rolling.'
    : trip
      ? 'Couldn’t open this trip.'
      : 'Couldn’t load Singapore. Check your connection.'
  offerRetry(message, wayBack())
}
// Keep the mobile browser bar in step with the sky, including after N.
function skyColour(night: boolean) {
  const bar = document.querySelector?.<HTMLMetaElement>('meta[name="theme-color"]')
  if (bar) bar.content = night ? '#12214a' : '#75d6f4'
}
export function setup(opening?: (typeof trips)[number]) {
  el('root').innerHTML = `<div id="hud" hidden>
 <section id="score">${name.replace('<span>', '<i lang="zh-Hans">榴莲</i><span>')}<div class="plate">${dial}${fruit}<div class="figures">${sizeGuideMarkup}</div></div><div id="count">0 picked up</div><button id="pace" hidden></button><div id="split" hidden></div><div id="combo" hidden><b></b><div><i></i></div></div><canvas id="scaleChart" hidden width="438" height="156" role="img"></canvas><div id="setWin" hidden role="status"></div></section>
 <div id="center"><button id="location" title="Open Singapore map">${icon('pin')}<span id="district">Tiong Bahru Market</span></button><div id="timer"></div><button id="cruise" aria-keyshortcuts="X" hidden></button><button id="slip" aria-keyshortcuts="Z" hidden></button><div id="service" hidden></div><div id="target" hidden></div><button id="detour" hidden></button><div id="impact" role="status" hidden></div></div>
 <nav>${btn('book', 'Collection')}${btn('sound', 'Toggle sound')}${btn('pause', 'Pause (Esc)')}</nav>
 <aside id="finds" aria-label="Recent finds" hidden><div id="findHead">${icon('star')}<b id="findCount"></b></div><div id="findList"></div></aside>
 <div id="radar"><button aria-label="Open Singapore map" id="map"><canvas width="300" height="300" id="mini"></canvas><span>${icon('map')}</span></button></div>
 <div id="replay" hidden><span id="stamp"></span><button id="speed" aria-label="Playback speed 1×">1×</button><button id="islandRun" hidden>Island finale</button><button id="playNow">Play now</button></div>
 <a class="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>
 <div id="tips"><span class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Roll</span><span class="keys">${icon('mouse')} Drag to look</span><span class="keys flick-tip">Hold <kbd>B</kbd> to flick</span><span class="touch">Left to roll · Right to look<br>Hold right to flick</span><span class="pad">Left stick to roll · A to boost · Hold X to flick</span></div>
 <div id="toasts" role="status"></div>
 <aside id="say" role="status" hidden></aside>
 <div id="stick" hidden><i></i></div>
 <div id="touchLaunch" hidden>Drag to roll</div>
 <div id="chope" hidden></div>
 <button id="challenge">${icon('timer')}<span>Time trials</span></button>
 <div id="wires" hidden><button id="leftWire" aria-label="Hop to left wire">← <span>Left</span></button><div id="wireCue" aria-live="polite"></div><button id="rightWire" aria-label="Hop to right wire"><span>Right</span> →</button></div>
 <div id="pickup"></div></div>
 <div id="splash">${board}
   <ol id="sizes" aria-label="How big the durian gets"><li><b>60 cm</b>Tiong Bahru Market</li><li><b>7.16 m</b>Bus stop queue</li><li><b>34.4 m</b>Merlion</li><li><b>1.36 km</b>Marina Bay Sands</li><li><b>The end</b>Whole island</li></ol>
   <div class="loading">${fruit}</div>
   <span id="loadtext" role="status">Opening Tiong Bahru Food Centre…</span>
   <p id="firstTip">Start with drinks and tissue packets. Pick up things up to a quarter of your size.</p>
   <button id="launchBack" hidden style="min-height:44px;padding-inline:18px">Back to my roll</button>
   <button id="retry" hidden>Try again</button>
 </div>
 <dialog id="recover" aria-label="Graphics interrupted"><span role="status">Restoring graphics…</span> <button id="reopen">Reload game</button></dialog>
 <dialog id="menu" aria-labelledby="menuTitle"></dialog>`
  el('launchBack').onclick = () => leaveTrip()
  el('retry').onclick = () => void depart(() => location.reload())
  // Signs, postcards and the map are painted on canvas in the world's own
  // faces. No element uses those faces, so ask for them before the first one.
  for (const face of ['700 1em Fredoka', '900 1em Nunito', '700 1em Nunito']) void document.fonts?.load(face)
  if (opening) {
    el('sizes').hidden = true
    el('loadtext').textContent = 'Opening ' + opening.title + '…'
    el('firstTip').textContent = opening.caption
    if (opening.id === 'night-lap') el('splash').classList.add('under-lights')
  }
}
const time = (n: number) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
const roarBrief =
  'The first lion you roll up banks your score and ends the run. Keyrings count until you reach 4.3 m, the cub from 9.28 m and the Merlion from 34.4 m. Only the biggest lion you can lift counts, so smaller ones turn safe as you grow. No lion by 3:00, no score. Your main roll stays saved.'
export class Hud {
  readonly controller = new Controller()
  readonly cableTouch?: CableTouch
  rumble = saves.getItem('sgRumble') === 'on'
  paused = false
  travelling = false
  watching = false
  panel = ''
  private tripsFrom = 'pause'
  private walksFrom = 'pause'
  private seenOnWalk = 0
  private roarRecord = false
  ambient?: Ambience
  private tune?: Music
  private flickScore = -10
  private lastBeep: Record<Bus, number> = { bed: 0, fx: 0, cue: 0, music: 0 }
  private stage?: number
  ticker = new Ticker()
  radar = new RadarBase()
  course?: Destination
  directions = new Directions()
  private marketBumps = new MarketBumps()
  showRoute = saves.getItem('sgDirections') !== 'off'
  museum?: Turntable
  keepsakes?: Keepsakes
  lastModel = 'hero'
  lastGrowth = 0
  lastMessage = 0
  private saidUntil = 0
  lastMap = -1
  private inStrait = false
  private updateSize = sizeGuide(el('size'), el('progress'), el('guideLimit'), el('guideNext'))
  private mealTarget?: Item
  private apronPanel?: (available: boolean) => void
  lastHint = 0
  dialog = el('menu') as HTMLDialogElement
  dist = ''
  constructor(
    public g: Game,
    public map: IslandMap,
    public restart: (mode?: number) => void,
    public switchMode: (mode: string) => void,
    public guide: Record<string, boolean>,
    public streetSlot: boolean,
    public arrive: (tilt?: number) => void,
    public centre: () => void,
    public view: View,
  ) {
    for (const id of ['pause', 'challenge', 'book', 'map', 'location'])
      el(id).onclick = () => this.show(id === 'location' ? 'map' : id)
    this.dialog.oncancel = (e) => {
      e.preventDefault()
      this.close()
    }
    this.dialog.onclick = (e) => {
      if (e.target === this.dialog) this.close()
    }
    el('sound').onclick = () => {
      mixer.setOn(!mixer.on, !this.watching)
      this.setSound()
      if (this.sound) this.enable()
      else this.hush()
      this.beep(700)
    }
    this.setSound()
    skyColour(this.g.night)
    this.setPace()
    if (new URLSearchParams(location.search).get('radar') === 'off') el('radar').hidden = true
    if (g.tricks || g.counter || g.tekka || g.soundwalk) {
      el('challenge').hidden = true
      el('location').title = 'Day trip · How to play'
      el('map').setAttribute('aria-label', 'Day trip · How to play')
    }
    if (g.cableRide) {
      el('hud').classList.add('cable')
      el('wires').hidden = false
      this.cableTouch = new CableTouch(el('wires'), () => !this.paused && !g.result)
      for (const [id, side] of [['leftWire', -1], ['rightWire', 1]] as const) {
        const wire = el(id)
        // A second finger can hop while the first holds a pace button.
        wire.onpointerdown = (e) => {
          if (e.button === 0 && !this.paused) g.cableRide?.press(side)
        }
        wire.onclick = (e) => {
          if (!e.detail && !this.paused) g.cableRide?.press(side)
        }
      }
      el('pause').onpointerdown = (e) => {
        if (e.pointerType !== 'touch' || e.button !== 0 || !this.cableTouch?.pace || this.paused) return
        e.preventDefault()
        this.show('pause')
      }
      el('challenge').hidden = true
      el('radar').hidden = true
      el('location').onclick = () => this.show('pause')
      el('location').title = 'Ride details'
    }
    el('pace').onclick = () => this.togglePace()
    el('cruise').onclick = () => {
      if (this.paused || this.watching) return
      this.enable()
      cruiseControl(g)
      el('cruise').blur()
      this.lastMap = -1
    }
    el('slip').onclick = () => {
      if (this.paused || this.watching) return
      this.enable()
      takeExit(g)
      el('slip').blur()
      this.lastMap = -1
    }
    g.bump = (t, power) => {
      this.marketBumps.bump(g, t, power)
      if (power > 0.32) this.beep(knockTone(power))
    }
    g.delivery.sound = () => this.beep(279, 'cue')
    g.play.sound = (id) => this.beep({ kick: 212, rim: 355, bounce: 145, goal: 1410 }[id], id === 'goal' ? 'cue' : 'fx')
    if (g.tricks) g.tricks.tone = (hz) => this.beep(hz)
    g.message = (s) => this.notify(s)
    g.toll = () => {
      this.beep(passTone)
      this.notify(freePass)
    }
  }
  setPace() {
    const button = el('pace')
    button.hidden =
      !!this.g.trial ||
      this.watching ||
      this.g.spotting ||
      !!this.g.cableRide ||
      !!this.g.tricks ||
      !!this.g.tekka ||
      this.g.counter ||
      !!this.g.soundwalk ||
      !!this.g.rally ||
      !!this.g.roar
    if (button.hidden) return
    const label = this.g.countdown ? 'Countdown' : this.g.quick ? 'Turbo' : 'Free Play'
    button.innerHTML =
      icon(this.g.countdown ? 'timer' : 'pace') + label + '<strong id="clock"></strong>'
    button.setAttribute('aria-pressed', String(this.g.quick))
    button.title = this.g.quick ? 'Switch to Free Play (F)' : 'Switch to Turbo (F)'
    this.clock()
    this.updateCombo()
    button.setAttribute('aria-label', label + ' · ' + button.title)
  }
  toggleNight() {
    const g = this.g
    if (g.orchard || g.tricks || g.tekka || g.counter || g.rally || g.soundwalk) return
    g.night = !g.night
    skyColour(g.night)
    saves.setItem('sgNight', g.night ? 'on' : 'off')
    this.notify(g.night ? 'Night in Singapore' : 'Sunny Singapore')
  }
  togglePace(countdown = false) {
    if (this.g.orchard || this.g.tricks || this.g.tekka || this.g.counter || this.g.rally || this.g.soundwalk)
      return
    if (this.watching || this.g.trial || this.g.roar || this.g.spotting || this.g.cableRide) return
    const g = this.g
    if (g.quick && !countdown) g.freePlay()
    else {
      g.quick = true
      g.countdown = countdown && g.elapsed < rollLimit
    }
    if (!g.outing) saves.setItem('sgPace', g.countdown ? 'countdown' : g.quick ? 'quick' : 'free')
    this.setPace()
    this.notify(
      g.countdown
        ? 'Countdown · Roll before time runs out!'
        : g.quick
          ? 'Turbo · Faster growth and speed'
          : 'Free Play · Take your time',
    )
    this.lastMessage = this.g.elapsed + 2.3
  }
  clock() {
    const c = el('clock'),
      g = this.g
    if (!c || this.watching || g.trial || g.spotting) return
    const seconds = g.countdown ? Math.ceil(g.remaining) : Math.floor(g.elapsed)
    const text = time(seconds)
    if (c.textContent !== text) c.textContent = text
    el('pace').classList.toggle('urgent', g.countdown && seconds <= 15)
    const rally = g.rallyClock
    const split = el('split')
    split.hidden = !rally
    if (!rally) return
    const result = g.elapsed < rally.until ? rally.last + ' · ' : ''
    const next = !rally.target
      ? `Rally ${rally.hits}/${rally.attempts}`
      : rally.left <= 0
        ? `Missed ${rally.target} m · Roll on`
        : `${rally.target} m · ${time(Math.ceil(rally.left * rally.budget(g.quick)))}`
    if (split.textContent !== result + next) split.textContent = result + next
  }
  private updateCombo() {
    const m = meter(this.g),
      row = el('combo')
    row.hidden = !m
    if (!m) return
    row.classList.toggle('hot', m.gold)
    const text = row.querySelector('b')!
    if (text.textContent !== m.label) text.textContent = m.label
    row.querySelector('i')!.style.transform = 'scaleX(' + m.fill.toFixed(3) + ')'
  }
  private shown = -1
  private railUpdated = -10
  private chartId = ''
  private chartTime = -10
  displayFinds() {
    const g = this.g
    if (this.shown === g.findsRevision || !g.finds.length) return
    if (g.elapsed - this.railUpdated < 0.88 && g.finds[0].k !== -3 && g.finds[0].id !== 'LMarina Bay Sands')
      return
    this.railUpdated = g.elapsed
    this.shown = g.findsRevision
    const rail = el('finds'),
      items = recent(g)
    rail.hidden = false
    el('findCount').textContent = 'Finds  ' + g.finds.length
    const list = el('findList')
    const existing = new Map([...list.children].map((el) => [(el as HTMLElement).dataset.id, el]))
    items.forEach((item, i) => {
      let card = existing.get(item.id) as HTMLButtonElement
      existing.delete(item.id)
      if (!card) {
        card = document.createElement('button')
        card.className = 'badge'
        card.dataset.id = item.id
        card.title = label(item) + ' · ' + badgeInfo(item)
        card.setAttribute('aria-label', 'Inspect ' + card.title)
        card.innerHTML =
          '<i style="background-color:' +
          badgeTint(item) +
          ';' +
          badgeStyle(item.name) +
          '"></i><span><b>' +
          escapeHTML(badgeTitle(item)) +
          '</b><small>' +
          escapeHTML(badgeInfo(item)) +
          '</small></span>'
        card.disabled = this.watching
        card.onclick = () => {
          if (this.watching || this.paused) return
          this.lastModel = ticket(item) ?? item.name
          this.show('book')
        }
      }
      if (list.children[i] !== card) list.insertBefore(card, list.children[i] ?? null)
    })
    for (const child of existing.values()) child.remove()
    // Each card's click handler keeps this scope. Left in the map, the
    // cards just removed would stay reachable through the newest card.
    existing.clear()
  }
  displayComparison() {
    const g = this.g,
      canvas = el('scaleChart') as HTMLCanvasElement
    g.focusIsland =
      this.course?.kind === 'island'
        ? this.course.id
        : g.sea && !this.watching
          ? this.directions.strait(g)
          : undefined
    const goal = g.targetIsland
    canvas.hidden = !g.sea || !goal || g.won
    if (canvas.hidden || !goal) return
    const target = compareIsland(g, goal, this.chartId)
    if (this.chartId === target.id && this.chartTime === g.d) return
    this.chartId = target.id
    this.chartTime = g.d
    canvas.setAttribute(
      'aria-label',
      target.name +
        ' is ' +
        distanceLabel(target.s) +
        ' across. ' +
        (g.eligible(target) ? 'Ready to collect at ' : 'Needs ') +
        distanceLabel(4 * target.s) +
        '.',
    )
    const p = canvas.getContext('2d')!
    p.setTransform(2, 0, 0, 2, 0, 0)
    p.clearRect(0, 0, 219, 78)
    comparison(p, g, target)
  }
  displayImpact(allowSteer: boolean) {
    const chip = el('impact'),
      tag = this.marketBumps.read(this.g, notice(this.g, allowSteer), this.paused)
    chip.hidden = !tag || this.paused
    if (!tag) return
    if (tag.turn !== undefined)
      chip.innerHTML = '<i style="transform:rotate(' + tag.turn + 'rad)">▲</i>' + escapeHTML(tag.text)
    else if (chip.textContent !== tag.text) chip.textContent = tag.text
    if (chip.className !== tag.kind) chip.className = tag.kind
  }
  setSound() {
    el('sound').innerHTML = icon(this.sound ? 'sound' : 'mute')
    el('sound').setAttribute('aria-pressed', String(this.sound))
    const action = this.sound ? 'Mute sound' : 'Turn sound on'
    el('sound').title = action
    el('sound').setAttribute('aria-label', action)
  }
  // The saved mute, or a replay's temporary one. Shared with day trips.
  get sound() {
    return mixer.on
  }
  set sound(on: boolean) {
    mixer.setOn(on, false)
  }
  get ctx() {
    return mixer.ctx
  }
  enable() {
    const c = mixer.unlock()
    try {
      if (c && !this.ambient) this.ambient = new Ambience(c, mixer.bus('bed'))
      if (c && !this.tune) this.tune = new Music(c, mixer.bus('music')!)
    } catch {}
  }
  hush() {
    this.ambient?.quiet()
    this.tune?.quiet()
  }
  // A short inharmonic strike and a longer, quieter tail. A miss
  // drops the pitch of the following strike with the streak counter.
  private ringBell(hz: number) {
    const c = this.ctx,
      out = mixer.voice('cue', 0.49)
    if (!c || !out) return
    const t = c.currentTime
    for (const [ratio, strength, seconds] of [
      [1, 0.086, 0.47],
      [2.38, 0.036, 0.236],
      [3.73, 0.019, 0.093],
    ]) {
      const o = c.createOscillator(),
        a = c.createGain()
      o.frequency.setValueAtTime(hz * ratio, t)
      a.gain.setValueAtTime(0.0001, t)
      a.gain.exponentialRampToValueAtTime(strength, t + 0.007)
      a.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
      o.connect(a).connect(out)
      o.start()
      o.stop(t + seconds + 0.02)
    }
  }
  // Catches, goals and milestones go on the cue bus; bumps and kicks on fx.
  beep(hz: number, bus: Bus = 'fx') {
    const c = this.ctx
    if (!c || !this.sound) return
    const t = c.currentTime
    if (t - this.lastBeep[bus] < 0.048) return
    const out = mixer.voice(bus, 0.16)
    if (!out) return
    this.lastBeep[bus] = t
    const o = c.createOscillator(),
      a = c.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(hz * 0.65, t)
    o.frequency.exponentialRampToValueAtTime(hz, t + 0.064)
    a.gain.setValueAtTime(0.0001, t)
    a.gain.exponentialRampToValueAtTime(0.092, t + 0.012)
    a.gain.exponentialRampToValueAtTime(0.0001, t + 0.155)
    o.connect(a).connect(out)
    o.start()
    o.stop(t + 0.16)
  }
  // Growing past a size milestone: two quick rising beeps.
  private chime() {
    const c = this.ctx,
      out = mixer.voice('cue', 0.34)
    if (!c || !out) return
    for (const [i, hz] of [784, 1175].entries()) {
      const t = c.currentTime + i * 0.09,
        o = c.createOscillator(),
        a = c.createGain()
      o.frequency.setValueAtTime(hz * 0.7, t)
      o.frequency.exponentialRampToValueAtTime(hz, t + 0.05)
      a.gain.setValueAtTime(0.0001, t)
      a.gain.exponentialRampToValueAtTime(0.085, t + 0.01)
      a.gain.exponentialRampToValueAtTime(0.0001, t + 0.24)
      o.connect(a).connect(out)
      o.start(t)
      o.stop(t + 0.25)
    }
  }
  notify(s: string) {
    el('toasts').textContent = s
    this.lastMessage = this.g.elapsed + 3.2
  }
  /** Auntie Gao calls out from her stall, one letter at a time. */
  say(line: string) {
    let n = 0
    const word = (w: string) => '<span>' + [...w].map((c) => `<i style="--i:${n++}">${escapeHTML(c)}</i>`).join('') + '</span>'
    // Screen readers get the whole line. The letters that pop in are for show.
    el('say').innerHTML =
      face + '<p><b>Auntie Gao</b><small>' + escapeHTML(line) + '</small><em aria-hidden="true">' + line.split(' ').map(word).join(' ') + '</em></p>'
    this.saidUntil = this.g.elapsed + 5 + n * 0.03
  }
  picked(t: Item) {
    const g = this.g
    this.lastGrowth = g.elapsed
    if (g.count === 1 && !this.watching && !g.outing && !g.trial) this.say('One only? Later queue very long.')
    if (g.walk?.lastId === t.id && !this.watching) {
      saves.setItem(walkKey(g.walk.name), '1')
      this.notify('Walk complete · Keep rolling or pause for another walk.')
    }
    if (!this.watching && (t.k !== -1 || isSite(t))) {
      const code = ticket(t)
      if (code) this.guide[code] = true
      this.keepsakes ??= new Keepsakes(this.guide)
      this.keepsakes.record(g, t, code)
      this.lastModel = code ?? t.name
    }
    if (this.course?.kind === 'block' && t.id === this.course.id) this.notify('Got ' + this.course.name + '!')
    const announce = this.ticker.add(t, g)
    if (g.cableRide) {
      this.ringBell(pickupTone(t, g))
      return
    }
    const c = this.ctx, horn = t.k === bookOutFerry && mixer.voice('cue', 1.12)
    if (t.k !== bookOutFerry) {
      if (announce || t === g.streak.item || g.second.scored(g, t) || g.delivery.scored(g, t))
        this.beep(pickupTone(t, g), 'cue')
    } else if (c && horn) {
      const now = c.currentTime
      for (const hz of [147, 220]) {
        const tone = c.createOscillator(), gain = c.createGain()
        tone.type = 'triangle'
        tone.frequency.setValueAtTime(hz, now)
        gain.gain.setValueAtTime(0.0001, now)
        gain.gain.exponentialRampToValueAtTime(0.075, now + 0.05)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1)
        tone.connect(gain).connect(horn)
        tone.start()
        tone.stop(now + 1.12)
      }
    }
    if (!announce) return
    const m = el('pickup')
    const text = t.k === -8 ? trainCaption(g, t.id) ?? caption(t) : caption(t)
    m.innerHTML = icon('star') + '<b>' + escapeHTML(label(t)) + '</b><span>' + escapeHTML(text) + '</span>'
  }
  update(t: number) {
    const g = this.g
    // Follow the camera every frame and retire a food pin on contact.
    const meal = g.meal.rack &&
      orderStrip(g, el('chope'), this.showRoute && !this.course && !this.watching, this.view)
    if (g.result && !this.paused && !this.watching) {
      this.show('result')
      return
    }
    if (meal !== this.mealTarget) {
      this.mealTarget = meal
      this.lastMap = -1
    }
    if (g.walk && g.walk.count !== this.seenOnWalk) {
      this.seenOnWalk = g.walk.count
      this.lastMap = -1
    }
    if (t - this.lastMap < quality.hud && g.sea === this.inStrait) {
      // Read a charge or a reward on the exact frame it happens.
      if (g.flick.drawing || g.flick.running || (g.flick.scored !== this.flickScore && g.flick.scored >= 0))
        this.updateCombo()
      return
    }
    this.inStrait = g.sea
    this.lastMap = t
    const nearby = !!g.air?.open && !g.indoors && !g.won && !g.trial && !this.watching &&
      g.air.apron.nearby(g.x, g.z, g.d)
    if (nearby && !this.apronPanel) {
      this.apronPanel = () => {}
      void import('./swarm/apron-life/spotter').then(({ spotter }) => {
        this.apronPanel = spotter(el('hud'), g)
      })
    }
    this.apronPanel?.(nearby)
    const audible = this.sound && !document.hidden && !this.paused
    this.ambient?.update(g, audible)
    this.tune?.update(arrangement(g), audible && mixer.music)
    const nextSize = !this.watching && !g.outing && !g.trial && !g.spotting && !g.sea && !g.won && !g.cableRide
      ? nextStage(g.d)
      : undefined
    this.updateSize(g.d, g.cableRide?.ratio ?? progress(g.d), nextSize)
    if (nextSize !== undefined && this.stage !== undefined && nextSize > this.stage) {
      this.chime()
      if (this.saidUntil <= g.elapsed) this.say('Wah, ' + requirement(this.stage) + ' already. Steady lah!')
    }
    this.stage = nextSize
    if (g.cableRide) {
      const ride = g.cableRide,
        next = ride.next,
        miss = ride.missed > ride.last && g.elapsed - ride.missed < 0.54
      el('count').textContent = g.count + ' / ' + ride.rings.length + ' bells'
      el('district').textContent = ride.stage
      el('timer').textContent =
        (ride.best && !g.moving ? 'Best ' + ride.best + ' · ' : '') +
        Math.round(ride.line.end - ride.s).toLocaleString() +
        ' m to ' +
        ride.finish
      el('location').setAttribute('aria-label', 'Ride details · ' + ride.stage)
      const cue = el('wireCue')
      cue.textContent = !g.moving
        ? 'Tap a side or use ← →'
        : !next
          ? 'Almost there!'
          : next.lane < 0
            ? '← Left'
            : 'Right →'
      cue.className = !g.moving || !next ? '' : next.lane < 0 ? 'goldLine' : 'jadeLine'
      el('leftWire').setAttribute('aria-pressed', String(ride.lane < 0))
      el('rightWire').setAttribute('aria-pressed', String(ride.lane > 0))
      const tag = el('target')
      tag.hidden = !g.moving
      tag.textContent = miss
        ? 'Missed!'
        : ride.streak > 1
          ? ride.streak + ' in a row'
          : ride.progress || ride.line.title
      el('tips').hidden = el('toasts').hidden = el('pickup').hidden = true
      return
    }
    this.clock()
    this.updateCombo()
    const times = g.flick
    if (times.scored >= 0 && times.scored !== this.flickScore) {
      this.flickScore = times.scored
      this.beep(1394, 'cue')
    }
    el('count').textContent = g.sea
      ? g.collectedIslands +
        '/' +
        g.islands.length +
        ' islands' +
        (g.visual < g.d && !g.won ? ' · Durian scaled down' : '')
      : g.count.toLocaleString() + ' picked up'
    this.dist = place(g)
    el('district').textContent = this.dist
    const area = neighbourhood(g.x, g.z)
    el('district').title = area?.title ?? this.dist
    el('location').setAttribute(
      'aria-label',
      g.tricks || g.tekka || g.counter || g.soundwalk
        ? 'Day trip · How to play'
        : 'Map · ' + this.dist + (area ? ' · ' + area.title : ''),
    )
    const cruise = el('cruise')
    cruise.hidden = !g.carriage || g.d > 3.9 || !!g.trial || g.spotting || this.watching
    if (!cruise.hidden) {
      cruise.setAttribute('aria-pressed', String(g.cruise))
      cruise.textContent = g.cruise
        ? 'Stop cruise · ' + Math.round(g.cruiseSpeed * 3.6) + ' km/h'
        : 'Cruise · X'
      cruise.title = 'Follow this carriageway. Steer left and right. Press X to toggle or S to brake.'
    }
    const service = nearbyBus(g)
    el('service').hidden = !service
    if (service) {
      const text = label(service)
      if (el('service').dataset.bus !== text) {
        el('service').innerHTML = '<b>' + escapeHTML(service.route!) + '</b>' + escapeHTML(service.dest!)
        el('service').dataset.bus = text
      }
    }
    const ribbon = el('setWin')
    const win = g.sets.awardAt(g.elapsed)
    ribbon.hidden = !win || g.won
    if (win && ribbon.dataset.name !== win.title) {
      ribbon.dataset.name = win.title
      ribbon.innerHTML =
        icon('star') + '<span>' + win.title + '</span><b>' + win.total + '/' + win.total + '</b>'
    }
    this.displayFinds()
    const closeup = g.showcase > 0
    el('hud').classList.toggle('closeup', closeup || g.won)
    el('tips').hidden = !!meal || g.cruise || g.elapsed > 0.25 || g.sea || g.count > 0
    el('touchLaunch').hidden = !(navigator.maxTouchPoints > 0) || g.outing || g.spotting || !!g.trial || g.sea
    el('pickup').hidden = this.ticker.until <= g.elapsed
    el('toasts').hidden = this.lastMessage <= g.elapsed || closeup || this.watching || g.won
    el('say').hidden = this.saidUntil <= g.elapsed || g.won
    if (g.trial) {
      el('timer').textContent =
        time(Math.max(0, Math.ceil(g.trial.time - g.elapsed))) + '  ·  Reach ' + format(g.trial.target)
      const split = g.ghost?.gap(g.elapsed)
      if (split) el('timer').textContent += ' · ' + split
      el('challenge').innerHTML = icon('timer') + 'End trial'
    }
    if (g.roar) roarBoard(el('timer'), g)
    if (g.spotting)
      el('timer').textContent = 'Plane spotting · ' + g.jetCount + '/3' + (g.jetCount === 3 ? ' ✓' : '')
    if (g.portRun) {
      const count = g.portRun.count(g)
      el('timer').textContent =
        'Port call · ' + count + '/' + cargoManifest.length + (count === cargoManifest.length ? ' ✓' : '')
    }
    // Clear the skyline for the whole arc and net contact. Mobile and
    // landscape both put the objective over the backboard otherwise.
    const liveShot = g.play.last
    const inFlight =
      !!liveShot &&
      g.play.moving.has(liveShot.item.id) &&
      g.elapsed - g.play.kicked < (liveShot.basket ? 1.8 : 1.05)
    el('hud').classList.toggle('inFlight', inFlight)
    const walk = g.walk
    const strolling = walk?.nearby(g)
    if (walk) {
      const board = el('timer')
      const on = strolling && (!walk.done || g.elapsed - walk.completed < 4)
      board.classList.toggle('won', !!on && walk.done)
      board.classList.add('fixture')
      if (on && walk.pictures && !walk.done) {
        if (board.dataset.tray !== String(walk.mask))
          checklist(
            board,
            walk.mask,
            walk.status,
            walk.site.kinds.map((k) => specs[k][0]),
          )
      } else {
        if (board.dataset.tray !== undefined) delete board.dataset.tray
        const text = on ? walk.status : ''
        if (board.textContent !== text) board.textContent = text
      }
    }
    const yard = g.afterSchool
    const playing = yard && Math.hypot(g.x - yard.start.x, g.z - yard.start.z) < 65 && !g.indoors
    if (yard) {
      const board = el('timer')
      board.classList.toggle('won', !!playing && yard.done && !yard.missed)
      board.classList.add('fixture')
      if (playing && yard.name === 'kueh' && !yard.done) {
        const stamp = yard.flavours + (yard.boxed ? 16 : 0)
        if (board.dataset.tray !== String(stamp))
          checklist(
            board,
            stamp,
            yard.status,
            [...pastries, giftBox].map(([name]) => name),
          )
      } else {
        if (board.dataset.tray !== undefined) delete board.dataset.tray
        board.textContent = playing ? yard.status : ''
      }
    }
    const target = el('target')
    if (this.course) {
      const goal = this.course
      if (
        (goal.id && g.taken.has(goal.id)) ||
        (g.sea && goal.kind !== 'island') ||
        (goal.item && expired(g, goal.item))
      )
        this.course = undefined
      else if (!goal.id && Math.hypot(goal.x - g.x, goal.z - g.z) < Math.max(12, g.d * 0.22)) {
        this.notify('Arrived at ' + goal.name)
        this.course = undefined
      }
    }
    this.displayComparison()
    if (this.course || g.tricks || playing || strolling || !this.showRoute || this.watching || g.cruise)
      this.directions.reset(g.sea && !this.course)
    else if (meal) {
      this.directions.goal = meal
      this.directions.next = undefined
    } else this.directions.read(g)
    const hideMarketHints = !this.showRoute && g.meal.rack && g.indoors && !this.course
    const objective =
      !meal &&
      !hideMarketHints &&
      !g.tricks &&
      !this.watching &&
      !g.cruise &&
      (this.course ?? this.directions.goal ?? getObjective(g, this.lastGrowth))
    const detour = el('detour')
    const option = this.showRoute && !this.course && !meal && !this.watching &&
      this.directions.alternative(g, objective || undefined)
    detour.hidden = !option
    if (option) {
      const { name, id, x, z } = option
      detour.textContent = 'Pin ' + name + ' · ' + format(Math.hypot(x - g.x, z - g.z))
      detour.onclick = () => {
        this.course = { name, id, x, z, kind: 'landmark', item: option }
        detour.hidden = true
        this.lastMap = -1
      }
    }
    if (g.portRun?.focus && (!objective || objective.id !== g.portRun.focus.id)) g.portRun.focus = undefined
    if (g.spotting && g.air) g.air.focus = objective ? objective.id : undefined
    target.hidden = !objective
    const cue = cruiseCue(g)
    const exit = el('slip')
    exit.hidden = !cue?.canTurn || cruise.hidden
    if (cue && !exit.hidden) {
      exit.setAttribute('aria-pressed', String(cue.armed))
      exit.title = cue.armed ? 'Cancel this exit · Z' : 'Take this exit · Z'
      exit.textContent = (cue.armed ? '✓ ' : '') + cue.text + '  ·  Z'
    } else if (cue && !this.watching) {
      target.hidden = false
      target.textContent = cue.text
    }
    if (objective) {
      const dx = objective.x - g.x,
        dz = objective.z - g.z
      target.innerHTML =
        '<i style="transform:rotate(' +
        (Math.atan2(dx, -dz) - g.yaw) +
        'rad)">▲</i>' +
        escapeHTML(objective.name) +
        ' · ' +
        format(Math.hypot(dx, dz)) +
        (g.sea ? ' away' : '')
    }
    if (playing && !this.course) {
      const shot = g.play.last
      const flying = shot && shot.item.id === yard.item?.id && g.play.moving.has(shot.item.id) && !yard.scored
      const stage =
        yard.name === 'kueh'
          ? yard.ready
            ? yard.focus &&
              (yard.focus.x - g.x) * Math.sin(g.yaw) - (yard.focus.z - g.z) * Math.cos(g.yaw) < -0.18
              ? 'ontouchstart' in window
                ? 'Double-tap right to turn'
                : 'Tap T to turn'
              : ''
            : ''
          : yard.name === 'slide'
            ? 'Roll straight up'
            : yard.scored && g.elapsed - g.play.scored < 1.04 && !yard.ready
              ? '+500 · Get snacks'
              : flying
                ? 'Watch the shot!'
                : yard.scored
                  ? ''
                  : g.elapsed - g.play.kicked < 4.6
                    ? 'Try again'
                    : 'Roll into the ball'
      if (stage && !yard.done) {
        target.hidden = false
        target.textContent = stage
      }
      if (yard.done && !g.sea && g.elapsed < yard.completed + 3.2) {
        target.hidden = false
        target.textContent = yard.finish
      }
    }
    g.tricks?.panel(g, el('timer'), target)
    // The existing impact chip hides the target and toast while visible.
    this.displayImpact(!this.course && !this.watching && !playing && !strolling && !g.tricks && this.lastMessage <= g.elapsed)
    if (!this.watching && !closeup && !g.won && !el('radar').hidden) this.paintRadar(el('mini') as HTMLCanvasElement)
  }
  paintRadar(canvas: HTMLCanvasElement) {
    const p = canvas.getContext('2d')!,
      g = this.g,
      w = canvas.width,
      h = canvas.height
    const inside = g.indoors
    const range = inside
      ? Math.max(7, 6 * g.d)
      : g.sea
        ? 22000
        : g.cruise
          ? 174
          : g.walk?.nearby(g) && !g.walk.done
            ? Math.max(36, g.d * 6)
            : Math.max(87, g.d * 7)
    const k = w / (2 * range)
    const cx = g.x,
      cz = g.z
    p.fillStyle = '#6ad2e7'
    p.fillRect(0, 0, w, h)
    p.save()
    p.translate(w / 2, h / 2)
    p.rotate(-g.yaw)
    p.scale(k, k)
    p.translate(-cx, -cz)
    const path = drawPaths(p, cx, cz, range)
    if (inside) {
      const rect = (u: number, v: number, l: number, b: number, color: string) =>
        path(
          [
            [u, v],
            [u + l, v],
            [u + l, v + b],
            [u, v + b],
          ].flatMap(([x, y]) => {
            const a = aisle(x, y)
            return [a.x, a.z]
          }),
          color,
        )
      p.fillStyle = '#86c68b'
      p.fillRect(cx - 2 * range, cz - 2 * range, 4 * range, 4 * range)
      rect(-7, -5.8, 42, 13.1, '#fff3d2')
      rect(34, -2.55, 16, 5.1, '#ffcf57')
      rect(49, -19, 6.5, 38, '#fffbea')
      for (let i = 0; i < 10; i++) rect(-6.8 + 4.08 * i, -5.65, 3.94, 2.44, i % 2 ? '#df6751' : '#2e9382')
      for (const table of tables) {
        p.beginPath()
        const a = aisle(table.u, table.v)
        p.arc(a.x, a.z, 0.84, 0, 2 * Math.PI)
        p.fillStyle = '#80b8b4'
        p.fill()
      }
    } else {
      this.radar.paint(p, this.map, range)
      if (g.cruise && g.carriage) {
        const { road, at } = g.carriage
        p.save()
        p.beginPath()
        for (let i = 0; i <= range * 1.45; i += 5) {
          const spot = continuation(road, at + i, g.turnOff)
          const pos = spot.road.point(spot.at)
          if (!i) p.moveTo(pos.x, pos.z)
          else p.lineTo(pos.x, pos.z)
        }
        p.lineJoin = p.lineCap = 'round'
        p.strokeStyle = '#084138'
        p.lineWidth = 10 / k
        p.stroke()
        p.strokeStyle = g.turnOff || road.link ? '#ffda36' : '#63ffce'
        p.lineWidth = 6 / k
        p.stroke()
        p.restore()
      }
      if (g.sea || range >= 1400) {
        for (const s of g.sea ? g.islands : g.special) {
          if (g.taken.has(s.id)) continue
          p.beginPath()
          const ready = g.sea && g.eligible(s)
          p.arc(s.x, s.z, (ready ? 13 : g.sea ? 5.5 : 8) / k, 0, Math.PI * 2)
          p.fillStyle = g.sea ? (ready ? '#ffba16' : '#4f8097') : '#007e76'
          p.fill()
          p.strokeStyle = ready ? '#163649' : '#fff'
          p.lineWidth = (ready ? 4 : 2) / k
          p.stroke()
        }
      }
      if (g.air && !g.sea && Math.hypot(g.x - 14893, g.z + 8314) < 5100) {
        const bins = new Set<string>()
        g.air.near(cx, cz, range, (a) => {
          if (a.k !== -9 || g.taken.has(a.id) || a.lift > Math.max(380, g.d * 1.2)) return
          const key = Math.floor((a.x * k) / 21) + '/' + Math.floor((a.z * k) / 21)
          if (bins.has(key)) return
          bins.add(key)
          p.save()
          p.translate(a.x, a.z)
          p.rotate(-a.yaw)
          p.scale(1 / k, 1 / k)
          p.fillStyle = g.eligible(a) && a.lift <= g.d ? '#ffd524' : '#fff'
          p.strokeStyle = '#16384e'
          p.lineWidth = 1.9
          p.beginPath()
          for (const [x, z] of [
            [12, 0],
            [8, 2],
            [3, 2],
            [-2, 10],
            [-5, 10],
            [-3, 2],
            [-8, 2],
            [-10, 4],
            [-11, -4],
            [-8, -2],
            [-3, -2],
            [-5, -10],
            [-2, -10],
            [3, -2],
            [8, -2],
          ])
            p.lineTo(x, z)
          p.closePath()
          p.stroke()
          p.fill()
          p.restore()
        })
      }
      if (g.mrt && !g.sea && range < 1500) {
        p.fillStyle = '#ab3979'
        for (const it of g.mrt.near(cx, cz, range)) {
          if ((it.k === -6 || it.k === -5) && !g.taken.has(it.id)) {
            p.fillRect(it.x - 7 / k, it.z - 7 / k, 14 / k, 14 / k)
          }
        }
      }
      if (g.traffic && !g.sea) {
        if (range < 750) {
          for (const [u, v, id] of g.traffic.stopsAround(cx, cz, range)) {
            if (Math.abs(u - cx) > range || Math.abs(v - cz) > range || g.taken.has('stop' + id)) continue
            p.fillStyle = '#3185b7'
            p.fillRect(u - 6 / k, v - 6 / k, 12 / k, 12 / k)
          }
        }
        if (range < 1200)
          for (const [u, v] of g.traffic.data.centres) {
            if (Math.abs(u - cx) > range || Math.abs(v - cz) > range) continue
            p.beginPath()
            p.arc(u, v, 8 / k, 0, 2 * Math.PI)
            p.fillStyle = '#eb7539'
            p.fill()
            p.lineWidth = 3 / k
            p.strokeStyle = '#fff'
            p.stroke()
          }
      }
    }
    this.directions.paint(p, g, k)
    const fix =
      this.course ??
      g.roar?.target(g) ??
      g.afterSchool?.target(g) ??
      g.walk?.target(g) ??
      g.portRun?.focus ??
      (g.air?.focus ? g.air.byId.get(g.air.focus) : undefined)
    if (fix) {
      const dx = fix.x - cx,
        dz = fix.z - cz
      const f = Math.min(1, (range * 0.882) / Math.max(1e-6, Math.hypot(dx, dz)))
      p.beginPath()
      p.arc(cx + dx * f, cz + dz * f, 11 / k, 0, Math.PI * 2)
      p.fillStyle = '#ff6454'
      p.fill()
      p.strokeStyle = '#163649'
      p.lineWidth = 4 / k
      p.stroke()
    }
    {
      p.fillStyle = '#ffcb26'
      p.strokeStyle = '#914714'
      p.lineWidth = 3 / k
      for (const a of radarPickups(g, range)) {
        p.beginPath()
        p.arc(a.x, a.z, (inside ? 5.4 : 6) / k, 0, 2 * Math.PI)
        p.fill()
        p.stroke()
      }
    }
    p.translate(g.x, g.z)
    p.scale(1 / k, 1 / k)
    p.rotate(g.yaw)
    const r = 25
    p.beginPath()
    p.moveTo(0, -r)
    p.lineTo(r * 0.75, r * 0.78)
    p.lineTo(0, r * 0.49)
    p.lineTo(-r * 0.75, r * 0.78)
    p.closePath()
    p.fillStyle = '#fc594c'
    p.lineJoin = 'round'
    p.strokeStyle = 'white'
    p.lineWidth = 10
    p.stroke()
    p.fill()
    p.lineWidth = 4
    p.strokeStyle = '#153249'
    p.stroke()
    p.restore()
  }
  close() {
    if (this.travelling) return
    if (this.g.result && this.panel === 'result') return
    if (this.g.result && (this.panel === 'haul' || this.panel === 'retry')) {
      this.show('result')
      return
    }
    this.museum = undefined
    this.dialog.close()
    this.dialog.replaceChildren()
    this.panel = ''
    this.paused = false
  }
  async jump(x: number, z: number, yaw = heading, wait = 0, exact: boolean | ReturnSpot = false, approach?: Destination) {
    const g = this.g
    if (this.travelling || g.cableRide || g.trial || g.roar || g.sea || g.showcase > 0) return
    this.travelling = true
    const notice = this.dialog.querySelector('p')
    if (notice) notice.textContent = 'Loading streets…'
    this.dialog.querySelectorAll('button').forEach((b) => (b.disabled = true))
    try {
      const previousTime = g.streetTime
      g.streetTime += wait
      let landing
      try {
        landing = await this.map.travel(x, z, exact)
      } catch {
        g.streetTime = previousTime
        this.notify('Couldn’t reach that street. Try again in a moment.')
        return
      }
      this.course = approach
      this.directions.reset()
      g.yaw = landing?.yaw ?? yaw
      if (approach) {
        if (approach.route === undefined || !joinRoad(g, approach.route, approach.metres))
          clearViewpoint(g, approach.kind === 'sign' ? approach : undefined)
        this.notify(approach.name)
      }
      this.arrive(g.d < 9 ? (approach?.kind === 'mall' ? -0.21 : approach?.pitch) : undefined)
      this.lastGrowth = g.elapsed
      if (!approach) this.lastMessage = 0
      this.ticker.until = -1
      this.lastMap = -1
    } finally {
      this.travelling = false
      this.close()
    }
  }
  private busFilter = ''
  busList() {
    const input = el('findStop') as HTMLInputElement
    const results = el('stops')
    const g = this.g,
      traffic = g.traffic!
    const stops = directory(traffic, g)
    input.value = this.busFilter
    const show = () => {
      if (this.travelling) return
      this.busFilter = input.value
      const found = searchStops(stops, input.value)
      results.replaceChildren()
      if (!found.length) {
        results.textContent = 'No matching stops. Try the stop code or service number.'
        return
      }
      let offset = 0
      const nextPage = () => {
        for (const { stop, route, dest } of found.slice(offset, offset + 32)) {
          const go = (number: string) => {
            const { x, z, yaw, wait } = stopView(traffic, g, stop, number)
            void this.jump(x, z, yaw, wait, true)
          }
          const card = document.createElement('div')
          card.className = 'entry' + (stop.active ? '' : ' listing')
          const row = document.createElement(stop.active ? 'button' : 'div')
          row.className = 'split food stop'
          row.innerHTML =
            '<b>' +
            escapeHTML(stop.name) +
            '</b><span>' +
            stop.code +
            '</span><small>' +
            escapeHTML(stop.service.road) +
            ' · ' +
            format(stop.distance) +
            ' away</small>' +
            (stop.active
              ? '<small class="arriving">See ' + escapeHTML(route + ' to ' + dest) + ' →</small>'
              : '<small>Service list only</small>')
          if (stop.active) row.onclick = () => go(route)
          card.appendChild(row)
          const lines = document.createElement('div')
          lines.className = 'lines'
          for (const n of stop.routes.split(/\s+/).filter(Boolean)) {
            const to = stop.active && stop.choices.find((t) => t[0] === n)
            const chip = document.createElement(to ? 'button' : 'i')
            chip.textContent = n
            if (to) {
              chip.title = 'See ' + n + ' to ' + to[1] + ' at ' + stop.name
              chip.setAttribute('aria-label', chip.title)
              chip.className = n === route ? 'current' : ''
              chip.onclick = () => go(n)
            }
            lines.appendChild(chip)
          }
          if (stop.active) {
            const share = document.createElement('button')
            share.className = 'link-bus'
            share.setAttribute('aria-label', 'Share the arrival of ' + route + ' at ' + stop.name)
            share.textContent = 'Share ' + route
            share.onclick = () => this.show('share', undefined, { stop, route, dest })
            lines.appendChild(share)
          }
          card.appendChild(lines)
          results.appendChild(card)
        }
        offset += 32
        if (offset < found.length) {
          const button = document.createElement('button')
          button.className = 'action'
          button.textContent = 'More stops · ' + (found.length - offset).toLocaleString('en-SG') + ' left'
          button.onclick = () => {
            button.remove()
            nextPage()
          }
          results.appendChild(button)
        }
      }
      nextPage()
    }
    input.oninput = show
    show()
  }
  explore() {
    const g = this.g
    const card = el('selection')
    const drawChoice = (place?: Destination) => {
      if (!place && this.course) {
        card.hidden = false
        card.innerHTML =
          '<b>Tracking ' + escapeHTML(this.course.name) + '</b><button id="unpin">Clear pin</button>'
        el('unpin').onclick = () => {
          this.course = undefined
          drawChoice()
        }
        return
      }
      card.hidden = !place
      if (!place) return
      const { name, x, z, note, kind, landing, code } = place
      const distance = format(Math.hypot(g.x - x, g.z - z))
      const cancel = this.course?.name === name && this.course.x === x
      const highway = place.route !== undefined ? g.express?.all[place.route] : undefined
      const limit = place.arcade
        ? walkingLimit
        : highway && highway.span(place.metres ?? 0).grade < 0
          ? 4.5
          : 6.3
      const large = (kind === 'terrace' || highway) && g.d > limit
      const link =
        (place.roadKey || kind === 'terrace' || kind === 'park' || place.walk) && !g.trial && !g.roar
          ? roadLink(location.href, place)
          : undefined
      const go = !large && !g.sea && !g.trial && !g.roar && g.showcase === 0
      card.innerHTML =
        '<div><strong>' +
        escapeHTML(name) +
        '</strong><small>' +
        (note ? escapeHTML(note) + ' · ' : '') +
        distance +
        ' away' +
        (large ? ' · Jump at ' + limit + ' m or smaller' : '') +
        '</small>' +
        (place.source
          ? '<a target="_blank" rel="noopener noreferrer" href="' +
            escapeHTML(place.source) +
            '">' +
            (kind === 'block'
              ? 'HDB property data'
              : kind === 'sign'
                ? place.source.includes('data.gov.sg')
                  ? 'LTA sign data'
                  : 'SingaRide map'
                : kind === 'park'
                  ? 'NParks paths'
                  : kind === 'monument'
                    ? 'NHB history'
                    : kind === 'tree'
                      ? 'NParks profile'
                      : 'OSM listing') +
            ' ↗</a>'
          : '') +
        (link ? '<button id="driveLink" type="button">Route link</button>' : '') +
        (place.walk && go ? '<button id="launchWalk" type="button">Start walk</button>' : '') +
        '</div>' +
        (g.trial || place.locked
          ? ''
          : '<button id="track">' + (cancel ? 'Clear pin' : 'Track') + '</button>') +
        (go
          ? '<button class="primary" id="goTo">' + (kind === 'stop' ? 'Services' : 'Jump') + '</button>'
          : '')
      if (place.walk && go) el('launchWalk').onclick = () => this.switchMode(place.walk!)
      if (link) el('driveLink').onclick = () => this.show('share', place)
      if (!g.trial && !place.locked)
        el('track').onclick = () => {
          this.course = cancel ? undefined : place
          this.lastMap = -1
          this.close()
        }
      if (go)
        el('goTo').onclick = () => {
          if (code) {
            this.show('transit')
            const input = el('findStop') as HTMLInputElement
            input.value = code
            input.dispatchEvent(new Event('input'))
          } else if (landing && place.yaw !== undefined) void this.jump(...landing, place.yaw, 0, true, place)
          else if (landing) void this.jump(...landing)
          else void this.jump(x, z)
        }
    }
    const atlas = new AtlasView(this.map, el('atlas') as HTMLCanvasElement, drawChoice)
    drawChoice()
    for (const row of this.dialog.querySelectorAll<HTMLButtonElement>('[data-island]')) {
      row.onclick = () => {
        atlas.showIsland(row.dataset.island!)
        this.dialog.scrollTop = 0
        el('atlas').focus({ preventScroll: true })
      }
    }
    el('zoomIn').onclick = () => atlas.scale(2)
    el('zoomOut').onclick = () => atlas.scale(0.5)
    el('nation').onclick = () => atlas.home()
    el('locate').onclick = () => atlas.here()
    if (!g.sea) {
      const input = el('atlasSearch') as HTMLInputElement
      const buttons = this.dialog.querySelectorAll<HTMLButtonElement>('[data-places]')
      const output = el('placeMatches')
      const filters = this.dialog.querySelector('.place-types')!
      let kind = 'all'
      const results = () => {
        output.replaceChildren()
        output.hidden = kind === 'all' && !input.value.trim()
        for (const b of buttons) b.setAttribute('aria-pressed', String(kind === b.dataset.places))
        input.placeholder =
          kind === 'road'
            ? 'PIE, CTE Exit 2 or Orchard Rd'
            : kind === 'walk'
              ? 'MacRitchie, dogs or otters'
              : kind === 'park'
                ? 'Bishan, Pasir Ris or East Coast'
                : kind === 'terrace'
                  ? 'Joo Chiat Road or Pagoda Street'
                  : kind === 'mall'
                    ? 'Tangs, Bugis+ or Jurong Point'
                    : 'Place, road or postal code'
        if (output.hidden) return
        if ((kind === 'block' || kind === 'deck') && !this.map.housing) {
          output.textContent = 'Loading block addresses…'
          return
        }
        const found = atlas.search(input.value, kind)
        if (!found.length) {
          output.textContent = 'No places found.'
          return
        }
        let offset = 0
        const more = () => {
          for (const t of found.slice(offset, offset + 16)) {
            const button = document.createElement('button')
            button.className = 'atlas-result'
            const detail =
              t.kind === 'tree' || t.kind === 'monument'
                ? t.note
                : t.kind === 'shop'
                  ? 'Shop · ' + t.note
                  : t.note || t.kind
            button.innerHTML =
              '<b>' +
              escapeHTML(t.name) +
              '</b><span>' +
              distanceLabel(Math.hypot(g.x - t.x, g.z - t.z)) +
              '</span><small>' +
              escapeHTML(detail ?? '') +
              '</small>'
            button.onclick = () => {
              atlas.locate(t)
              output.hidden = true
              this.dialog.scrollTop = 0
              el('selection').scrollIntoView?.({ block: 'nearest' })
              el('atlas').focus({ preventScroll: true })
            }
            output.appendChild(button)
          }
          offset += 16
          if (offset < found.length) {
            const next = document.createElement('button')
            next.className = 'atlas-result'
            next.textContent = 'More places · ' + (found.length - offset) + ' left'
            next.onclick = () => {
              next.remove()
              more()
            }
            output.appendChild(next)
          }
        }
        more()
      }
      if (!this.map.housing)
        void this.map.housingReady?.then(() => {
          if (!input.isConnected) return
          if (this.map.housing) results()
          else {
            for (const b of buttons)
              if (b.dataset.places === 'block' || b.dataset.places === 'deck') b.disabled = true
            if (kind === 'block' || kind === 'deck')
              output.textContent = 'Block addresses are unavailable. Other places still work.'
          }
        })
      input.oninput = () => {
        // Keep the filters stationary when browsing categories, but put typed
        // matches next in tab order and above the phone keyboard.
        const anchor = input.value.trim() ? input : filters
        if (output.previousElementSibling !== anchor) anchor.after(output)
        results()
        if (anchor === input) input.scrollIntoView?.({ block: 'start' })
      }
      input.onfocus = results
      for (const b of buttons)
        b.onclick = () => {
          kind = b.dataset.places!
          atlas.focusRoads(kind === 'road')
          results()
        }
      results()
    }
  }
  show(which: string, launch?: Destination, ride?: Arrival) {
    const g = this.g
    const cable = g.cableRide
    const miniTrip = g.orchard || g.tricks || g.tekka || g.counter || g.soundwalk
    if (miniTrip && !['book', 'haul', 'credits', 'trips'].includes(which)) which = 'pause'
    if (cable && ['map', 'challenge', 'transit', 'school', 'share', 'reset'].includes(which)) which = 'pause'
    if (which === 'challenge' && g.trial) which = 'end'
    this.museum = undefined
    let mount = () => {}
    this.dialog.classList.toggle('map-open', which === 'map')
    this.dialog.classList.toggle('trips-open', which === 'trips' || which === 'tours')
    if (which === 'trips') this.tripsFrom = this.panel || 'pause'
    if (which === 'walks') this.walksFrom = this.panel || 'pause'
    this.panel = which
    this.paused = true
    this.cableTouch?.clear()
    this.hush()
    const actions: ((event: MouseEvent) => void)[] = []
    const action = (s: string, fn: (event: MouseEvent) => void, style = '') =>
      '<button class="action ' + style + '" data-a="' + (actions.push(fn) - 1) + '">' + s + '</button>'
    let title = '',
      body = ''
    const cableMenu = () =>
      action('<b>Cable car</b><span>Hop between wires</span>', () => this.show('cable'), 'split')
    const portHunt = () =>
      !g.port || g.portRun
        ? ''
        : action(
            '<b>Port call</b><span>Pasir Panjang · 4 finds</span>',
            () => this.switchMode('port'),
            'split planes',
          )
    const planeHunt = () =>
      action(
        '<b>Plane spotting</b><span>Changi · 3 jets</span>',
        () => this.switchMode('changi'),
        'split planes',
      )
    const seePile = () => action('On my durian', () => this.show('haul'), 'pile-link')
    const nightLap = () =>
      action(
        '<b>Marina Bay Night Lap</b><span>' + (visited('night-lap') ? 'Race again' : 'Race') + '</span>',
        () => this.switchMode('night-lap'),
        'split night-trip',
      )
    const dayTrips = () =>
      action(
        '<b>Day trips</b><span>' +
          trips.filter((t) => visited(t.id)).length +
          '/' +
          trips.length +
          ' stamps</span>',
        () => this.show('trips'),
        'split day-trips',
      )
    const tours = streetTours.filter((id) => id !== 'ferry' || g.port)
    const shortcuts = () =>
      action(
        '<b>Watch &amp; play</b><span>' + tours.length + ' short rides</span>',
        () => this.show('tours'),
        'split',
      )
    const stroll = () =>
      action(
        '<b>Neighbourhood walks</b><span>' +
          walkNames.filter((n) => saves.getItem(walkKey(n))).length +
          '/' +
          walkNames.length +
          '</span>',
        () => this.show('walks'),
        'split',
      )
    const school = () =>
      action('<b>After school</b><span>Kueh, courts & slide</span>', () => this.show('school'), 'split')
    const resume = () => this.close(),
      fresh = () => this.restart()
    const bestRoar = readRoar(saves.getItem(roarKey))
    const confirmAfter = performance.now() + 500
    // A second pointer click can land on the new button without moving.
    const deliberate = (confirm: () => void) => (event: MouseEvent) => {
      if (!event.detail || (event.detail === 1 && performance.now() >= confirmAfter)) confirm()
      else this.dialog.querySelector<HTMLButtonElement>('.primary')?.focus({ preventScroll: true })
    }
    if (miniTrip && which === 'pause') {
      title = g.soundwalk
        ? 'Soundwalk'
        : g.tricks
          ? 'Trick lines'
          : g.tekka
            ? 'Last orders at Tekka'
            : g.counter
              ? 'Kopi Lab'
              : 'Orchard Underground'
      body =
        (g.soundwalk
          ? '<p>' + g.soundwalk.intro + '</p>'
          : (g.tricks?.instructions ??
            g.tekka?.instructions ??
            (g.counter
              ? '<p>Roll over each cup, then follow the arrow on its ticket. Give the bandung and kopi peng milk and ice. Sugarcane takes lime and ice. Missed something? Double back along the aisle. After the stamp, find the pot and bring three hot coffees to the bell.</p>'
              : ''))) +
        action('Resume', resume, 'primary') +
        action(
          g.orchard ? '<b>Back to my roll</b><span>Restore saved progress</span>' : 'Back to my roll',
          () => this.switchMode('play'),
          g.orchard ? 'split' : '',
        ) +
        (g.orchard?.inside
          ? action('<b>Lift to street</b><span>ION Exit 7 · Keep trip haul</span>', () => {
              g.orchard!.exitRequested = true
              resume()
            }, 'split')
          : '') +
        (g.orchard?.instructions(g) ?? '') +
        nightLap() +
        dayTrips() +
        seePile() +
        action('Reset view', () => {
          this.centre()
          resume()
        }) +
        action(g.steady ? 'Enable boost camera' : 'Use steady camera', () => {
          g.steady = !g.steady
          saves.setItem('sgSteady', g.steady ? 'on' : 'off')
          resume()
        }) +
        action('Start over', fresh) +
        action('Map data & credits', () => this.show('credits'), 'plain')
    } else if (cable && (which === 'pause' || which === 'result')) {
      const result = which === 'result'
      if (result) {
        if (cable.newBest) saves.setItem(cable.key, String(cable.best))
        keepGuide(this.guide)
        this.keepsakes?.flush()
      }
      title = result ? g.result : cable.line.title
      body =
        (result
          ? '<div class="large">' +
            g.count +
            ' / ' +
            cable.rings.length +
            '</div><p>' +
            (cable.newBest ? '<b>New best!</b> ' : '') +
            'Best ' +
            cable.best +
            ' · ' +
            cable.longest +
            ' in a row · ' +
            g.elapsed.toFixed(1) +
            ' s</p>'
          : '<p>' +
            cable.intro +
            ' Gold bells are on the left and jade on the right. On touch, hold Brake or Boost. With a keyboard, hold ↑ to go faster, ↓ to brake or Space to boost.</p>') +
        (result ? '' : action('Resume', resume, 'primary')) +
        action('Ride again', fresh, result ? 'primary' : '') +
        action('Try the ' + cable.other.title, () => this.switchMode(cable.other.id)) +
        action('Back to my roll', () => this.switchMode('play')) +
        (result ? '' : action('Map data & credits', () => this.show('credits'), 'plain'))
    } else if (which === 'cable') {
      title = 'Cable car'
      body =
        '<p>Hop between the wires for golden and jade bells. Tap a side or use the arrow keys. Your usual roll stays saved.</p>' +
        cableLines
          .map((line) =>
            action(
              '<b>' +
                line.title +
                '</b><span>' +
                (line.id === 'faber' ? 'Faber Peak to Sentosa' : 'Sensoryscape to Siloso Point') +
                '</span>',
              () => this.switchMode(line.id),
              'split',
            ),
          )
          .join('') +
        action('Back', () => this.show('challenge'), 'plain')
    } else if (which === 'pause') {
      title = 'Take five, lah'
      const goal = g.rally
        ? g.rally.brief
        : g.roar
          ? roarBrief
          : g.walk
          ? g.walk.done
            ? g.walk.site.title + ' ✓ · Try another walk or keep exploring.'
            : g.walk.site.intro
          : g.afterSchool
            ? g.afterSchool.brief
            : g.trial
              ? 'Reach <b>' +
                format(g.trial.target) +
                '</b> in ' +
                time(g.trial.time) +
                '. Your main roll is saved.'
              : g.portRun && !g.sea
                ? g.portRun.count(g) === 4
                  ? 'Manifest complete! Look for an ocean carrier or head for Marina Bay Sands.'
                  : 'Pick up the ferry, a stack, a quay crane and a feeder ship. Collect smaller loads to grow. Still to find · ' +
                    cargoManifest.filter((name) => !g.book.has(name)).join(' · ')
                : g.spotting
                  ? g.jetCount < 3
                    ? 'Catch three kinds of plane. Start with the small jets. Follow the gold marker to your next one.'
                    : 'All three jets! Try the control tower at 324 m or Jewel at 832 m.'
                  : g.sea
                    ? 'Follow the compass to each island. Save the mainland for last.'
                    : g.taken.has('LMarina Bay Sands')
                      ? 'Reach 1.6 km to start island hopping.'
                      : g.indoors
                        ? 'Roll over food in the aisle, then go down the ramp to Seng Poh Road.'
                        : g.d < 16
                          ? 'Try the footpaths for trolleys, shared bikes and ice cream carts.'
                          : g.d < 48
                            ? 'Look for cars and street lamps. Buses fit at 48 m.'
                            : g.d < 220
                              ? 'Roll towards Chinatown. Start with the shophouses and trains.'
                              : 'Collect Marina Bay Sands at 1.36 km. Reach 1.6 km to go island hopping.'
      let mode = ''
      if (g.spotting) mode = action('Back to my roll', () => this.switchMode('play'))
      else if (!g.trial && !g.rally && !g.roar) {
        mode = action(g.quick ? 'Switch to Free Play' : 'Switch to Turbo', () => {
          this.togglePace()
          resume()
        })
        if (!g.countdown && !g.rallyClock && g.elapsed < rollLimit) {
          mode += action(`<b>Switch to Countdown</b><span>${time(Math.ceil(g.remaining))} left</span>`, () => {
            this.togglePace(true)
            resume()
          }, 'split')
        }
        if (!g.outing && !g.countdown) {
          const rally = g.rallyClock ?? new SizeRally(g.d)
          if (rally.target || g.rallyClock) {
            const label = g.rallyClock
              ? `<b>End size rally</b><span>${rally.hits}/${rally.attempts} on time</span>`
              : `<b>Start size rally</b><span>${rally.target} m in ${rally.budget(g.quick)}s</span>`
            mode += action(label, () => {
              g.rallyClock = g.rallyClock ? undefined : rally
              this.clock()
              resume()
            }, 'split')
            mode += '<p>Each size gets a fresh timer. Miss one? Keep rolling to start the next.</p>'
          }
        }
      }
      const mainRoll = !g.trial && !g.spotting && !g.outing
      body = `<p class="status"><b>${format(g.d)}</b> across · Pick up to <b>${pickupLimit(g.d)}</b></p>
   ${mainRoll ? '' : `<p>${goal}</p>`}
   ${action('Resume', resume, 'primary')}${mainRoll ? dayTrips() + `<p>${goal}</p>` : ''}${mode}
   ${g.afterSchool || g.walk || g.roar ? action('Try again', fresh) + action('Back to my roll', () => this.switchMode('play')) : ''}
   ${!g.trial && !g.spotting ? nightLap() + (mainRoll ? '' : dayTrips()) + stroll() + shortcuts() : ''}
   ${
     !g.trial && !g.spotting && !g.outing && !g.sea
       ? action(this.showRoute ? 'Hide route hints' : 'Show route hints', () => {
           this.showRoute = !this.showRoute
           saves.setItem('sgDirections', this.showRoute ? 'on' : 'off')
           this.directions.reset()
           this.lastMap = -1
           resume()
         })
       : ''
   }
   <p class="status">${g.sets.count}/${sets.length} sets · Best streak ${g.bestChain} · ${g.points.toLocaleString()} pts</p>
   ${seePile()}
   <details class="instructions"><summary>How to play</summary>
   <p><a href="/guide.pdf" target="_blank" rel="noopener">Open the illustrated guide</a> · 26 pages · PDF · 13 MB</p>
   <p class="touch">Drag on the left to roll. Drag farther to boost. Use the right side to turn or look up.</p>
   <div class="manual"><span>Roll</span><b>WASD · Arrows</b><span>Turn</span><b>Drag · Q / E</b><span>Look up</span><b>Drag up</b><span>Turn around</span><b>T · Double tap right</b><span>Reset view</span><b>R</b><span>Boost</span><b>Shift · Space</b><span>Flick</span><b>Hold B · Release</b><span>Zoom</span><b>Scroll · + / −</b><span>Map</span><b>M</b><span>Collection</span><b>C</b><span>Cruise</span><b>X · S to brake</b><span>Take exit</span><b>Z</b><span>Day or night</span><b>N</b></div>
   <p><b>Gamepad</b> · Left stick to roll, right to look. A or RT to boost, hold X to flick, B to turn around. Click the right stick to reset the view. Y opens the map, View opens the collection and Menu pauses. LB toggles Cruise and RB takes an exit. D-pad left and right zoom. In menus, use the D-pad and A to choose, B to close. On a turntable, use the right stick to spin and LB or RB to browse.</p>
   <p><b>Flick</b> · Hold B or press and hold the right side of the screen before moving. Aim with the movement controls. Release for a short dash. Scoop up three different kinds of things in one dash for 300 bonus points. Pull back to brake.</p>
   <p>Try Map → Roads. Search ERP to roll under a gantry for free or collect it later. On an expressway, viaduct or tunnel, tap Cruise to follow the road at up to 3.9 m diameter. Steer to either side. Tap an exit to follow the ramp, or tap it again to stay on the main road.</p>
   <p>Roll over things up to a quarter of your diameter. On the radar, gold dots show pickups. The dashed line suggests a Countdown route. A map pin takes priority. Boost against a low roof to climb it.</p>
   ${g.trial || g.spotting ? '' : '<p>Tap the clock or press F for Turbo growth and speed, then again for slower Free Play. Choose Countdown in Pause to race four minutes from the first move. Switching keeps your haul and elapsed time. Take Marina Bay Sands at 1.36 km and grow to 1.6 km to head out to sea.</p>'}
   <p>Chope a seat with tissues. Pair a curry puff with kopi or bandung, or kaya toast with sugarcane. Pass the tray return rack for bonus points.</p>
   <p>Clip a seat or table while small and a drink can fly off. Steer toward the ring to catch it for 180 points before it hits the floor.</p>
   <p>Pin up to three things in Collection to make a postcard. Tap Track beside a landmark you can collect to put it on the compass.</p>
   <p>Double back when the thing you bumped turns gold. You get 250 extra points for coming back in time. Chain pickups within two seconds for up to 12× points. Switch after three of a kind. Golden kopi draws in nearby food for six seconds.</p>
   </details>
   <label class="volume">Volume <input id="volume" type="range" min="0" max="100" step="5" value="${Math.round(mixer.volume * 100)}" aria-valuetext="${Math.round(mixer.volume * 100)}%"></label>
   ${action(mixer.music ? 'Turn music off' : 'Turn music on', () => {
     mixer.setMusic(!mixer.music)
     resume()
     this.notify(mixer.music ? 'Music on' : 'Music off · Effects stay on')
   })}
   ${
     this.controller.capable
       ? action(this.rumble ? 'Turn vibration off' : 'Enable vibration', () => {
           this.rumble = !this.rumble
           saves.setItem('sgRumble', this.rumble ? 'on' : 'off')
           resume()
           this.notify(this.rumble ? 'Gamepad vibration on' : 'Gamepad vibration off')
         })
       : ''
   }
   ${action(g.night ? 'Switch to daylight' : 'Switch to night', () => {
     resume()
     this.toggleNight()
   })}
   ${action('Reset view', () => {
     this.centre()
     resume()
   })}
   ${action(g.steady ? 'Enable boost camera' : 'Use steady camera', () => {
     g.steady = !g.steady
     saves.setItem('sgSteady', g.steady ? 'on' : 'off')
     resume()
     this.notify(g.steady ? 'Steady camera' : 'Boost camera')
   })}
   ${
     g.ghost?.prior
       ? action(g.ghost.enabled ? 'Hide my ghost' : 'Race my ghost', () => {
           g.ghost?.toggle()
           resume()
         })
       : ''
   }
   ${
     g.trial || g.spotting
       ? ''
       : school() +
         cableMenu() +
         planeHunt() +
         portHunt()
   }
   ${g.outing && !g.afterSchool && !g.walk && !g.roar ? action('Back to my roll', () => this.switchMode('play'), 'primary') : ''}
   ${!g.outing && !g.trial && !g.spotting && (this.streetSlot || saves.getItem('sgSave')) ? action(this.streetSlot ? 'Back to the hawker roll' : 'Continue earlier street roll', () => this.switchMode(this.streetSlot ? 'market' : 'street')) : ''}
   ${g.trial ? action('End trial', () => this.show('end')) : action('Start over', () => this.show('reset'))}${action('Map data & credits', () => this.show('credits'), 'plain')}`
    } else if (which === 'reset' || which === 'end') {
      title = which === 'end' ? 'End this trial?' : 'Start over?'
      body =
        '<p>' +
        (which === 'end'
          ? 'Return to your saved free roll.'
          : g.spotting
            ? 'Return to the runway. Your usual roll is safe.'
            : g.outing
              ? 'Return to the shared location. Your usual roll is safe.'
              : 'Restarting deletes your current roll. Your collection stays in the field guide.') +
        '</p>' +
        action('Keep rolling', resume, 'primary') +
        action(
          which === 'end' ? 'Back to free roll' : 'Restart roll',
          which === 'reset' && !g.spotting && !g.outing ? deliberate(fresh) : fresh,
        )
    } else if (which === 'tours') {
      title = 'Watch &amp; play'
      body =
        '<p class="trip-tally">Start steering to take over a short ride. Your own roll stays saved.</p>' +
        '<div class="ride-grid">' +
        tours
          .map((id) => {
            const [place, name, tip, seconds] = tourStops[id]
            return action(
              '<img loading="lazy" width="432" height="288" alt="" src="/rides/' +
                id +
                '.webp"><span class="day-name"><span>' +
                place +
                ' · ' +
                seconds +
                ' s</span><b>' +
                name +
                '</b><small>' +
                tip +
                '</small></span>',
              () => this.switchMode(id),
              id === tours[0] ? 'ride-card primary' : 'ride-card',
            )
          })
          .join('') +
        '</div><div class="long-rides">' +
        action('Watch the whole roll', () => this.switchMode('full'), 'primary') +
        action('Watch the MBS run', () => this.switchMode('watch')) +
        '</div>' +
        action('Back', () => this.show('pause'), 'plain')
    } else if (which === 'trips') {
      const from = this.tripsFrom
      title = 'Day trips'
      const stamped = trips.filter((t) => visited(t.id)).length
      const filter = (id: string, label: string, count: number) =>
        '<button data-trips="' +
        id +
        '" aria-pressed="' +
        (id === 'all') +
        '"' +
        (count ? '' : ' disabled') +
        '>' +
        label +
        ' <b>' +
        count +
        '</b></button>'
      body =
        '<p class="trip-tally">' +
        (stamped === trips.length ? 'All stamps collected!' : 'Earn a stamp on each trip.') +
        ' Your main roll stays saved.</p><div class="trip-filters" role="group" aria-label="Show trips">' +
        filter('all', 'All', trips.length) +
        filter('new', 'To try', trips.length - stamped) +
        filter('done', 'Stamped', stamped) +
        '</div><div class="trip-grid">' +
        trips
          .map(({ id, title, area, caption }) => {
            const done = visited(id)
            return action(
              '<img alt="" width="372" height="135" loading="lazy" src="/trips/' +
                id +
                '.webp">' +
                '<span class="day-name"><span>' +
                area +
                '</span><b>' +
                title +
                '</b><small>' +
                caption +
                '</small></span>' +
                (done ? '<strong aria-label="Complete">✓</strong>' : '<strong aria-hidden="true">›</strong>'),
              () => this.switchMode(id),
              'trip-card' + (done ? ' explored' : ''),
            )
          })
          .join('') +
        '</div>' +
        action('Back', () => this.show(from), 'plain')
      mount = () => {
        const buttons = this.dialog.querySelectorAll<HTMLButtonElement>('[data-trips]')
        const cards = this.dialog.querySelectorAll<HTMLButtonElement>('.trip-card')
        buttons.forEach((b) => {
          b.onclick = () => {
            const value = b.dataset.trips
            buttons.forEach((item) => item.setAttribute('aria-pressed', String(b === item)))
            cards.forEach((card) => {
              card.hidden = value !== 'all' && card.classList.contains('explored') !== (value === 'done')
            })
            this.dialog.scrollTop = 0
          }
        })
      }
    } else if (which === 'walks') {
      const from = this.walksFrom
      title = 'Neighbourhood walks'
      body =
        '<p>Roll up the locals at your own pace. Your main roll stays saved.</p>' +
        walkNames
          .map((key) => {
            const { title, area, icon, task } = walks[key]
            const found = !!saves.getItem(walkKey(key))
            return action(
              '<i aria-hidden="true" class="thumb" style="' +
                badgeStyle(specs[icon][0]) +
                '"></i>' +
                '<span><b>' +
                title +
                '</b><small>' +
                area +
                ' · ' +
                task +
                '</small></span>' +
                (found
                  ? '<strong aria-label="Complete">✓</strong>'
                  : '<strong aria-hidden="true">›</strong>'),
              () => this.switchMode(key),
              'walk-row' + (found ? ' explored' : ''),
            )
          })
          .join('') +
        action('Back', () => this.show(from), 'plain')
    } else if (which === 'school') {
      title = 'After school'
      body =
        '<p>Try the kueh run under the shophouses, score on a court or ride the slide behind Tiong Bahru Market. Your main roll stays saved.</p>' +
        (Object.keys(sessions) as Session[])
          .map((key) => {
            const { title, area, k } = sessions[key]
            return action(
              '<b>' +
                title +
                '</b><span>' +
                area +
                ' · ' +
                (key === 'kueh' ? '4 flavours' : k === 72 ? 'Blk 49' : k === 78 ? '98 cm' : '88 cm') +
                '</span>',
              () => this.switchMode(key),
              'split',
            )
          })
          .join('') +
        action('Back', () => this.show('challenge'), 'plain')
    } else if (which === 'challenge') {
      title = 'Time trials'
      body =
        '<p>Start at Tiong Bahru Market. Your main roll is saved while you race. Move to start the clock. Beat a trial to race a translucent copy of your best run. The gap compares when you reached the same size.</p>' +
        trials
          .map((m, i) =>
            action(
              '<b>' +
                m.title +
                '</b><span>' +
                format(m.target) +
                ' · ' +
                time(m.time) +
                '</span>' +
                (saves.getItem('best' + i)
                  ? '<small>Best ' + escapeHTML(saves.getItem('best' + i)!) + 's</small>'
                  : ''),
              () => this.restart(i),
              'split',
            ),
          )
          .join('') +
        action(
          '<b>One Good Roar</b><span>Merlion Park · ' +
            time(roarTime) +
            '</span>' +
            (bestRoar ? '<small>Best ' + roarLabel(bestRoar) + '</small>' : ''),
          () => this.switchMode('roar'),
          'split',
        ) +
        '<p>Greedy or safe? At Merlion Park the first lion you roll up is your score: a keyring, the cub or the Merlion itself.</p>' +
        (g.spotting
          ? action('Back to my roll', () => this.switchMode('play'))
          : '<p>Want to catch all three jets? Start at ' +
            hunt.diameter +
            ' m on the Changi apron. No time limit.</p>' +
            planeHunt() +
            portHunt() +
            cableMenu() +
            nightLap() +
            dayTrips() +
            stroll() +
            school())
    } else if (which === 'retry') {
      title = 'Start a new countdown?'
      body =
        '<p>Starting a new countdown deletes this roll. Your collection stays in the field guide.</p>' +
        action('Back to results', resume, 'primary') +
        action(
          'Start new countdown',
          deliberate(() => {
            saves.setItem('sgPace', 'countdown')
            fresh()
          }),
        )
    } else if (which === 'result' && g.roar) {
      const run = g.roar.result
      // The dialog can be drawn again after a pause. Record the run once.
      const record = !!run && (this.roarRecord ||= betterRoar(run, bestRoar))
      if (run && record) saves.setItem(roarKey, run.tier + ':' + run.time.toFixed(1))
      const next = prizes[(run?.tier ?? -1) + 1]
      title = g.result
      body =
        (run
          ? '<div class="large roar-prize"><i class="thumb" style="' +
            badgeStyle(prizes[run.tier].name) +
            '"></i>' +
            prizes[run.tier].name +
            '</div><p>Banked in ' +
            run.time.toFixed(1) +
            ' s at ' +
            format(g.d) +
            (record ? ' · Personal best!' : bestRoar ? ' · Best ' + roarLabel(bestRoar) : '') +
            '</p>'
          : '<div class="large">' + format(g.d) + '</div><p>No lion this time. Even a keyring counts.</p>') +
        '<p>' +
        (!run
          ? 'Bank a keyring early, or grow to 9.28 m for the cub.'
          : next
            ? 'Next time, steer round it and hold out for the ' +
              next.name +
              ' at ' +
              requirement(next.need) +
              '.'
            : 'The biggest lion in the park. Now bank it faster.') +
        '</p>' +
        action('Try again', fresh, 'primary') +
        action('Back to my roll', () => this.switchMode('play'))
    } else if (which === 'result' && g.timedOut) {
      title = 'Time’s up!'
      body =
        '<div class="large">' +
        format(g.d) +
        '</div><p>' +
        g.count.toLocaleString() +
        ' pickups · ' +
        g.landmarks +
        ' landmarks · ' +
        g.collectedIslands +
        ' islands</p><p>Best streak ' +
        g.bestChain +
        ' · ' +
        g.points.toLocaleString() +
        ' pts' +
        '.<span class="roomy"> Take this durian into Free Play and keep rolling as long as you like.</span></p>' +
        chit(g) +
        // Both choices stay in reach however long the chit runs.
        '<div class="keep-actions">' +
        action(
          'Continue in Free Play',
          () => {
            g.freePlay()
            this.setPace()
            resume()
            this.notify('Free Play · Still rolling!')
          },
          'primary',
        ) +
        action('Try another 4 minutes', g.outing ? fresh : () => this.show('retry')) +
        '</div>'
    } else if (which === 'result') {
      title = g.result

      body =
        '<div class="large">' +
        (g.won ? '🏆' : format(g.d)) +
        '</div><p>' +
        (g.won
          ? 'Singapore and all 21 named offshore islands are yours!'
          : g.trial!.title +
            ' · ' +
            g.elapsed.toFixed(1) +
            ' s' +
            (g.ghost?.record ? ' · Personal best!' : '')) +
        '</p><p>' +
        g.count.toLocaleString() +
        ' pickups · ' +
        g.landmarks +
        ' landmarks · ' +
        g.finds.length +
        ' finds</p><p>' +
        g.sets.count +
        ' of ' +
        sets.length +
        ' sets this roll · Best streak ' +
        g.bestChain +
        ' · ' +
        g.points.toLocaleString() +
        ' pts' +
        '</p>' +
        (g.trial
          ? action('Try again', () => this.restart(trials.indexOf(g.trial!)), 'primary') +
            action('Back to free roll', fresh)
          : (g.spotting || g.outing ? action('Back to my roll', () => this.switchMode('play')) : '') +
            action('Roll again', fresh, 'primary') +
            action('View collection', () => this.show('book')))
    } else if (which === 'haul') {
      title = 'On my durian'
      const models = haul(this.view)
      body = `<section class="displayCase">
      <div id="exhibit"></div>
      <div class="turnBtns">
      <button id="older" aria-label="Previous pickup">‹</button>
      <strong id="displayName" aria-live="polite"></strong>
      <button id="newer" aria-label="Next pickup">›</button></div>
      <b id="displaySize"></b><p id="notes"></p>
      <small>Drag or use arrow keys to rotate${this.controller.connected ? ' · Right stick to turn, LB / RB to browse' : ''}</small></section>
      <button class="action primary" id="card">Make a postcard</button>
      <div id="paper" hidden></div>
      <button class="action" id="whole" hidden>See the whole pile</button>
      <button class="action" id="listView">Collection</button>
      ${
        models.length > 1
          ? '<h2>Still stuck on</h2><div class="list pile-list">' +
            models
              .slice(1)
              .map(
                (item, i) =>
                  '<button class="row found" data-pile="' +
                  (i + 1) +
                  '"><i class="thumb" style="' +
                  badgeStyle(item.name) +
                  '"></i><b>' +
                  escapeHTML(item.name) +
                  '</b><span>View</span></button>',
              )
              .join('') +
            '</div>'
          : ''
      }`
      mount = () => {
        const viewer = (this.museum = new Turntable())
        el('exhibit').appendChild(viewer.canvas)
        let current = 0
        const all = this.dialog.querySelectorAll<HTMLButtonElement>('[data-pile]')
        const show = (n: number) => {
          current = (n + models.length) % models.length
          const item = models[current]
          viewer.select(item)
          el('displayName').textContent = item.name
          el('notes').textContent = item.description
          el('displaySize').textContent = item.measure
          el('whole').hidden = current === 0
          el('card').hidden = current !== 0
          el('paper').replaceChildren()
          el('paper').hidden = true
          all.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.pile) === current)))
          this.dialog.scrollTop = 0
        }
        el('older').hidden = el('newer').hidden = models.length === 1
        el('older').onclick = () => show(current - 1)
        el('newer').onclick = () => show(current + 1)
        el('whole').onclick = () => show(0)
        el('listView').onclick = () => this.show('book')
        all.forEach((b) => (b.onclick = () => show(+b.dataset.pile!)))
        el('card').onclick = () => {
          const image = postcard(g, models[0].description, viewer.cutout())
          const paper = el('paper')
          const link = document.createElement('button')
          link.textContent = 'Save PNG'
          link.className = 'action primary'
          link.onclick = () => savePostcard(image)
          image.setAttribute(
            'aria-label',
            'Durian Roll postcard · ' + models[0].description + ' · ' + models[0].measure,
          )
          paper.replaceChildren(image, link)
          paper.hidden = false
          paper.scrollIntoView?.({ block: 'nearest' })
        }
        show(0)
      }
    } else if (which === 'book') {
      title = 'Collection'
      // Keep the rows, counts and pictures together if a save merges another tab's finds.
      const guide = { ...this.guide }
      const { first, all, tickets, open, found } = collection(g, this.map, guide)
      const totals = sets.map((s) => s.items.filter((name) => guide[name]).length)
      const completed = totals.filter((n, i) => n === sets[i].items.length).length
      const setList = sets
        .map((set, i) => {
          const n = totals[i],
            total = set.items.length
          return (
            '<button data-section="set' +
            i +
            '" aria-pressed="false" class="' +
            (n === total ? 'complete' : '') +
            '"><span>' +
            set.title +
            '</span><b>' +
            n +
            '/' +
            total +
            '</b></button>'
          )
        })
        .join('')
      const card = (item: typeof first) => {
        const index = open.indexOf(item)
        const detail = item.key.startsWith('service/')
          ? '<small>' + escapeHTML(item.key.split('/').slice(2).join('/')) + '</small>'
          : ''
        return (
          '<button class="row found" data-exhibit="' +
          index +
          '" aria-pressed="false">' +
          '<i class="thumb" style="' +
          badgeStyle(
            item.key.startsWith('service/')
              ? singleDeck(item.key.split('/')[1])
                ? 'Single-decker'
                : 'Double-decker'
              : item.name,
          ) +
          '"></i><b>' +
          escapeHTML(item.name) +
          detail +
          '</b><span>View</span></button>'
        )
      }
      body = `<section id="keepsakes" aria-label="My keepsakes"></section>
        <section class="displayCase">
        <div id="exhibit"></div>
        <div class="turnBtns">
          <button id="previous" aria-label="Previous model">‹</button>
          <strong id="displayName" aria-live="polite"></strong>
          <button id="following" aria-label="Next model">›</button>
        </div>
        <b id="displaySize"></b><p id="notes"></p>
        <small>Drag or use arrow keys to rotate${this.controller.connected ? ' · Right stick to turn, LB / RB to browse' : ''}</small>
        </section>
        ${seePile()}
        <p><b>${found.length} of ${all.length} collected.</b> The sizes below show when you can pick up each item.</p>
        <input id="findExhibit" type="search" aria-label="Search collection" placeholder="Search the collection">
        <div id="bookFilters"><button data-section="all" aria-pressed="true">All</button><button data-section="found">Found</button><button data-section="sites">Landmarks</button><button data-section="rail">MRT</button><button data-section="sea">Islands</button>${g.port ? '<button data-section="port">Port</button>' : ''}</div>
        <details id="setList"><summary>Singapore sets · ${completed} / ${sets.length}</summary>
        <p>Choose a set for a clue. Finds carry over between rolls.</p>
        <div>${setList}</div></details>
        <section id="setClue" role="status" hidden><div id="setStamp"></div><span id="setHint"></span></section>
        <p id="noneHere" role="status" hidden></p>
        <div id="entries" class="list">${
          card(first) +
          tickets.map(card).join('') +
          found.map(card).join('') +
          all
            .filter((a) => !a.known)
            .map(
              ({ exhibit, threshold }) =>
                '<div class="row">' +
                icon('grow') +
                '<b>' +
                escapeHTML(exhibit.name) +
                '</b><span>' +
                threshold +
                '</span></div>',
            )
            .join('')
        }</div>`
      mount = () => {
        const search = el('findExhibit') as HTMLInputElement
        const sections = this.dialog.querySelectorAll<HTMLButtonElement>('[data-section]')
        const list = Array.from(el('entries').children) as HTMLElement[]
        const siteNames = new Set(
          [...g.special, ...downtownItems(g), ...malls.values(), ...g.footbridges.filter(isSite)].map(
            (t) => t.name,
          ),
        )
        const railNames = new Set(g.mrt?.items.map((t) => t.name))
        const islandNames = new Set(g.islands.map((t) => t.name))
        const picker = el('setList') as HTMLDetailsElement
        const clue = el('setClue')
        let section = 'all'
        let set: CollectionSet | undefined
        const entries = [...open, ...all.filter((a) => !a.known).map((a) => a.exhibit)]
        directions(g, entries, list, (target) => {
          this.course = target
          this.lastMap = -1
          this.close()
        })
        const filter = () => {
          let count = 0
          const query = (search.value || '').trim().toLowerCase()
          const words = query.split(/\s+/)
          list.forEach((node, i) => {
            const item = entries[i]
            const show =
              set?.items.includes(item.key) ||
              section === 'all' ||
              (section === 'found' && i < open.length) ||
              (section === 'sites' && siteNames.has(item.name)) ||
              (section === 'port' && harbourTypes.some((t) => t.name === item.name)) ||
              (section === 'rail' && railNames.has(item.name)) ||
              (section === 'sea' && islandNames.has(item.name))
            node.hidden = !show || !words.every((w) => (item.name + ' ' + item.key).toLowerCase().includes(w))
            if (!node.hidden) count++
          })
          el('entries').hidden = count === 0
          const note = el('noneHere')
          if (set && !query && count < set.items.length) {
            const missing = set.items.filter((name) => !entries.some((e) => e.key === name))
            note.textContent = 'Map data unavailable for: ' + missing.join(' · ')
            note.hidden = false
          } else {
            note.hidden = count !== 0
            if (!count) note.textContent = 'No matching finds.'
          }
        }
        sections.forEach(
          (b) =>
            (b.onclick = () => {
              section = b.dataset.section!
              const index = section.startsWith('set') ? Number(section.slice(3)) : -1
              set = sets[index]
              picker.open = false
              clue.hidden = !set
              if (set) {
                search.value = ''
                const stamp = set.items.reduce((bits, name, i) => (guide[name] ? bits | (1 << i) : bits), 0)
                const progress = totals[index] + '/' + set.items.length
                checklist(el('setStamp'), stamp, set.title + ' · ' + progress, set.items)
                el('setHint').textContent = set.hint
                clue.classList.toggle('complete', totals[index] === set.items.length)
              }
              sections.forEach((c) => c.setAttribute('aria-pressed', String(b === c)))
              filter()
              if (set) {
                picker.querySelector('summary')!.focus({ preventScroll: true })
                picker.scrollIntoView?.({ block: 'start' })
              }
            }),
        )
        search.oninput = filter
        const table = (this.museum = new Turntable())
        const prev = el('previous'),
          next = el('following')
        const buttons = this.dialog.querySelectorAll<HTMLButtonElement>('[data-exhibit]')
        el('exhibit').appendChild(table.canvas)
        this.keepsakes ??= new Keepsakes(this.guide)
        const updateShelf = shelf(el('keepsakes'), this.keepsakes, open, (i) => select(i))
        let index = 0
        const select = (i: number) => {
          index = (i + open.length) % open.length
          const model = open[index]
          this.lastModel = model.key
          updateShelf(model)
          table.select(model)
          el('displayName').textContent = model.name
          el('displaySize').textContent = model.measure
          el('notes').textContent = model.description
          buttons.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.exhibit) === index)))
          this.dialog.scrollTop = 0
        }
        prev.onclick = () => select(index - 1)
        next.onclick = () => select(index + 1)
        if (open.length < 2) {
          prev.hidden = true
          next.hidden = true
        }
        buttons.forEach(
          (b) =>
            (b.onclick = () => {
              select(Number(b.dataset.exhibit))
              table.canvas.focus({ preventScroll: true })
            }),
        )
        select(
          Math.max(
            0,
            open.findIndex((item) => item.key === this.lastModel),
          ),
        )
      }
    } else if (which === 'map') {
      title = 'Singapore'
      const district = neighbourhood(g.x, g.z)
      const disabled = g.trial || g.roar || g.sea || g.showcase > 0
      const back = this.map.previous
      body =
        (g.sea || !district
          ? ''
          : '<div class="atlas-here">' + icon('pin') + escapeHTML(district.title) + '</div>') +
        '<canvas id="atlas" width="950" height="640" tabindex="0" aria-label="Singapore map. Drag or use arrow keys to pan. Use plus and minus to zoom, then press Enter to select a place."></canvas>' +
        (!disabled && back
          ? action('Return to previous spot', () => this.jump(back.x, back.z, back.yaw, 0, back))
          : '') +
        '<div class="mapTools"><button id="nation">' +
        icon('map') +
        'Island</button><button id="locate">' +
        icon('pin') +
        'Find me</button><button id="zoomOut" aria-label="Zoom out">−</button><button id="zoomIn" aria-label="Zoom in">+</button></div>' +
        '<div id="selection" hidden></div>' +
        (g.sea
          ? ''
          : '<div class="legend"><span>Hawker centre</span><span>Landmark</span><span>Bus stop</span><span>MRT</span><span>Heritage tree</span><span>Monument</span><span>Expressway</span><span>Tunnel</span></div>' +
            '<input id="atlasSearch" type="search" aria-label="Search the Singapore map" placeholder="Place, road or postal code">' +
            '<div class="place-types" role="group" aria-label="Filter map places"><button data-places="all">All</button><button data-places="road">Roads</button><button data-places="walk">Walks</button><button data-places="park">Parks</button><button data-places="block">Flats</button><button data-places="deck">Void decks</button><button data-places="tree">Trees</button><button data-places="monument">Monuments</button><button data-places="mall">Malls</button><button data-places="shop">Shops</button><button data-places="terrace">Shophouses</button><button data-places="sign">Signs</button></div>' +
            '<div id="placeMatches" hidden></div>') +
        '<p class="mapHint">' +
        (disabled
          ? g.sea
            ? 'Gold islands are ready. Blue ones need a bigger durian. Above 1.9 km the map draws your durian smaller. The circle compares both at the same scale. Tap an island to inspect it.'
            : g.trial || g.roar
              ? 'Fast travel is off during a trial.'
              : 'Wait for the hotel to land before fast travel.'
          : 'Choose Roads, then zoom in and tap a street or its name. Track it or jump there. Zoom closer for bus stops.') +
        '</p>'
      if (g.sea) {
        body +=
          '<div class="isleList">' +
          g.islands
            .filter((o) => !g.taken.has(o.id))
            .map((o) => {
              const ready = g.eligible(o)
              return (
                '<button data-island="' +
                o.id +
                '" class="' +
                (ready ? 'eligible' : '') +
                '"><b>' +
                escapeHTML(o.name) +
                '</b><span>' +
                (ready ? 'Ready' : 'Needs ' + distanceLabel(o.s * 4)) +
                '</span></button>'
              )
            })
            .join('') +
          '</div>'
      }
      if (!disabled) {
        body +=
          '<div class="destinations places">' +
          action('Hawker centres', () => this.show('food')) +
          action('Bus stops', () => this.show('transit')) +
          action('MRT stations', () => this.show('rail')) +
          action('Downtown towers', () => this.show('towers')) +
          action('Share my view', () => this.show('share')) +
          '</div>'
        body +=
          '<div class="destinations">' +
          [
            ...spots.slice(0, 16),
            ...g.special.slice(3).map((l) => [l.name, ...landingPlace(l)] as [string, number, number]),
            ...spots.slice(16),
          ]
            .map(([s, x, z]) => action(String(s), () => this.jump(Number(x), Number(z))))
            .join('') +
          '</div>'
      }
    } else if (which === 'share') {
      const route = launch && roadLink(location.href, launch)
      title = ride ? 'Share bus ' + escapeHTML(ride.route) : route ? 'Share this route' : 'Share this spot'
      const url = ride ? arrivalLink(location.href, ride) : (route ?? rollLink(location.href, g))
      const message = ride
        ? '<p><b>' +
          escapeHTML(ride.stop.name) +
          ' · ' +
          ride.stop.code +
          '</b><br>' +
          escapeHTML(ride.route + ' to ' + ride.dest) +
          '</p><p>Start beside the stop as the bus pulls in. This simulated trip begins in Free Play and leaves your saved roll alone.</p>'
        : route && launch
          ? '<p><b>' +
            escapeHTML(launch.name) +
            '</b><br>' +
            escapeHTML(launch.note ?? '') +
            '</p><p>' +
            (launch.walk
              ? walks[launch.walk].intro
              : launch.ramp !== undefined
                ? 'Start in Cruise and take this exit.'
                : launch.route !== undefined
                  ? 'Start in Cruise on this approach.'
                  : 'Start with a fresh durian at this viewpoint.') +
            ' This link keeps your saved roll separate.</p>'
          : '<p>Give someone a fresh durian at this location, size and heading. The link keeps your collection, clock and save private.</p>'
      body =
        message +
        '<input readonly type="text" id="spotLink" aria-label="Location link"><div role="status" id="copyState"></div>' +
        action(
          'Copy link',
          async () => {
            const input = el('spotLink') as HTMLInputElement
            try {
              await navigator.clipboard.writeText(url)
              el('copyState').textContent = 'Copied!'
            } catch {
              input.focus()
              input.select?.()
              el('copyState').textContent = 'Select and copy the link above.'
            }
          },
          'primary',
        ) +
        (ride
          ? action('Back to stops', () => this.show('transit'))
          : action('Back to map', () => this.show('map')))
      mount = () => {
        const input = el('spotLink') as HTMLInputElement
        input.value = url
        input.onclick = () => input.select?.()
      }
    } else if (which === 'rail' || which === 'towers') {
      const rail = which === 'rail'
      title = rail ? 'MRT stations' : 'Downtown towers'
      const list = (rail && g.mrt ? stationVisits(g.mrt) : downtownItems(g)).sort(
        (a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z),
      )
      body =
        '<p>' +
        (rail
          ? 'Jump to an entrance or elevated station. Try EW18 Redhill to see a train. Each carriage and section of viaduct comes off separately.'
          : 'Jump to a tower at street level. Pick it up to read its story in the collection.') +
        '</p>' +
        action('Back to map', () => this.show('map'), 'primary') +
        '<input type="search" id="findPlace" aria-label="Search destinations" placeholder="' +
        (rail ? 'Try EW18 or Redhill' : 'Try Oasia or OCBC') +
        '"><p id="noneHere" hidden>No matching places.</p>' +
        list
          .map((it) =>
            action(
              '<i class="thumb" style="' +
                badgeStyle(it.name) +
                '"></i><b>' +
                escapeHTML(('code' in it ? it.code + ' · ' : '') + it.name) +
                '</b><small>' +
                format(Math.hypot(it.x - g.x, it.z - g.z)) +
                ' away · ' +
                (g.taken.has(it.id) ? 'Collected' : 'Collect at ' + requirement(it.s * 4)) +
                '</small>',
              () => this.jump(...landingPlace(it)),
              'split food geocard',
            ),
          )
          .join('')
      mount = () => {
        const field = el('findPlace') as HTMLInputElement
        const rows = Array.from(this.dialog.querySelectorAll<HTMLButtonElement>('button.geocard'))
        field.oninput = () => {
          const words = field.value.toLowerCase().trim().split(/\s+/)
          let count = 0
          for (const row of rows) {
            row.hidden = !words.every((w) => row.textContent?.toLowerCase().includes(w))
            if (!row.hidden) count++
          }
          el('noneHere').hidden = count !== 0
        }
      }
    } else if (which === 'transit') {
      title = 'Bus stops'
      body =
        '<p>Find a road, stop or service. Tap any green number to watch that bus arrive. Try 33 at Blk 18, 106 at Bayfront or an electric 107 at UIC Bldg. Arrivals are simulated. Grey numbers are for reference.</p>' +
        action('Back to map', () => this.show('map'), 'primary') +
        '<input id="findStop" type="search" aria-label="Find a bus stop" placeholder="Try 33, 03509 or Bayfront"><div id="stops"></div>'
    } else if (which === 'food') {
      title = 'Hawker centres'
      const food = (g.traffic?.data.centres || [])
        .slice()
        .sort(([x, z], [u, v]) => Math.hypot(x - g.x, z - g.z) - Math.hypot(u - g.x, v - g.z))
      body =
        '<p>' +
        food.length +
        ' locations from NEA, nearest first. Arrive on a nearby footpath or open space. Tiong Bahru has an upstairs aisle for small durians.</p>' +
        action('Back to map', () => this.show('map'), 'primary') +
        '<input id="findFood" type="search" aria-label="Find a hawker centre" placeholder="Try Maxwell or Bedok"><p id="noCentres" hidden>No matching centres.</p>' +
        food
          .map(([x, z, name, n]) =>
            action(
              '<b>' +
                escapeHTML(name) +
                '</b><small>' +
                format(Math.hypot(x - g.x, z - g.z)) +
                ' away · ' +
                n +
                ' cooked food stalls</small>',
              async () => {
                const tiong = name === 'Tiong Bahru Market'
                await this.jump(tiong ? start.x : x, tiong ? start.z : z)
              },
              'split food',
            ),
          )
          .join('')
      mount = () => {
        const field = el('findFood') as HTMLInputElement
        const buttons = this.dialog.querySelectorAll<HTMLButtonElement>('button.food')
        field.oninput = () => {
          const terms = field.value.toLowerCase().trim().split(/\s+/)
          let n = 0
          buttons.forEach((button, i) => {
            button.hidden = !terms.every((term) => food[i][2].toLowerCase().includes(term))
            if (!button.hidden) n++
          })
          el('noCentres').hidden = n !== 0
        }
      }
    } else {
      title = 'Map data & credits'
      body = `<p>Durian Roll uses a map derived from <a href="https://github.com/garfield-oo7/fly-around-sg" target="_blank">Fly Around SG</a> by garfield-oo7 and contributors. Map © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a> under ODbL 1.0.</p>
   <p>Physical <a href="/map/erp.json" target="_blank">ERP frames</a> use LTA DataMall ERP Gantry, September 2026, under the Singapore Open Data Licence and © OpenStreetMap contributors (ODbL 1.0) via Fly Around SG. Prices are fictional.</p>
   <p>Contains LTA, HDB and <a href="https://data.gov.sg/datasets/d_4a086da0a5553be1d89383cd90d07ecd/view" target="_blank">NEA hawker centre data</a> and <a href="https://data.gov.sg/datasets/d_68a42f09f350881996d83f9cd73ab02f/view" target="_blank">stall counts</a> under the Singapore Open Data Licence. Also uses Google Open Buildings heights, Meta and WRI canopy data, ESA WorldCover and GEDTM30 terrain.</p>
   <p><a href="/map/FOOTBRIDGES.txt" target="_blank">Pedestrian bridges</a> and the three <a href="/map/ECOLINKS.txt" target="_blank">wildlife crossings</a> use mapped paths and outlines. The <a href="/map/VERGES.txt" target="_blank">roadside trees</a> use estimated canopy heights. Planting, supports and signs are illustrative.</p>
   <p>Ten expressways, major roads and selected bus paths use OpenStreetMap via BBBike. There are 210 mapped exit choices, 207 with numbers. Solid gold traces surface roads and bridges. Dashes follow tunnels. <a href="/map/PASSAGES.txt" target="_blank">Covered streets and estimated clearances</a>. <a href="/map/EXPRESSWAYS.txt" target="_blank">Road data and licence</a>.</p>
   <p><a href="/map/JUNCTIONS.txt" target="_blank">Additional signs and crossings</a> use LTA Traffic Sign, Traffic Signal Aspect, Taxi Stop and School Zone from data.gov.sg, Singapore Open Data Licence 1.0. We estimate lettering from the road network.</p>
   <p>Street names, taxi points, trees, paving, road markings, signals, pedestrian bridges and building details use the <a href="https://singaride.com/map-data/" target="_blank">SingaRide map</a> by Rajiv Cheriyan, including LTA and Overture Maps contributors. Proportions of 34 civic landmarks follow SingaRide’s <a href="https://github.com/rajivjc/singaride" target="_blank">MIT-licensed models</a>. Signal cycles are simulated. <a href="/map/RIDE.txt" target="_blank">Credits and adapted data under ODbL 1.0</a>.</p>
   <p>Subzones from URA Master Plan 2025, Heritage Trees from NParks and Monuments from the National Heritage Board via data.gov.sg. <a href="/map/NEIGHBOURHOODS.txt" target="_blank">Sources and Singapore Open Data Licence</a>.</p>
   <p>Search residential blocks by address or postal code using HDB Property Information, HDB Existing Building and OpenStreetMap. <a href="/map/HDB.txt" target="_blank">Block records, sources &amp; estimates</a></p>
   <p>Estate paths and courts use Fly Around SG and OpenStreetMap. Contains HDB Car Parks Outlines and Carpark Information, URA Parking Lot, NParks Park Facilities and NEA Recycling Bins via data.gov.sg. <a href="/map/GROUNDS.txt" target="_blank">Sources, estimates and licences</a>.</p>
   <p>Walkers and animals are simulated. Paths and neighbourhood types use NParks, URA and LTA data via data.gov.sg, Fly Around SG, SingaRide and OpenStreetMap. <a href="/map/HABITATS.txt" target="_blank">Paths, estimates and sources</a>. Crowd sizes follow LTA DataMall ridership, with thanks to <a href="https://github.com/agrimsingh/straits-rush" target="_blank">Straits Rush</a> by Agrim Singh. <a href="/map/CROWDS.txt" target="_blank">Crowd sources</a>.</p>
   <p>Park names and visit points use NParks paths, parks and nature reserves and URA Master Plan 2025 parks via data.gov.sg. <a href="/map/PARKS.txt" target="_blank">Park names and sources</a>.</p>
   <p>Extra park trees use estimated canopy positions and heights. Flowering, species and grass are illustrative. <a href="/map/PARK-CANOPY.txt" target="_blank">Park canopy data and licences</a>.</p>
   <p><a href="/map/CRUMBS.txt" target="_blank">Small street finds</a> follow mapped public footpaths, parks and estate approaches. The items are invented.</p>
   <p>The <a href="/map/FOREST.txt" target="_blank">rainforest trails</a> use NParks paths and amenities, URA reserve boundaries and trees from Fly Around SG. The forest and wildlife are illustrated.</p>
   <p>Roof styles and building uses draw on OpenStreetMap and URA’s Master Plan 2025 Building layer. <a href="/map/SKYLINE.txt" target="_blank">Roof and building data</a>.</p>
   <p>Shophouses use URA’s Master Plan 2025 conserved buildings, conservation areas and land use from data.gov.sg under the Singapore Open Data Licence, plus SingaRide height estimates. The five-foot ways and colours are illustrated. <a href="/map/ROWS.txt" target="_blank">Sources, licences and downloads</a>.</p>
   <p>Shop names and positions come from © OpenStreetMap contributors. The signs and displays are illustrative. <a href="/map/SHOPS.txt" target="_blank">Shopfront credits and data</a>.</p>
   <p>Contains <a href="https://data.gov.sg/datasets/d_3f172c6feb3f4f92a2f47d93eed2908a/view" target="_blank">LTA Bus Stop</a> information accessed on 30 December 2026 via data.gov.sg under the <a href="https://data.gov.sg/open-data-licence" target="_blank">Singapore Open Data Licence</a>. <a href="/map/TRANSPORT.txt" target="_blank">Shelter codes, models and assumptions</a>.</p>
   <p>Selected stop and service information © Land Transport Authority, via <a href="https://github.com/cheeaun/sgbusdata" target="_blank">Chee Aun’s SG Bus Data</a>. The directory covers 5,208 stops. Service listings are available for 4,722. Destination displays use abbreviated terminus names. Vehicle types and arrivals are simulated. <a href="/map/BUS_TURNS.txt" target="_blank">Local bus paths and turn data</a> use OpenStreetMap via BBBike. Stop name casing checked upstream with SimplyGo / TransitLink. <a href="/map/streets/CREDITS.txt" target="_blank">Island-wide street sources</a>.</p>
   <p>The upstairs food centre is an original interpretation of Tiong Bahru Market at 30 Seng Poh Road. The playable aisle represents part of its 83 cooked food stalls.</p>
   <p>The market, street, bus, jet and wave effects were made with OpenAI Sound.</p>
   <p>The 129,861 building records include estimated heights from Google Open Buildings 2.5D Temporal and matched HDB data. Street props, shops, architecture and terrain are stylised for play. Local streets use a level surface. Expressway grades and tunnel depths are estimates. Terrain appears at city scale.</p><p>At sea the camera compresses the durian above 1.9 km. The comparison circle shows the island and durian at the same scale. The gold line marks one quarter of your diameter. Islands use their longest mapped span. Each one adds growth based on its area.</p>
   <p><a href="/map/BEACHES.txt" target="_blank">Beaches and shallows</a> use OpenStreetMap beach polygons from Fly Around SG. The waves and sand are illustrated. <a href="/map/beaches.bin" download>Beach data</a> · <a href="/map/build_beaches.py" download>Converter</a></p>
   <p>The <a href="/map/HARBOUR.txt" target="_blank">working port</a> uses Fly Around SG’s adapted map, including OpenStreetMap and Open Buildings. Ships follow simulated routes.</p>
   <p>Find the <a href="/swarm/river-run/SOURCES.txt" target="_blank" rel="noopener">Singapore River Run sources</a> and <a href="/swarm/river-run/river.json" download>river survey</a> in the game.</p>
   <p>Day trips use illustrated interiors, shortened paths and simulated departures. <a href="/trips/SOURCES.txt" target="_blank" rel="noopener">Day trip maps and sources</a> · <a href="/swarm/orchard-underground/credits.txt" target="_blank" rel="noopener">Orchard MRT sources</a> · <a href="https://www.jewelchangiairport.com/en/getting-to-jewel.html" target="_blank" rel="noopener">Jewel visitor information</a> · <a href="/swarm/seletar/SOURCES.txt" target="_blank" rel="noopener">Seletar flight sources</a>.</p>
   <p>Changi T1–T4, gates, runways and taxiways use OpenStreetMap geometry. T5 is under construction in this snapshot. CAAS 2025 totals inform the simulated flights. The Skytrain and apron traffic follow scripted routes. LTA statistics inform the road fleet. Both agencies publish via data.gov.sg under the Singapore Open Data Licence. <a href="/map/CHANGI.txt" target="_blank">Airport sources</a> · <a href="/map/TRANSPORT.txt" target="_blank">Street fleet</a>.</p>
   <p>Selected street exits and elevated sections of the North South and East West lines, including the Changi branch, use <a href="https://github.com/satviksinha/sg-mrt" target="_blank">Singapore’s MRT in 3D</a> by Satvik Sinha and contributors, LTA and OpenStreetMap contributors (ODbL 1.0). Train schedules and station details are simulated. <a href="/map/MRT.txt" target="_blank">Rail sources and licences</a>.</p>
   <p>See the <a href="/map/CBD.txt" target="_blank">downtown building notes</a>, <a href="/map/MALLS.txt" target="_blank">shopping streets</a>, <a href="/map/CIVIC.txt" target="_blank">landmark sources</a>, <a href="/map/CABLE.txt" target="_blank">cable car lines</a> and <a href="/map/build_canopy.py" download>tree map converter</a>. Tower signs are stylised. Some towers use proposed designs.</p>
   <p><a href="/map/CREDITS.txt" target="_blank">Data sources, licences & downloads</a> · <a href="/map/build_map.py" download>Map converter</a> · <a href="/notices.txt" target="_blank">Software & fonts</a></p>${action('Back', () => this.show('pause'))}`
    }
    if (which === 'result') body += seePile()
    this.dialog.innerHTML =
      '<article>' +
      (which === 'result' ? '' : btn('close', 'Close')) +
      '<h1 id="menuTitle">' +
      title +
      '</h1>' +
      body +
      '</article>'
    this.dialog
      .querySelectorAll<HTMLButtonElement>('[data-a]')
      .forEach((b) => (b.onclick = actions[Number(b.dataset.a)]))
    const volume = this.dialog.querySelector<HTMLInputElement>('#volume')
    if (volume)
      volume.oninput = () => {
        mixer.setVolume(Number(volume.value) / 100)
        volume.setAttribute('aria-valuetext', volume.value + '%')
        if (!this.sound) {
          mixer.setOn(true, !this.watching)
          this.setSound()
        }
        this.enable()
        this.beep(700)
      }
    if (el('close')) el('close').onclick = resume
    mount()
    if (which === 'transit') this.busList()
    if (which === 'map') this.explore()
    if (!this.dialog.open) this.dialog.showModal()
    // The picker opens where the short rides start, even on a short screen.
    if (which === 'tours')
      this.dialog.querySelector<HTMLButtonElement>('.ride-card')?.focus({ preventScroll: true })
    if (which === 'reset' || which === 'retry' || (which === 'result' && g.timedOut))
      this.dialog.querySelector<HTMLButtonElement>('.primary')?.focus({ preventScroll: true })
    this.dialog.scrollTop = 0
  }
}
