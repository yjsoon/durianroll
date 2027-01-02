import { isTrip, leaveTrip, stampTrip, tripFor, withReturnSlot } from './day-trips'
import { clearSeat } from './cargo'
import { rowVisit, teaPitch } from './row-visits'
import { Turn } from './controller'
import { Walk, walkName, walkRadius } from './walks'
import { Roar, roarIntro, roarPitch, roarStart } from './roar'
import { sessionName, AfterSchool } from './after-school'
import { cruiseControl, joinRoad, takeExit } from './road-level'
import { deckLimit } from './void-deck'
import { flatName } from './housing'
import { precinct } from './swarm/block-stories'
import { findPark, parkPitch } from './parks'
import { findMall } from './malls'
import { CableRide, chosenLine } from './cable-ride'
import { clearViewpoint, readLocation, rollLink } from './location'
import { TrialGhost } from './ghost'
import { saves, session, readCollection, readRoll, inventory } from './saves'
import { restoreResume, saveResume } from './swarm/rail-resume'
import { markDemoReturn } from './swarm/return-ticket'
import { announce } from './swarm/quota-rescue'
import { holdDeparture, routeQuota } from './swarm/trip-quota'
import { guardRoll, keepGuide, progress } from './swarm/parallel-save'
import { direct } from './swarm/landing'
import { PortRun, portStart } from './port-run'
import { planeHunt } from './changi'
import { Game, trials, rollLimit, type Overview, type Sky } from './game'
import { Hud, setup, el, offerRetry, showLaunchError, watchLaunch } from './hud'
import { View } from './view'
import { load, IslandMap, startStreets } from './map'
import { clamp } from './geo'
import type { Network } from './traffic'
import { isSite } from './districts'
import { streetStarts, isStreetTour, stops } from './street-tour'
import { findArrival, stopView } from './bus-stops'
import { Watch } from './watch'
let launchTimer: ReturnType<typeof setTimeout>
async function launch() {
  const opening = tripFor(new URLSearchParams(location.search))
  setup(opening)
  launchTimer = watchLaunch()
  const visitor = opening?.id
  if (visitor === 'night-lap') return (await import('./night-lap')).launch()
  if (visitor === 'mandai-wings') return (await import('./swarm/mandai-wings')).launch()
  if (visitor === 'supertrees') return (await import('./swarm/supertrees')).launchGrove()
  if (visitor === 'skyville') return (await import('./swarm/skyville')).launch()
  if (visitor === 'container-port') return (await import('./swarm/container-port')).launchPort()
  if (visitor === 'seletar') return (await import('./swarm/seletar')).launchSeletar()
  if (visitor === 'river-run') return (await import('./swarm/river-run')).launchRiver()
  if (visitor === 'kallang-wave') return (await import('./swarm/kallang-wave')).launch()
  if (visitor === 'southern-ferry') return (await import('./swarm/southern-ferry')).launchFerry()
  const game = new Game()
  // A standalone interior runs before the outdoor map starts. On departure
  // the same player, renderer and rolling cargo continue at the airport.
  let interior: View | undefined
  if (visitor === 'jewel-interior') {
    const { play } = await import('./swarm/jewel-interior')
    interior = new View(game)
    await play(interior)
    session.removeItem('sgTrial')
    history.replaceState(null, '', withReturnSlot(rollLink(location.href, game)))
    clearTimeout(launchTimer)
    launchTimer = watchLaunch()
  }
  const requested = new URLSearchParams(location.search)
  // A dedicated trip owns its spawn and timer, even on a shared URL with
  // older map, replay or trial arguments. Jewel has already handed off.
  const outing = !!opening && !interior
  if (outing)
    for (const k of [...requested.keys()]) {
      if (!['trip', 'save', 'webgl', 'lite', 'return'].includes(k)) requested.delete(k)
    }
  const rally = visitor === 'junction-rally' ? await import('./swarm/junction-rally') : undefined
  rally?.prepare(requested)
  if (requested.get('momentum') === 'fresh')
    game.fresh = new (await import('./swarm/fresh-momentum/surge')).Fresh()
  const film = requested.get('watch')
  let tour = isStreetTour(film) ? film : undefined
  const params = tour ? new URLSearchParams(streetStarts[tour]) : requested
  const preference = params.get('pace') === 'turbo' ? 'quick' : params.get('pace') ?? saves.getItem('sgPace')
  const full = params.get('watch') === 'full'
  let watching = !!tour || full || params.get('watch') === 'mbs'
  if (markDemoReturn(requested, watching, saves.getItem)) {
    // Carry the selected roll into any trip opened from a demonstration.
    const url = new URL(location.href)
    url.search = requested.toString()
    window.history?.replaceState(null, '', url.href)
  }
  game.spotting = !watching && params.get('changi') === '1'
  let here = (watching && !tour) || game.spotting ? undefined : readLocation(params)
  if (!watching && !game.spotting && params.get('port') === '1') {
    game.portRun = new PortRun()
    here = portStart
  }
  const trip =
    !watching && !game.spotting && !here && params.get('trip') === 'orchard-underground'
      ? await import('./swarm/orchard-underground')
      : undefined
  if (trip) {
    here = trip.start
    game.orchard = new trip.Route()
    el('firstTip').textContent = 'Orchard Underground · Roll into Exit 7 at ION.'
  }
  const tricks =
    !watching && !game.spotting && !here && visitor === 'trick-lines'
      ? await import('./swarm/trick-lines')
      : undefined
  if (tricks) {
    here = tricks.start
    el('firstTip').textContent = tricks.intro
  }
  const tekka = visitor === 'little-india' ? await import('./swarm/little-india') : undefined
  if (tekka) {
    here = tekka.start
    game.tekka = new tekka.Market(() => stampTrip('little-india'))
    el('firstTip').textContent = tekka.intro
  }
  const listening = visitor === 'soundwalk' ? await import('./swarm/soundwalk') : undefined
  if (listening) {
    here = listening.entry
    game.soundwalk = listening.begin(game)
    el('firstTip').textContent = game.soundwalk.intro
  }
  const counter = visitor === 'kopi-lab'
  if (counter) {
    // A new counter run uses the usual market spawn and never reads or writes the current roll.
    el('firstTip').textContent = 'Pick a cup and follow the ingredient arrows.'
    game.counter = true
  }
  const stroll = !watching && !game.spotting && !here ? walkName(params.get('walk')) : undefined
  if (stroll) {
    game.walk = new Walk(stroll)
    here = game.walk.site.start
  }
  if (!watching && !game.spotting && !here && params.get('roar') === '1') {
    game.roar = new Roar()
    here = roarStart
  }
  const yard = !watching && !game.spotting && !here ? sessionName(params.get('play')) : undefined
  if (yard) {
    game.afterSchool = new AfterSchool(yard)
    here = game.afterSchool.start
  }
  const line = !watching && !game.spotting && !here ? chosenLine(params.get('cable')) : undefined
  if (line) {
    const ride = (game.cableRide = new CableRide(line))
    here = ride.start
    const best = Number(saves.getItem(ride.key))
    if (Number.isInteger(best) && best > 0 && best <= ride.rings.length) ride.best = best
  }
  const route = !watching && !game.spotting && !here ? params.get('road')?.trim() : undefined
  const postal =
    (!watching || tour) && !route && !game.spotting && !here && /^\d{6}$/.test(params.get('postal') ?? '')
      ? params.get('postal')
      : null
  const mall =
    !watching && !game.spotting && !here && !route && !postal ? findMall(params.get('mall')) : undefined
  if (mall) {
    const [x, z] = mall.landing
    here = { x, z, yaw: mall.yaw, d: 2, hall: false }
  }
  const row =
    !watching && !game.spotting && !here && !route && !postal ? rowVisit(params.get('row')) : undefined
  if (row) here = row
  const park =
    !watching && !game.spotting && !here && !route && !postal ? findPark(params.get('park')) : undefined
  if (park) here = park
  const busRequest = !watching && !game.spotting && !here && !route && !postal && params.has('bus')
  const signRequest =
    !watching && !game.spotting && !here && !route && !postal && !busRequest ? params.get('sign') : null
  game.outing = !!here || counter
  const trial =
    watching || game.spotting || game.outing || route || postal || busRequest || signRequest
      ? null
      : (params.get('trial') ?? session.getItem('sgTrial'))
  // The first street edition saved a position on the old ground plane.
  // Keep it available as its own slot while new games start upstairs.
  const streetSlot = requested.get('save') === 'street'
  const slot = streetSlot ? 'sgSave' : 'sgMarketSave'
  const roll = guardRoll(slot)
  if (trial !== null) game.trial = trials[Number(trial)]
  game.countdown =
    !watching && !game.spotting && !game.outing && !game.trial && preference === 'countdown'
  game.quick = !outing && (game.countdown || preference === 'quick')
  // Shared night links change the view for this visit only. A race has
  // its own permanent night sky and never changes the ordinary preference.
  const lighting = requested.get('night')
  game.night = !outing && (lighting === '1' || (lighting !== '0' && saves.getItem('sgNight') === 'on'))
  const steady = saves.getItem('sgSteady')
  game.steady =
    steady === null ? !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches : steady === 'on'
  if (game.trial) game.ghost = new TrialGhost(game.trial)
  const guide: Record<string, boolean> = readCollection()
  if (!outing && (here || tour || streetSlot || game.spotting)) {
    el('loadtext').textContent = 'Finding your place in Singapore…'
    el('firstTip').textContent = 'Pick up objects up to a quarter of your diameter.'
  }
  if (tour) el('firstTip').textContent = stops[tour][2] + ' Take over any time.'
  else if (watching)
    el('firstTip').textContent = full
      ? 'From a tissue packet at Tiong Bahru to all 22 islands.'
      : 'Watch the durian roll from Tiong Bahru to Marina Bay Sands.'
  else if (game.cableRide) {
    el('loadtext').textContent = game.cableRide.session
    el('firstTip').textContent = game.cableRide.intro
  } else if (park) {
    el('loadtext').textContent = park.name
    el('firstTip').textContent = 'Follow the path and pick up the little things on the ground.'
  } else if (game.walk) {
    el('loadtext').textContent = game.walk.site.area + ' · ' + game.walk.site.title
    el('firstTip').textContent = game.walk.site.intro
  } else if (game.roar) {
    el('loadtext').textContent = 'Merlion Park · One Good Roar'
    el('firstTip').textContent = roarIntro
  } else if (game.afterSchool) {
    el('loadtext').textContent = game.afterSchool.site.area + ' · ' + game.afterSchool.site.title
    el('firstTip').textContent = game.afterSchool.intro
  } else if (busRequest) {
    el('loadtext').textContent = 'Finding your bus stop…'
    el('firstTip').textContent = 'Watch the doors, then roll off to explore the neighbourhood.'
  } else if (route) {
    el('loadtext').textContent = 'Finding your road…'
    el('firstTip').textContent =
      params.get('cruise') === '1'
        ? 'Tap Cruise or press X to take over. Tap an exit or press Z to turn.'
        : 'On an expressway, tap Cruise or press X to follow traffic. Tap an exit or press Z to take it.'
  }
  const dataLoading = Promise.all([
    load<Overview>('overview'),
    load<{ sky: Sky[] }>('sky'),
    game.cableRide ? undefined : load<Network>('life'),
    document.fonts.ready,
  ])
  const view = interior ?? new View(game)
  if (/[?&]perf\b/.test(location.search)) void import('./perf-panel').then((m) => m.perfPanel(view.renderer))
  view.ferryTour = tour === 'ferry'
  const [data, { sky }, network] = await dataLoading
  el('loadtext').textContent = 'Loading buildings and streets…'
  const startAt = interior ? undefined : direct(here, data.chunks)
  // Only ask for the confirmed starting tiles. The worker can fetch and
  // unpack them while the main thread builds the hall and city meshes.
  const firstMap = game.cableRide ? undefined : startStreets(data, game.d, startAt)
  const map = new IslandMap(view.scene, game, data, sky)
  view.map = map
  if (game.cableRide) {
    el('loadtext').textContent = 'Stringing up the bells…'
    try {
      await view.startCable()
    } catch (error) {
      console.warn('Cable outing unavailable', error)
      game.cableRide = undefined
      here = undefined
      game.outing = false
      game.countdown = preference === 'countdown'
      game.quick = game.countdown || preference === 'quick'
      await map.init()
      await map.jump(-4066.7, 1452, true)
      game.d = view.d = 0.6
      game.yaw = Math.PI
      game.roof = 0
      clearViewpoint(game)
      game.outing = true
      view.arrive()
    }
  } else await map.init(network, startAt, firstMap)
  if (!game.port) game.portRun = undefined
  if (game.spotting) {
    game.d = view.d = planeHunt.diameter
    game.quick = false
    game.yaw = planeHunt.yaw
    await map.jump(...planeHunt.at, true)
    view.arrive()
  }
  // Address lookup runs entirely against the bundled directory. Ordinary
  // starts don't wait for it, and an unknown code leaves the usual save active.
  const road = route ? map.roads.find(route) : undefined
  if (rally && !road?.landing) throw new Error('ECP approach unavailable')
  if (road?.landing) {
    const [x, z] = road.landing
    here = { x, z, yaw: road.yaw ?? 0, d: rally ? 0.6 : 2, hall: false }
    game.outing = true
  }
  if (postal) await map.housingReady
  const home = postal ? map.housing?.byPostal.get(postal) : undefined
  if (home && (!tour || home[11])) {
    here = { x: home[8], z: home[9], yaw: -home[10], d: 0.85, hall: false }
    game.outing = true
  }
  const arrival = busRequest && game.traffic ? findArrival(game.traffic, game, params) : undefined
  if (arrival && game.traffic) {
    const { x, z, yaw, wait } = stopView(game.traffic, game, arrival.stop, arrival.route)
    game.streetTime += wait
    here = { x, z, yaw, d: 1.15, hall: false }
    game.outing = true
  }
  if (signRequest) await map.signsReady
  const street = signRequest ? game.corners?.find(signRequest) : undefined
  if (street) {
    here = street
    game.outing = true
    el('firstTip').textContent = street.sign.stop + ' · Roll up the sign at 12.64 m.'
  }
  if (here && !game.cableRide) {
    const key = Math.floor(here.x / 2048) + '_' + Math.floor(here.z / 2048)
    if (data.chunks.includes(key)) {
      game.d = view.d = here.d
      // One Good Roar has its own clock and a single pace for every run.
      game.quick = game.countdown = !outing && !game.roar && params.get('pace') === 'countdown'
      game.yaw = here.yaw
      await map.jump(here.x, here.z, true, watching)
      game.onDeck = here.hall
      if (game.walk && !game.walk.hasFinds(game)) {
        await map.settleStreets(walkRadius)
        // Shoppers and animals stream in as the player moves. Count what the
        // loaded surveys hold along the whole route before refusing a walk.
        if (!game.walk.hasFinds(game, true))
          return offerRetry(game.walk.site.title + ': some finds didn’t load.', true)
      }
      if (game.afterSchool && !game.afterSchool.bind(game)) game.afterSchool = undefined
      const expressId = road?.route ?? (params.has('carriage') ? Number(params.get('carriage')) : undefined)
      if (expressId === undefined || !joinRoad(game, expressId, road?.metres))
        clearViewpoint(game, street?.sign)
      map.dirty = true
      const roll = interior?.shell.quaternion.clone()
      view.arrive()
      if (roll) view.shell.quaternion.copy(roll)
      if (street) view.tilt = -0.05
      if (precinct(home)) view.tilt = -0.14
      if (mall) view.tilt = -0.21
      if (game.walk) view.tilt = game.walk.site.pitch
      if (game.roar) view.tilt = roarPitch
      if (tekka) view.tilt = tekka.start.pitch
      if (row) view.tilt = row.pitch
      if (park) view.tilt = parkPitch
      if (game.afterSchool?.name === 'kueh') view.tilt = teaPitch
      if (road?.pitch !== undefined) view.tilt = road.pitch
      if (road && game.carriage && !game.countdown && params.get('cruise') === '1') {
        cruiseControl(game)
        if (params.get('exit') === '1') takeExit(game)
      }
    } else {
      game.afterSchool = undefined
      game.walk = undefined
      game.roar = undefined
      game.outing = false
      game.countdown = !game.trial && preference === 'countdown'
      game.quick = game.countdown || preference === 'quick'
    }
  }
  if (tour && (!game.outing || (tour === 'deck' && !home?.[11]))) {
    tour = undefined
    watching = false
    game.outing = false
    game.countdown = preference === 'countdown'
    game.quick = game.countdown || preference === 'quick'
  }
  const save = (leaving = false) => {
    if (watching) return
    keepGuide(guide)
    hud.keepsakes?.flush()
    if (game.spotting || game.outing) return
    if (game.won) {
      roll.clear()
      return
    }
    // Don't create a slot for an untouched game. A rally or one-off pace
    // can start before movement, and ending a saved rally must stick too.
    // A map jump moves a roll without starting its clock.
    if (game.trial) return
    if (!game.moving && !game.elapsed && !roll.hasProgress && !game.rallyClock && !game.hops && !(leaving && params.has('pace')))
      return
    const { x, z, d, bank, yaw, count, elapsed, landmarks, sea, collectedIslands } = game
    // An idle tab never writes, and a tab the player has left never
    // replaces a roll that another tab has since continued.
    roll.save(progress(game), () =>
      JSON.stringify({
        version: 4,
        deliveries: [...game.delivery.opened],
        shifted: game.shunt.save(game),
        drinks: game.delivery.saveDrinks(),
        countdown: game.countdown,
        quick: game.quick,
        rallyClock: game.rallyClock,
        finds: game.finds,
        order: game.order,
        trail: game.trail.strokes,
        bestChain: game.bestChain,
        points: game.points,
        trayReturned: game.meal.returned || undefined,
        kopiLeft: game.kopiLeft,
        roof: game.roof,
        x,
        z,
        d,
        bank,
        yaw,
        count,
        elapsed,
        streetTime: game.streetTime,
        resume: saveResume(game),
        water: game.buoyancy?.save(),
        onDeck: game.onDeck,
        carriage: game.carriage?.road.id,
        landmarks,
        sea,
        collectedIslands,
        ...inventory(game),
        rotation: view.shell.quaternion.toArray(),
        sticky: view.stickers.map((o) => ({
          item: o.userData.item,
          p: (o.userData.finalPos ?? o.userData.seat ?? o.position).toArray(),
          q: (o.userData.finalRot ?? o.quaternion).toArray(),
          d: o.userData.d,
          s: o.userData.original,
          at: o.userData.at,
          reclaimed: o.userData.reclaimed || undefined,
        })),
      }),
    )
  }
  let changing = false
  // A full browser store keeps the newest roll only in this tab. Ask before
  // a page change drops it, and return to the menu if the player stays.
  const held = (leave: () => void) =>
    holdDeparture(hud.dialog, () => hud.show(game.result ? 'result' : 'pause'), leave)
  const restart = (mode?: number, force = false) => {
    if (changing) return
    if (mode === undefined) {
      // A reset can follow a discovery before the six-second autosave.
      keepGuide(guide)
      hud.keepsakes?.flush()
    } else save(true)
    // Clearing a slot is the reset itself, never part of asking first.
    if (!force && held(() => restart(mode, true))) return
    if (mode === undefined && !game.trial && !game.spotting && !game.outing) roll.clear()
    changing = true
    if (mode === undefined) session.removeItem('sgTrial')
    else session.setItem('sgTrial', String(mode))
    const url = new URL(location.href)
    url.searchParams.delete('pace')
    if (tour && mode === undefined) {
      url.search = streetStarts[tour]
      if (streetSlot) url.searchParams.set('save', 'street')
    }
    if (game.outing && game.countdown) url.searchParams.set('pace', 'countdown')
    if (mode !== undefined) {
      url.searchParams.delete('tricks')
      url.searchParams.delete('orders')
      url.searchParams.delete('kopi')
      url.searchParams.delete('trip')
      for (const k of [
        'changi',
        'play',
        'cable',
        'port',
        'bus',
        'stop',
        'at',
        'heading',
        'deck',
        'd',
        'postal',
        'sign',
        'mall',
        'row',
        'walk',
        'roar',
        'park',
        'road',
        'carriage',
        'cruise',
        'exit',
      ])
        url.searchParams.delete(k)
    }
    if (mode === undefined) url.searchParams.delete('trial')
    else url.searchParams.set('trial', String(mode))
    location.replace(url.href)
  }
  const switchMode = (mode: string, force = false) => {
    if (changing) return
    save(true)
    if (!force && held(() => switchMode(mode, true))) return
    changing = true
    const url = new URL(location.href)
    url.searchParams.delete('pace')
    url.searchParams.delete('trip')
    url.searchParams.delete('night')
    if (isTrip(mode)) return leaveTrip(mode, undefined, force)
    if (outing && mode === 'play') return leaveTrip(undefined, undefined, force)
    url.searchParams.delete('tricks')
    url.searchParams.delete('orders')
    url.searchParams.delete('kopi')
    for (const k of [
      'sign',
      'play',
      'cable',
      'at',
      'heading',
      'deck',
      'd',
      'postal',
      'mall',
      'row',
      'walk',
      'roar',
      'park',
      'road',
      'carriage',
      'cruise',
      'exit',
      'bus',
      'stop',
    ])
      url.searchParams.delete(k)
    if (game.outing) session.removeItem('sgTrial')
    if (walkName(mode)) {
      session.removeItem('sgTrial')
      url.searchParams.delete('trial')
      url.searchParams.set('walk', mode)
    }
    if (mode === 'roar') {
      session.removeItem('sgTrial')
      url.searchParams.delete('trial')
      url.searchParams.set('roar', '1')
    }
    if (chosenLine(mode)) {
      session.removeItem('sgTrial')
      url.searchParams.delete('trial')
      url.searchParams.set('cable', mode)
    }
    const yard = sessionName(mode)
    if (yard) {
      session.removeItem('sgTrial')
      url.searchParams.delete('trial')
      url.searchParams.set('play', yard)
    }
    if (mode === 'port') {
      session.removeItem('sgTrial')
      url.searchParams.delete('trial')
      url.searchParams.set('port', '1')
    } else url.searchParams.delete('port')
    if (mode === 'changi') {
      session.removeItem('sgTrial')
      url.searchParams.delete('trial')
      url.searchParams.set('changi', '1')
    } else url.searchParams.delete('changi')
    if (mode === 'full' || isStreetTour(mode)) url.searchParams.set('watch', mode)
    else if (mode === 'watch') url.searchParams.set('watch', 'mbs')
    else url.searchParams.delete('watch')
    if (mode === 'street') url.searchParams.set('save', 'street')
    if (mode === 'market') url.searchParams.delete('save')
    location.replace(url.href)
  }
  if (tricks) tricks.enter(game, view)
  const hud = new Hud(
    game,
    map,
    restart,
    switchMode,
    guide,
    streetSlot,
    (tilt) => {
      view.arrive()
      if (tilt !== undefined) view.tilt = tilt
    },
    () => view.centreCamera(),
    view,
  )
  announce((text) => hud.notify(text))
  if (
    counter ||
    ((params.get('kopi') === 'lab' || params.get('orders') === 'kopi') &&
      !watching &&
      !game.outing &&
      !game.spotting &&
      !game.trial)
  )
    view.kopi = (await import('./swarm/kopi-lab')).openCounter(view, hud)
  let watch: Watch | undefined
  if (watching)
    watch = new Watch(
      hud,
      view,
      () => {
        if (!tour || !watch) return switchMode('play')
        clear()
        t = watch.driver.duration
        watch.release()
        view.ferryTour = false
        watch = undefined
        watching = false
        game.moving = game.boosting = false
        game.vx = game.vz = 0
        hud.notify('Your turn! Your saved roll is safe.')
        hud.update(t)
        then = performance.now()
        // A reloaded tab should start the same outing under manual control.
        const start = new URL(location.href)
        start.search = streetStarts[tour]
        if (streetSlot) start.searchParams.set('save', 'street')
        window.history?.replaceState(null, '', start.href)
      },
      full,
      tour,
    )
  game.pickup = (t) => {
    if (!watching && (t.k !== -1 || isSite(t))) guide[t.name] = true
    view.attach(t)
    hud.picked(t)
    if (t.k === -3) save()
  }
  const rolling = !watching && !game.spotting && !game.outing && !game.trial
  const restored = rolling && readRoll(slot, game)
  if (rolling) roll.loaded(restored ? progress(restored) : undefined)
  if (restored) {
    const {
      taken,
      matchWins,
      rotation,
      sticky,
      water,
      trail,
      finds,
      carriage,
      deliveries,
      shifted,
      drinks,
      resume,
      ...state
    } = restored
    // Keep the restored diameter and inventory stable until the player
    // gives the first input. Street and hall animation can still run.
    Object.assign(game, state, { moving: false })
    if (carriage !== undefined) joinRoad(game, carriage, undefined, true)
    if (params.has('pace')) {
      // A launch pace can't start a countdown on a roll past the limit. A
      // countdown that already ran out there must still end on reload.
      game.countdown = preference === 'countdown' && (game.countdown || game.elapsed < rollLimit)
      if (game.countdown) game.rallyClock = undefined
      game.quick = game.countdown || preference === 'quick'
    }
    if (game.countdown && !game.remaining) game.result = 'Time’s up!'
    hud.setPace()
    for (const id of taken) game.taken.add(id)
    game.service.advance(game.elapsed, game.taken)
    game.delivery.restore(game, deliveries)
    game.shunt.restore(game, shifted)
    restoreResume(game, resume)
    game.delivery.restoreDrinks(game, drinks)
    for (const id of matchWins) game.play.wins.add(id)
    for (const stroke of trail) game.trail.write(stroke)
    for (const item of finds.reverse()) game.remember(item)
    game.sets.clearAwards()
    game.lastFind = -10
    hud.lastGrowth = game.elapsed
    view.homeYaw = game.yaw
    view.d = game.visual
    await Promise.all([
      map.canopy?.settle(),
      map.request(Math.floor(game.x / 2048) + '_' + Math.floor(game.z / 2048)),
    ])
    if (!game.indoors && game.d <= deckLimit) {
      await map.prepareAddress(game.x, game.z)
      game.underBlock = game.deckAt(game.x, game.z, game.d)
      game.underLink = undefined
    }
    map.dirty = true
    if (water) game.buoyancy?.restore(game, water)
    if (rotation && sticky) {
      view.shell.quaternion.fromArray(rotation).normalize()
      for (const saved of sticky) {
        view.last = -1
        view.attach({ ...saved.item, x: game.x, z: game.z }, true)
        const o = view.stickers.at(-1)!
        // Older games could park pieces in the area now reserved for
        // the permanent face. Keep that souvenir on a free patch.
        const direction = o.position.clone().fromArray(saved.p).normalize()
        if (clearSeat(direction, saved.s)) {
          o.position.fromArray(saved.p)
          o.userData.direction.copy(direction)
          o.quaternion.fromArray(saved.q).normalize()
        }
        o.userData.d = saved.d
        o.userData.original = saved.s
        if (typeof saved.at === 'number' && saved.at >= 0 && saved.at <= game.elapsed)
          o.userData.at = saved.at
        o.userData.reclaimed = saved.reclaimed === true
      }
      view.sparks.clear()
      view.pop = 0
    } else
      for (const id of taken.slice(-30)) {
        const it = [...map.startup, ...game.special].find((i) => i.id === id)
        if (it && it.s >= game.visual * 0.03) view.attach(it)
      }
    hud.notify('Welcome back to ' + (game.sea ? 'the islands!' : 'Singapore!'))
  }
  if (!watching && !game.spotting && !game.outing && !game.trial && !view.kopi) game.meal.open(game)
  if (game.indoors && !game.cableRide) map.hall.boards.prepare()
  if (game.cableRide) hud.notify(game.cableRide.intro)
  else if (line) hud.notify('Cable car view unavailable. Explore Faber Peak on foot.')
  else if (interior) hud.notify('Changi Airport · ' + game.count + ' finds aboard')
  else if (tricks) hud.notify(tricks.intro)
  else if (listening) hud.notify('Follow the arrow · Roll close when the beat lights up')
  else if (tekka) hud.notify(tekka.intro)
  else if (counter) hud.notify('Three drinks to make. Roll over the cup, then the ingredients.')
  else if (game.walk) hud.notify(game.walk.site.intro)
  else if (game.roar) hud.notify(roarIntro)
  else if (game.afterSchool) hud.notify(game.afterSchool.intro)
  else if (yard) hud.notify('The play area is unavailable. Try again or keep exploring.')
  else if (game.portRun) hud.notify('Catch the ferry, then go for cargo. Follow the gold marker.')
  else if (game.outing && params.get('port') === '1')
    hud.notify('Port data unavailable. Free Play is still open.')
  else if (arrival && game.outing)
    hud.notify('Bus ' + arrival.route + ' · ' + arrival.stop.name + ' · ' + arrival.stop.code)
  else if (busRequest) hud.notify('No matching bus here. Choose Bus stops on the map.')
  else if (game.outing)
    hud.notify(
      road
        ? road.name
        : home
          ? flatName(home) + ' · ' + home[5]
          : (row?.name ?? mall?.name ?? park?.name ?? 'Shared location · Your saved roll is safe.'),
    )
  else if (route) hud.notify('Road unavailable. Open the map and choose Roads to search.')
  else if (postal)
    hud.notify(map.housing ? 'No block found for that postal code.' : 'Block addresses are unavailable.')
  if (game.spotting) hud.notify('Catch 3 types of jet. Gold planes on the radar are in reach.')
  if (
    !restored &&
    !watch &&
    !game.trial &&
    !game.spotting &&
    !game.outing &&
    !streetSlot &&
    saves.getItem('sgSave')
  )
    hud.notify('Your earlier street roll is in the pause menu.')
  if (game.trial) hud.notify(game.trial.title + ' · Roll to start!')
  const listen = listening?.mount(game, hud)
  const market = tekka?.mount(view, game.tekka!, hud)
  const rallyFrame = rally?.mount(game, view, hud)
  const orchard = trip?.mount(game, view, hud, game.orchard!, view.pile)
  const pad = hud.controller,
    turn = new Turn()
  let usingPad = false,
    inMenu = false,
    inFocus = true
  function controllerMode(on: boolean) {
    if (usingPad === on) return
    usingPad = on
    el('tips').classList.toggle('using-pad', on)
    if (on) hud.enable()
    else pad.clearMenuFocus()
  }
  pad.connect()
  let lost = false
  const keys = new Set<string>(),
    canvas = view.renderer.domElement,
    stick = el('stick'),
    minimap = el('map')
  let mapPress: PointerEvent | undefined
  let touchBoost = false,
    move: number | undefined,
    look: number | undefined,
    press = 0,
    tapTime = -1,
    tapX = 0,
    tapY = 0,
    originX = 0,
    originY = 0,
    lx = 0,
    ly = 0,
    side = 0,
    forward = 0
  const stopSteering = () => {
    move = undefined
    touchBoost = false
    side = forward = 0
    stick.hidden = true
    stick.classList.remove('boost')
  }
  const clear = () => {
    keys.clear()
    mapPress = look = undefined
    stopSteering()
    press = -1
    game.flick.cancel()
    tapTime = -1
    turn.cancel()
    hud.cableTouch?.clear()
  }
  const pause = () => {
    clear()
    hud.show('pause')
  }
  // Three restores the GPU resources. Freeze simulation as well, so a
  // temporarily reclaimed tab cannot take the player off course or use up
  // a time trial while the canvas is blank.
  const recover = el('recover') as HTMLDialogElement
  recover.oncancel = (e) => e.preventDefault()
  const reload = () => {
    changing = true
    location.reload()
  }
  el('reopen').onclick = () => {
    if (changing) return
    save(true)
    // Three may restore the graphics while we are asking. Keep that event
    // independent of the decision and never dismiss the player's prompt.
    const paused = hud.paused
    recover.close()
    const stay = () => {
      if (paused) hud.show(game.result ? 'result' : 'pause')
      else hud.close()
      if (lost && !recover.open) recover.showModal()
    }
    if (holdDeparture(hud.dialog, stay, reload)) {
      hud.paused = true
      pad.release()
    } else reload()
  }
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    lost = true
    clear()
    pad.release()
    controllerMode(false)
    hud.hush()
    if (!watch && !hud.paused && game.moving) pause()
    if (watch && !watch.paused && !watch.driver.done) watch.toggle()
    if (!changing) save()
    if (!recover.open && !document.getElementById('quotaStay')) recover.showModal()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    clear()
    then = performance.now()
    if (watch) watch.dirty = true
    else if (orchard) orchard.frame(0, t, 0)
    else view.draw(0, t)
    if (recover.open) recover.close()
    pad.release()
  })
  // setSize clears the drawing buffer even while a dialog is open.
  addEventListener('resize', () => {
    if (!lost && hud.paused && !watch) {
      if (orchard) orchard.frame(0, t, 0)
      else view.draw(0, t)
    }
  })
  const toggle = (s: string) => {
    if (hud.paused) hud.close()
    else {
      clear()
      hud.show(s)
    }
  }
  addEventListener('keydown', (e) => {
    if (lost || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return
    if (watch) {
      if (
        !tour ||
        document.hidden ||
        e.repeat ||
        !['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)
      )
        return
      el('playNow').click()
    }
    controllerMode(false)
    if (e.code === 'Escape') {
      if (!hud.paused) {
        e.preventDefault()
        pause()
      }
      return
    }
    if (!e.repeat && e.code === 'KeyM') {
      toggle('map')
      return
    }
    if (!e.repeat && e.code === 'KeyC') {
      toggle('book')
      return
    }
    if (hud.paused) return
    if (!e.repeat && e.code === 'KeyZ') {
      if (!watch) takeExit(game)
      hud.lastMap = -1
      return
    }
    if (!e.repeat && e.code === 'KeyX') {
      if (!watch) cruiseControl(game)
      hud.lastMap = -1
      return
    }
    if (!e.repeat && e.code === 'KeyN') {
      hud.toggleNight()
      return
    }
    if (!e.repeat && e.code === 'KeyF') {
      hud.togglePace()
      return
    }
    if (e.target instanceof HTMLButtonElement && e.code === 'Space') return
    hud.enable()
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
    if (game.cableRide && !e.repeat) {
      if (['KeyA', 'ArrowLeft'].includes(e.code)) game.cableRide.press(-1)
      if (['KeyD', 'ArrowRight'].includes(e.code)) game.cableRide.press(1)
    }
    keys.add(e.code)
    if (e.code === 'KeyR') {
      turn.cancel()
      view.centreCamera()
    }
    if (e.code === 'KeyT' && !e.repeat && !game.cruise) turn.start(!keys.has('KeyQ'))
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('pointerdown', () => {
    controllerMode(false)
    hud.enable()
  })
  canvas.oncontextmenu = (e) => e.preventDefault()
  // Keep the native button click for taps. Once past tap slop, capture on
  // the game canvas and include the distance already dragged on the map.
  let mapDragged = false
  minimap.onpointerdown = (e) => {
    mapDragged = false
    if (e.pointerType !== 'touch' || mapPress || move !== undefined) return
    mapPress = e
    minimap.setPointerCapture(e.pointerId)
  }
  // A short drag can still generate a click even after capture transfers.
  minimap.addEventListener('click', (e) => {
    if (mapDragged && e.detail) e.stopImmediatePropagation()
  }, true)
  minimap.onlostpointercapture = (e) => {
    if (mapPress?.pointerId === e.pointerId) mapPress = undefined
  }
  minimap.onpointermove = (e) => {
    if (!mapPress || mapPress.pointerId !== e.pointerId) return
    if (Math.hypot(e.clientX - mapPress.clientX, e.clientY - mapPress.clientY) < 8) return
    mapDragged = true
    startPointer(mapPress)
    mapPress = undefined
    dragPointer(e)
  }
  canvas.onpointerdown = startPointer
  function startPointer(e: PointerEvent) {
    if (lost || hud.paused || game.showcase > 0) return
    if (watch) {
      if (!tour || e.pointerType === 'mouse' || e.clientX >= innerWidth * 0.55) return
      el('playNow').click()
    }
    if (game.cableRide) {
      game.cableRide.press(e.clientX < innerWidth * 0.5 ? -1 : 1)
      return
    }
    canvas.setPointerCapture(e.pointerId)
    if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.55) {
      if (move !== undefined) return
      tapTime = -1
      if (press < 0.235) press = -1
      move = e.pointerId
      originX = e.clientX
      originY = e.clientY
      stick.hidden = false
      stick.style.left = originX + 'px'
      stick.style.top = originY + 'px'
      stick.firstElementChild!.setAttribute('style', '')
    } else {
      if (look !== undefined) return
      press = move === undefined && e.pointerType === 'touch' ? 0 : -1
      look = e.pointerId
      lx = e.clientX
      ly = e.clientY
    }
  }
  canvas.onpointermove = dragPointer
  function dragPointer(e: PointerEvent) {
    if (hud.paused) return
    if (move === e.pointerId) {
      const dx = e.clientX - originX,
        dy = e.clientY - originY,
        dist = Math.max(42, Math.hypot(dx, dy))
      side = dx / dist
      forward = -dy / dist
      touchBoost = dist > 110
      stick.classList.toggle('boost', touchBoost)
      stick.firstElementChild!.setAttribute(
        'style',
        'transform:translate(' + side * 38 + 'px,' + -forward * 38 + 'px)',
      )
    }
    if (look === e.pointerId) {
      // Reserve a short stationary press for Flick. A camera drag or
      // simultaneous look-and-roll has priority until the charge starts.
      if (press >= 0 && press < 0.235) {
        if (Math.hypot(e.clientX - lx, e.clientY - ly) < 8) return
        press = -1
      }
      game.yaw += (e.clientX - lx) * 0.006
      view.tilt = clamp(view.tilt + (e.clientY - ly) * 0.004, game.indoors ? -0.11 : -0.46, 0.74)
      lx = e.clientX
      ly = e.clientY
    }
  }
  canvas.onpointercancel = (e) => {
    if (look === e.pointerId) {
      press = -1
      game.flick.cancel()
    }
  }
  canvas.onlostpointercapture = (e) => {
    if (move === e.pointerId) stopSteering()
    if (look === e.pointerId) {
      if (press >= 0 && press < 0.19 && !game.cruise && !hud.paused && move === undefined) {
        if (t - tapTime <= 0.33 && Math.hypot(lx - tapX, ly - tapY) < 42) {
          turn.start()
          tapTime = -1
        } else {
          tapTime = t
          tapX = lx
          tapY = ly
        }
      } else tapTime = -1
      look = undefined
      press = -1
    }
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    if (watch || hud.paused) return
    view.zoom = clamp(view.zoom * Math.exp(e.deltaY * 0.001), 0.66, 2.15)
  }
  addEventListener('blur', () => {
    inFocus = false
    pad.release()
    if ((usingPad || game.countdown || game.rallyClock?.target) && game.moving && !watch && !hud.paused) pause()
    else clear()
  })
  // Another tab continued or reset this roll while the player was away.
  // Pick it up here instead of playing on from a copy that can't be saved.
  const catchUp = () => {
    if (changing || document.hidden || !roll.superseded) return
    changing = true
    location.reload()
  }
  // The tab left behind saves as it hides, and that save can land just after
  // the check on arrival. Look again when it does, unless the roll has begun.
  let arrived = -Infinity,
    resting = 0
  const arrive = () => {
    arrived = performance.now()
    resting = game.elapsed
    catchUp()
  }
  addEventListener('storage', () => {
    if (performance.now() - arrived < 3000 && game.elapsed === resting) catchUp()
  })
  addEventListener('focus', () => {
    inFocus = true
    arrive()
  })
  addEventListener('pageshow', arrive)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hud.hush()
      clear()
      pad.release()
      if (!watch && !hud.paused && game.moving) pause()
      if (!changing) save()
    } else arrive()
  })
  addEventListener('pagehide', (event) => {
    hud.cableTouch?.clear()
    hud.hush()
    if (!event.persisted) tricks?.leave(game, view)
    if (!changing) save()
  })
  const key = (...names: string[]) => Number(names.some((n) => keys.has(n)))
  let then = performance.now(),
    t = 0,
    lastSave = 0
  function frame(now: number) {
    const began = performance.now()
    const realFrame = Math.max(0, (now - then) / 1000)
    const dt = Math.min(0.12, realFrame)
    then = now
    const focused = !document.hidden && inFocus
    if (focused) pad.poll()
    if ((focused && routeQuota(pad, dt)) || lost) {
      requestAnimationFrame(frame)
      return
    }
    if (focused) {
      if (watch) {
        if (pad.edge(9)) watch.toggle()
        else if (pad.edge(1)) switchMode('play')
        else if (pad.edge(0) || (tour && (pad.side || pad.forward))) el('playNow').click()
      }
    }
    if (!watch && !document.hidden && inFocus) {
      if (pad.dropped && usingPad) {
        controllerMode(false)
        game.flick.cancel()
        if (!hud.paused && game.moving) pause()
      }
      if (pad.active) controllerMode(true)
      if (hud.paused) {
        inMenu = true
        if (pad.edge(1) || pad.edge(9) || pad.edge(8) || pad.edge(3)) hud.close()
        else if (pad.connected && usingPad) {
          if (hud.museum) {
            if (pad.yaw || pad.pitch) hud.museum.turn(pad.yaw * 3.4 * dt, pad.pitch * 2.2 * dt)
            const next = pad.edge(5)
            if (next || pad.edge(4)) {
              const id = hud.panel === 'haul' ? (next ? 'newer' : 'older') : next ? 'following' : 'previous'
              const button = document.getElementById(id)
              if (button && !button.hidden) button.click()
            }
          }
          pad.menu(hud.dialog, dt, !!hud.museum)
        }
      } else if (!inMenu) {
        if (pad.edge(9) || pad.edge(8) || pad.edge(3)) {
          inMenu = true
          toggle(pad.edge(9) ? 'pause' : pad.edge(8) ? 'book' : 'map')
        }
        if (pad.edge(4) || pad.edge(5)) {
          if (pad.edge(4)) cruiseControl(game)
          else takeExit(game)
          hud.lastMap = -1
        }
        if (pad.edge(11)) {
          turn.cancel()
          view.centreCamera()
        }
        if (pad.edge(1) && !game.cruise) turn.start(pad.yaw >= 0)
      }
      if (inMenu && !hud.paused) {
        pad.leaveMenu()
        pad.release()
        inMenu = false
      }
    }
    if (watch) watch.frame(document.hidden ? 0 : realFrame)
    else if (!hud.paused) {
      t += dt
      const cablePace = hud.cableTouch?.pace
      const a = side + pad.side + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft')
      const b = cablePace === -1 ? -1 : forward + pad.forward + key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown')
      game.yaw += (key('KeyE') - key('KeyQ') + pad.yaw * 1.27) * dt * 2 + turn.advance(dt, game.steady)
      if (pad.pitch) view.tilt = clamp(view.tilt + dt * pad.pitch * 1.54, game.indoors ? -0.11 : -0.46, 0.74)
      view.zoom = clamp(view.zoom + dt * (pad.zoom + key('Minus') - key('Equal')), 0.66, 2.15)
      if (look !== undefined && press >= 0) press += dt
      game.flick.held = pad.wind || keys.has('KeyB') || (look !== undefined && press >= 0.235)
      const before = game.elapsed,
        count = game.count,
        n = Math.ceil(dt * 90)
      for (let i = 0; i < n; i++) {
        const { x, z } = game
        game.step(dt / n, a, b, pad.boost || touchBoost || cablePace === 1 || !!key('ShiftLeft', 'ShiftRight', 'Space'))
        if (!game.orchard?.frameChanged) view.roll(game.x - x, game.z - z)
      }
      if (usingPad && hud.rumble) pad.feedback(game, before, count)
      if (orchard) orchard.frame(dt, t, document.hidden ? 0 : realFrame)
      else {
        market?.()
        listen?.()
        rallyFrame?.()
        view.draw(dt, t, document.hidden ? 0 : realFrame)
        hud.update(t)
      }
      if (game.elapsed - lastSave > 6) {
        save()
        lastSave = game.elapsed
      }
    } else {
      clear()
      hud.museum?.frame(now)
    }
    if (!hud.paused) view.busy += (performance.now() - began) / 1000
    requestAnimationFrame(frame)
  }
  if (orchard) orchard.frame(0, 0, 0)
  else {
    market?.()
    hud.update(0)
    view.draw(0, 0)
  }
  el('splash').hidden = true
  el('hud').hidden = false
  then = performance.now()
  requestAnimationFrame(frame)
}
launch().finally(() => clearTimeout(launchTimer)).catch(showLaunchError)
