import { format, requirement } from '../../game'

export const sizeGuideMarkup = `<strong id="size">60 <small>cm</small></strong><span id="guideLimit" hidden>Pick up to <b>15 cm</b></span><div class="guide-scale"><div class="bar" aria-hidden="true"><div id="progress"></div></div><span id="guideNext" hidden>Next <b>1 m</b></span></div>`

// canTake uses a quarter of the diameter. Neither live nor paused text should
// promise an item that will still bounce. Keep whole centimetres below 10 m.
export function pickupLimit(diameter: number) {
  const cm = Math.floor(diameter * 25 + 1e-8)
  return cm < 100 ? cm + ' cm' : cm < 1000 ? cm / 100 + ' m' : format(Math.floor(cm / 100))
}

export function sizeGuide(size: HTMLElement, fill: HTMLElement, limit: HTMLElement, goal: HTMLElement) {
  const number = size.firstChild!, unit = size.firstElementChild!.firstChild!
  const pickup = limit.firstElementChild!.firstChild!, milestone = goal.firstElementChild!.firstChild!
  let lastDiameter: number | undefined, lastRatio: number | undefined, lastNext: number | undefined
  // The plate around the durian fills with the bar.
  const dial = fill.closest<HTMLElement>('.plate')
  return (diameter: number, ratio: number, next?: number) => {
    if (diameter !== lastDiameter) {
      const [n, u] = format(diameter).split(' ')
      if (number.nodeValue !== n + ' ') number.nodeValue = n + ' '
      if (unit.nodeValue !== u) unit.nodeValue = u
    }
    if (ratio !== lastRatio) {
      fill.style.width = 100 * ratio + '%'
      dial?.style.setProperty('--p', String(100 * ratio))
    }
    if ((next === undefined) !== (lastNext === undefined)) limit.hidden = goal.hidden = next === undefined
    if (next !== undefined) {
      if (next !== lastNext) milestone.nodeValue = requirement(next)
      if (diameter !== lastDiameter || lastNext === undefined) {
        const text = pickupLimit(diameter)
        if (pickup.nodeValue !== text) pickup.nodeValue = text
      }
    }
    lastDiameter = diameter
    lastRatio = ratio
    lastNext = next
  }
}
