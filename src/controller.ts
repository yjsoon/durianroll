import { clamp, smooth } from './geo'
import type { Game } from './game'

// Change the view, leaving speed and the launch's world bearing alone.
// Integrating the offset makes a simultaneous look additive.
export class Turn {
  private t = 1
  private radians = 0
  start(clockwise = true) {
    if (this.t >= 1) {
      this.t = 0
      this.radians = clockwise ? Math.PI : -Math.PI
    }
  }
  advance(dt: number, steady: boolean) {
    if (this.t >= 1) return 0
    const old = smooth(0, 1, this.t)
    this.t = steady ? 1 : Math.min(1, this.t + dt / 0.262)
    return (smooth(0, 1, this.t) - old) * this.radians
  }
  cancel() {
    this.t = 1
  }
}

// W3C standard layout. The glyphs vary across Xbox, DualSense and Switch.
// Stick centres wear unevenly. A radial cut-off retains true diagonals.
const dead = 0.18
function stick(x: number, y: number) {
  const r = Math.hypot(x, y)
  if (!Number.isFinite(r) || r <= dead) return 0
  const u = clamp((r - dead) / (0.98 - dead), 0, 1)
  return (u * (0.56 + 0.44 * u)) / r
}
function bits(pad: Gamepad) {
  let result = 0
  for (let i = 0; i < Math.min(16, pad.buttons.length); i++) {
    const button = pad.buttons[i]
    if (button && (i === 6 || i === 7 ? button.value > 0.32 : button.pressed)) result |= 1 << i
  }
  return result
}
const supported = (p: Gamepad | null | undefined): p is Gamepad =>
  !!(p && p.connected && p.mapping === 'standard' && p.buttons.length >= 16 && p.axes.length >= 4)
