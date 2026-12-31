// Cable-only hold controls. The wire buttons and canvas keep owning lane selection.
export class CableTouch {
  private brake?: number
  private boost?: number
  private readonly buttons: HTMLButtonElement[] = []

  constructor(wires: HTMLElement, canPress: () => boolean) {
    const row = document.createElement('div')
    row.className = 'cable-pace'
    for (const mode of ['brake', 'boost'] as const) {
      const button = document.createElement('button')
      button.type = 'button'
      button.tabIndex = -1 // The ride already has dedicated keyboard bindings.
      button.textContent = mode === 'brake' ? 'Brake' : 'Boost'
      button.setAttribute('aria-label', `Hold to ${mode}`)
      button.onpointerdown = (e) => {
        if (e.button !== 0 || this[mode] !== undefined || !canPress()) return
        e.preventDefault()
        button.setPointerCapture(e.pointerId)
        this[mode] = e.pointerId
        button.setAttribute('data-held', '')
      }
      button.onpointerup = button.onpointercancel = button.onlostpointercapture = (e) => {
        if (e.pointerId !== this[mode]) return
        this[mode] = undefined
        button.removeAttribute('data-held')
      }
      button.oncontextmenu = (e) => e.preventDefault()
      this.buttons.push(button)
      row.append(button)
    }
    wires.append(row)
  }

  get pace() {
    return this.brake !== undefined ? -1 : this.boost !== undefined ? 1 : 0
  }

  clear() {
    if (this.brake === undefined && this.boost === undefined) return
    const [brake, boost] = this.buttons
    if (this.brake !== undefined && brake.hasPointerCapture(this.brake)) brake.releasePointerCapture(this.brake)
    if (this.boost !== undefined && boost.hasPointerCapture(this.boost)) boost.releasePointerCapture(this.boost)
    this.brake = this.boost = undefined
    brake.removeAttribute('data-held')
    boost.removeAttribute('data-held')
  }
}
