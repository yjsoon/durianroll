import type { Exhibit } from '../../collection'
import type { Destination } from '../../atlas-view'
import type { Game } from '../../game'
import { badgeStyle } from '../../finds'
import { singleDeck } from '../../fleet'
import { downtownItems, stationVisits } from '../../visits'
import type { Keepsakes } from './history'

// Use the same public targets as the atlas. Never jump or change the clock.
export function directions(
  g: Game,
  entries: Exhibit[],
  rows: HTMLElement[],
  track: (d: Destination) => void,
) {
  if (
    g.trial ||
    g.result ||
    g.cableRide ||
    g.orchard?.inside ||
    g.counter ||
    g.tekka ||
    g.rally ||
    g.soundwalk ||
    g.grove ||
    g.cruise ||
    g.tricks ||
    g.portRun ||
    g.spotting
  )
    return
  const sites = g.sea
    ? g.islands
    : [...g.special.slice(3), ...downtownItems(g), ...(g.mrt ? stationVisits(g.mrt) : [])]
  const eligible = new Map(
    sites.filter((t) => (t.k !== -1 || g.sky[t.idx!]) && g.eligible(t)).map((t) => [t.name, t]),
  )
  entries.forEach(({ key }, i) => {
    const target = eligible.get(key)
    if (!target || rows[i].hasAttribute('data-exhibit')) return
    const { name, id, x, z, k } = target
    const button = rows[i].ownerDocument.createElement('button')
    button.className = 'keep-track'
    button.textContent = 'Track'
    button.setAttribute('aria-label', 'Track ' + name + ' on the compass')
    button.onclick = () =>
      track({ name, id, x, z, kind: g.sea ? 'island' : k === -2 ? 'landmark' : k === -1 ? 'tower' : 'rail' })
    rows[i].append(button)
  })
}