export class Controller {
  private listen = false
  private pad?: Gamepad
  private block = false
  private old = 0
  private pressed = 0
  private nextPulse = -1
  private padFocus?: HTMLElement
  private repeat = 0
  private scroll = 0
  active = false
  dropped = false
  side = 0
  forward = 0
  yaw = 0
  pitch = 0
  zoom = 0
  boost = false
  wind = false
  get capable() {
    return !!(this.pad && typeof this.pad.vibrationActuator?.playEffect === 'function')
  }
  get connected() {
    return !!this.pad
  }
  edge(i: number) {
    return !!(this.pressed & (1 << i))
  }
  push(i: number) {
    return !!(this.old & (1 << i))
  }
  connect() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return
    this.listen = true
    addEventListener('gamepadconnected', () => (this.listen = true))
  }
  private reset() {
    this.yaw = this.pitch = this.side = this.forward = this.zoom = this.pressed = 0
    this.boost = this.wind = false
    this.dropped = false
    this.active = false
  }
  release() {
    this.block = true
    this.reset()
  }
  poll() {
    if (!this.listen) {
      this.dropped = false
      return
    }
    // Embedded pages can have gamepad permission disabled.
    try {
      this.read(navigator.getGamepads())
    } catch {
      this.read([])
    }
  }
  read(pads: (Gamepad | null)[]) {
    this.reset()
    const was = this.pad
    let pad = was && pads[was.index]
    if (!supported(pad)) {
      this.old = 0
      this.dropped = !!was
      this.pad = undefined
      this.nextPulse = -1
      pad = pads.find(supported)
      if (!pad) {
        this.listen = false
        return
      }
      this.block = true
    }
    // The most recently pressed pad can take over, without being bound
    // to a controller serial number or any particular model.
    if (!bits(pad))
      for (const other of pads) {
        if (supported(other) && other.index !== pad.index && bits(other)) {
          pad = other
          this.old = 0
          this.block = true
          break
        }
      }
    this.pad = pad
    const b = bits(pad)
    this.pressed = b & ~this.old
    this.old = b
    const [x, y, u, v] = pad.axes
    const l = stick(x, y),
      r = stick(u, v)
    if (this.block) {
      if (!l && !r && !b) this.block = false
      this.pressed = 0
      return
    }
    this.side = l ? x * l : 0
    this.forward = l ? -y * l : 0
    this.yaw = r ? u * r : 0
    this.pitch = r ? v * r : 0
    this.zoom = Number(this.push(14)) - Number(this.push(15))
    this.boost = this.push(0) || this.push(7)
    this.wind = this.push(2)
    this.active = !!(l || r || b)
  }
  // Menus use regular DOM focus so the current action is also visible
  // when the player switches back to a mouse or keyboard.
  menu(root: HTMLDialogElement, dt: number, turntable = false) {
    if (this.block) return
    const step =
      this.push(12) || this.push(14) || this.forward > 0.48 || this.side < -0.48
        ? -1
        : this.push(13) || this.push(15) || this.forward < -0.48 || this.side > 0.48
          ? 1
          : 0
    // Confirm only after a neutral navigation sample. An A edge during
    // navigation or on its release frame is discarded, not deferred.
    const confirm = this.edge(0) && !step && !this.scroll
    const once = step !== this.scroll
    this.scroll = step
    this.repeat -= dt
    const navigate = step && (once || this.repeat <= 0)
    const focused = root.ownerDocument.activeElement
    const selector = 'button,summary,a[href]'
    if (!turntable && this.pitch) root.scrollTop += this.pitch * dt * 530
    if (!confirm && !navigate && focused === this.padFocus) return
    // Leave inputs and other non-actions (e.g. the atlas canvas) alone
    // unless the player explicitly navigates away with the pad.
    if (!navigate && focused && focused !== root && root.contains(focused) && !focused.matches(selector)) return
    const choices = [...root.querySelectorAll<HTMLElement>(selector)].filter(
      (el) =>
        !el.matches(':disabled') &&
        !el.closest('[hidden],[inert]') &&
        (!el.closest('details:not([open])') || el.tagName === 'SUMMARY') &&
        el.checkVisibility?.({ visibilityProperty: true }) !== false &&
        el.getClientRects?.().length !== 0,
    )
    if (!choices.length) return
    let index = choices.findIndex((choice) => choice === focused)
    const canConfirm = confirm && index >= 0
    if (index < 0)
      index = Math.max(
        0,
        choices.findIndex((n) => n.classList.contains('primary')),
      )
    if (navigate) {
      // Clue rows carry no button. Page past the last action before
      // wrapping, so a pad can read to the end of a long list.
      const edge = step > 0 ? index === choices.length - 1 : !index
      const further =
        step > 0 ? root.scrollTop + root.clientHeight < root.scrollHeight - 1 : root.scrollTop > 1
      if (edge && further) {
        root.scrollTop = clamp(
          root.scrollTop + step * Math.max(96, root.clientHeight * 0.75),
          0,
          root.scrollHeight - root.clientHeight,
        )
        this.repeat = once ? 0.38 : 0.12
        return
      }
      index = (index + step + choices.length) % choices.length
      this.repeat = once ? 0.38 : 0.12
    }
    const target = choices[index]
    if (this.padFocus !== target) {
      this.padFocus?.classList.remove('pad-focus')
      target.classList.add('pad-focus')
      this.padFocus = target
    }
    if (target !== focused) {
      target.focus({ preventScroll: true })
      target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
    if (canConfirm) target.click()
  }
  clearMenuFocus() {
    this.scroll = this.repeat = 0
    this.padFocus?.classList.remove('pad-focus')
    this.padFocus = undefined
  }
  leaveMenu() {
    this.clearMenuFocus()
    this.block = true
  }
  feedback(g: Game, before: number, count: number) {
    if (!this.capable || (g.elapsed < this.nextPulse && this.nextPulse < g.elapsed + 0.2)) return
    let strong = 0,
      weak = 0,
      duration = 0
    if (g.lastHit > before) {
      duration = 99
      strong = clamp(g.hitPower * 0.65, 0, 0.8)
      weak = 0.34
    } else if (g.traction.landing > before && g.traction.power > 0.19) {
      duration = 81
      strong = g.traction.power * 0.64
    } else if (g.flick.fired >= before && before < g.elapsed) {
      duration = 74
      weak = g.flick.power * 0.88
    } else if (g.count > count) {
      duration = 27
      weak = 0.18
    }
    if (!duration) return
    this.nextPulse = g.elapsed + 0.116
    try {
      void this.pad!.vibrationActuator.playEffect('dual-rumble', {
        strongMagnitude: strong,
        weakMagnitude: weak,
        duration,
        startDelay: 0,
      }).catch(() => {})
    } catch {}
  }
}
