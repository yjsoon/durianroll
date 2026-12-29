import { Driver } from './drive'
import { el, icon, type Hud } from './hud'
import type { View } from './view'

// The watch mode replays control inputs and draws the normal game. It has
// neither a save slot nor a separate set of models, placements or pickups.
export class Watch {
  driver: Driver
  speed = 1
  paused = false
  debt = 0
  dirty = true
  constructor(
    public hud: Hud,
    public view: View,
    leave: () => void,
    full = false,
  ) {
    hud.watching = true
    // Auto-playing replays have no audio permission. The first tap on
    // the sound icon must turn audio on and leave the free roll alone.
    hud.sound = false
    hud.setSound()
    this.driver = new Driver(hud.g, full)
    el('islandRun').onclick = () => {
      this.driver.onward()
      this.debt = 0
      this.dirty = true
      this.paused = false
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
    }
    this.update()
    window.addEventListener('resize', () => {
      this.dirty = true
    })
    window.addEventListener('keydown', (e) => {
      if (
        !e.repeat &&
        (e.code === 'Escape' || (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)))
      ) {
        e.preventDefault()
        this.toggle()
      }
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !this.paused && !this.driver.done) this.toggle()
    })
  }
  toggle() {
    if (this.driver.done) {
      location.reload()
      return
    }
    this.paused = !this.paused
    this.update()
  }
  update() {
    const { done, duration } = this.driver
    if (done || this.paused) this.hud.ambient?.quiet()
    const state = done ? 'Replay' : this.paused ? 'Play' : 'Pause'
    el('pause').setAttribute('aria-label', state)
    el('pause').title = state
    el('pause').innerHTML = icon(state.toLowerCase())
    const where = this.hud.g.sea ? 'Islands' : 'MBS run'
    el('islandRun').hidden = !(done && !this.driver.full)
    el('stamp').textContent = done
      ? this.driver.full
        ? 'Win liao lor!'
        : 'Got MBS!'
      : (this.paused ? 'Paused' : where) +
        '  ·  ' +
        Math.floor(duration / 60) +
        ':' +
        String(Math.floor(duration % 60)).padStart(2, '0')
    el('speed').hidden = done
  }
  frame(dt: number, frameTime = dt) {
    const { view, driver, hud } = this,
      g = hud.g
    if (!this.dirty && (this.paused || driver.done)) return
    this.dirty = false
    if (!this.paused && !driver.done) this.debt += dt * this.speed
    const start = driver.duration
    while (this.debt >= 1 / 60 && !driver.done) {
      const { x, z } = g
      driver.tick(1 / 60)
      view.roll(g.x - x, g.z - z)
      this.debt -= 1 / 60
    }
    view.draw(driver.duration - start, driver.duration, this.paused ? 0 : frameTime)
    hud.update(driver.duration)
    if (driver.done || Math.floor(start) !== Math.floor(driver.duration)) this.update()
  }
}
