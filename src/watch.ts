import { StreetTour, type StreetName } from './street-tour'
import { Driver } from './drive'
import { el, icon, type Hud } from './hud'
import type { View } from './view'

// The watch mode replays control inputs and draws the normal game. It has
// neither a save slot nor a separate set of models, placements or pickups.
export class Watch {
  driver: Driver | StreetTour
  speed = 1
  paused = false
  debt = 0
  dirty = true
  private resuming = true
  private readonly soundBefore: boolean
  private soundChanged = false
  constructor(
    public hud: Hud,
    public view: View,
    leave: () => void,
    full = false,
    tour?: StreetName,
  ) {
    hud.watching = true
    this.soundBefore = hud.sound
    // An explicit choice during a ride remains in effect after taking over.
    // Only the initial autoplay mute is temporary. Leave the saved preference alone.
    el('sound').addEventListener('click', () => (this.soundChanged = true), { once: true })
    view.boom.manual = true
    // Auto-playing replays have no audio permission. The first tap on
    // the sound icon must turn audio on and leave the free roll alone.
    hud.sound = false
    hud.setSound()
    this.driver = tour ? new StreetTour(hud.g, tour) : new Driver(hud.g, full)
    if (this.driver instanceof StreetTour) {
      this.view.tilt = this.driver.tilt
      el('playNow').textContent = 'Take over'
    }
    el('islandRun').onclick = () => {
      if (!(this.driver instanceof Driver)) return
      this.driver.onward()
      this.debt = 0
      this.dirty = true
      this.paused = false
      this.resuming = true
      this.update()
    }
    el('hud').classList.add('watching')
    el('location').setAttribute('disabled', '')
    el('replay').hidden = false
    el('playNow').onclick = leave
    el('pause').onclick = () => this.toggle()
    el('speed').onclick = () => {
      this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 0.5 : 1
      el('speed').textContent = this.speed + '×'
      el('speed').setAttribute('aria-label', 'Playback speed ' + this.speed + '×')
    }
    this.update()
    window.addEventListener('resize', () => {
      this.dirty = true
    })
    window.addEventListener('keydown', (e) => {
      if (
        hud.watching &&
        !e.repeat &&
        (e.code === 'Escape' || (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)))
      ) {
        e.preventDefault()
        this.toggle()
      }
    })
    document.addEventListener('visibilitychange', () => {
      if (hud.watching && document.hidden && !this.paused && !this.driver.done) this.toggle()
    })
  }
  release() {
    this.hud.watching = false
    if (!this.soundChanged) this.hud.sound = this.soundBefore
    this.hud.setSound()
    this.view.boom.manual = false
    el('hud').classList.remove('watching')
    el('replay').hidden = true
    el('location').removeAttribute('disabled')
    const pause = el('pause')
    pause.title = 'Pause'
    pause.setAttribute('aria-label', 'Pause')
    pause.innerHTML = icon('pause')
    pause.onclick = () => this.hud.show('pause')
    this.hud.lastMap = -1
    this.hud.setPace()
    for (const card of el('findList').children) (card as HTMLButtonElement).disabled = false
    el('playNow').blur()
  }
  toggle() {
    if (this.driver.done) {
      location.reload()
      return
    }
    this.paused = !this.paused
    this.resuming = true
    this.update()
  }
  update() {
    const { done, duration } = this.driver
    if (done || this.paused) this.hud.ambient?.quiet()
    const state = done ? 'Replay' : this.paused ? 'Play' : 'Pause'
    el('pause').setAttribute('aria-label', state)
    el('pause').title = state
    el('pause').innerHTML = icon(state.toLowerCase())
    const tour = this.driver instanceof StreetTour ? this.driver.label : ''
    const where = tour || (this.hud.g.sea ? 'Islands' : 'MBS run')
    el('islandRun').hidden = !(done && this.driver instanceof Driver && !this.driver.full)
    el('stamp').textContent = done
      ? this.driver instanceof StreetTour
        ? 'Your turn!'
        : this.driver.full
          ? 'Win liao lor!'
          : 'Got MBS!'
      : (this.paused ? 'Paused' : where) +
        '  ·  ' +
        Math.floor(duration / 60) +
        ':' +
        String(Math.floor(duration % 60)).padStart(2, '0')
    el('speed').hidden = done
  }
  frame(frameTime: number) {
    const { view, driver, hud } = this,
      g = hud.g
    if (!this.dirty && (this.paused || driver.done)) return
    this.dirty = false
    // Watching replays inputs in fixed ticks. The live steering cap would play
    // 2× at half speed on a display presenting one frame every 480 ms.
    // Bound catch-up to 90 ticks at 2×, with no debt from a tab or menu pause.
    if (!this.paused && !driver.done) {
      const seconds = this.resuming ? Math.min(frameTime, 1 / 30) : Math.min(frameTime, 0.75)
      this.resuming = false
      this.debt += seconds * this.speed
    }
    const start = driver.duration
    while (this.debt >= 1 / 60 && !driver.done) {
      const { x, z } = g
      driver.tick(1 / 60)
      view.roll(g.x - x, g.z - z)
      this.debt -= 1 / 60
    }
    if (driver instanceof StreetTour) view.tilt = driver.tilt
    view.draw(driver.duration - start, driver.duration, this.paused ? 0 : frameTime)
    hud.update(driver.duration)
    if (driver.done || Math.floor(start) !== Math.floor(driver.duration)) this.update()
  }
}