export function shelf(root: HTMLElement, history: Keepsakes, open: Exhibit[], select: (i: number) => void) {
  const byKey = new Map(open.map((item) => [item.key, item]))
  const titleFor = (key: string) =>
    key.startsWith('service/')
      ? 'Bus ' + key.split('/')[1] + ' · ' + key.split('/').slice(2).join('/')
      : (byKey.get(key)?.name ?? key)
  let current = open[0]
  const status = document.createElement('span')
  status.className = 'keep-status'
  status.setAttribute('role', 'status')
  const content = document.createElement('div')
  root.append(content, status)
  const focus = () =>
    (content.querySelector<HTMLElement>('.primary') ?? content.querySelector('button'))?.focus({
      preventScroll: true,
    })
  const button = (id: string, text: string, click: () => void, primary = false) => {
    const b = document.createElement('button')
    b.id = 'keep-' + id
    b.textContent = text
    b.onclick = click
    if (primary) b.className = 'primary'
    return b
  }
  const cancel = () =>
    button('cancel', 'Cancel', () => {
      draw()
      focus()
    })
  const change = (pins: string[], message: string) => {
    history.edit(pins)
    draw()
    status.textContent = message
    focus()
  }
  const preview = async () => {
    const back = cancel()
    status.textContent = ''
    content.replaceChildren('Making postcard…', back)
    back.focus()
    try {
      const { postcard } = await import('./card')
      if (!back.isConnected) return
      const canvas = postcard(
        history.pins.map((key) => ({
          model: byKey.get(key),
          name: titleFor(key),
          place: history.location(key),
        })),
      )
      const save = button(
        'save',
        'Save PNG',
        () => {
          const a = document.createElement('a')
          try {
            a.download = 'durian-roll-keepsakes.png'
            a.href = canvas.toDataURL('image/png')
            if (!a.href.startsWith('data:image/png;base64,')) throw Error('Empty postcard')
            document.body.append(a)
            a.click()
          } catch {
            status.textContent = 'Couldn’t save. Please try again.'
          } finally {
            a.remove()
          }
        },
        true,
      )
      content.replaceChildren(canvas, save, back)
      status.textContent = 'On this device only.'
      focus()
    } catch {
      if (back.isConnected) content.replaceChildren('Couldn’t make a postcard. Try again.', back)
    }
  }
  function draw(replace = false) {
    const pins = history.pins
    const index = pins.indexOf(current.key)
    const selected = titleFor(current.key)
    const title = document.createElement('strong')
    title.textContent = replace ? 'Replace which pin?' : 'My keepsakes'
    content.replaceChildren(title)
    status.textContent = ''
    if (pins.length && !replace) {
      content.append(
        button('reset', 'Reset', () => {
          const back = cancel()
          status.textContent = ''
          back.className = 'primary'
          content.replaceChildren(
            'Clear all pins? Your finds stay.',
            button('confirm', 'Clear pins', () => change([], 'Shelf cleared.')),
            back,
          )
          back.focus()
        }),
      )
    }
    const slots = document.createElement('div')
    slots.className = 'keep-slots'
    for (let i = 0; i < 3; i++) {
      const key = pins[i]
      if (!key) {
        const empty = document.createElement('span')
        empty.textContent = String(i + 1)
        slots.append(empty)
        continue
      }
      const model = byKey.get(key)
      const name = titleFor(key)
      const area = history.location(key)
      const slot = button(
        String(i),
        '',
        () => {
          if (replace) {
            const next = pins.slice()
            next[i] = current.key
            change(next, 'Replaced ' + name + ' with ' + selected)
          } else if (model) {
            select(open.indexOf(model))
            focus()
          } else
            change(
              pins.filter((k) => k !== key),
              'Unpinned ' + name,
            )
        },
        i === index || (replace && i === 0),
      )
      const action = replace ? 'Replace' : model ? 'View' : 'Unpin unavailable'
      slot.setAttribute('aria-label', `${action} ${name}, ${area}, pin ${i + 1} of ${pins.length}`)
      slot.setAttribute('aria-pressed', String(i === index))
      const icon = document.createElement('i')
      icon.className = 'thumb'
      const image = key.startsWith('service/')
        ? singleDeck(key.split('/')[1])
          ? 'Single-decker'
          : 'Double-decker'
        : name
      icon.setAttribute('style', badgeStyle(image))
      const label = document.createElement('b')
      label.textContent = name
      const place = document.createElement('small')
      place.textContent = model ? area : 'Unpin unavailable'
      slot.append(icon, label, place)
      slots.append(slot)
    }
    content.append(slots)
    if (replace) {
      content.append(cancel())
      content.querySelector('button')?.focus()
      return
    }
    if (index >= 0) {
      const move = (to: number) => {
        const next = pins.slice()
        next.splice(index, 1)
        next.splice(to, 0, current.key)
        change(next, selected + ' moved to pin ' + (to + 1))
      }
      if (index > 0) content.append(button('left', '← Left', () => move(index - 1)))
      if (index + 1 < pins.length) content.append(button('right', 'Right →', () => move(index + 1)))
      content.append(
        button('unpin', 'Unpin', () =>
          change(
            pins.filter((key) => key !== current.key),
            'Unpinned ' + selected,
          ),
        ),
      )
      for (const b of content.querySelectorAll('button:not(.keep-slots button, #keep-reset)'))
        b.setAttribute('aria-label', b.textContent + ': ' + selected)
    } else if (current.key !== 'hero') {
      const pin = button(
        'pin',
        pins.length === 3 ? 'Replace a pin' : 'Pin this find',
        () => {
          if (pins.length === 3) draw(true)
          else change([...pins, current.key], 'Pinned ' + selected)
        },
        true,
      )
      pin.setAttribute('aria-label', pin.textContent + ': ' + selected)
      content.append(pin)
    } else if (!pins.length) status.textContent = 'Choose a collected find to pin it here.'
    if (pins.length) content.append(button('card', 'Postcard', preview))
  }
  return (model: Exhibit) => {
    current = model
    draw()
  }
}
