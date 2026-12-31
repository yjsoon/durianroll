import * as T from 'three'

type Pen = CanvasRenderingContext2D

function paint(width: number, height: number, draw: (p: Pen) => void) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const p = c.getContext('2d')!
  draw(p)
  const map = new T.CanvasTexture(c)
  map.name = 'Night lap • ' + draw.name
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}

function polygon(p: Pen, colour: string, ...coords: number[]) {
  p.beginPath()
  for (let i = 0; i < coords.length; i += 2) p.lineTo(coords[i], coords[i + 1])
  p.closePath()
  p.fillStyle = colour
  p.fill()
}

function circle(p: Pen, x: number, y: number, radius: number, colour: string) {
  p.beginPath()
  p.arc(x, y, radius, 0, 2 * Math.PI)
  p.fillStyle = colour
  p.fill()
}

function randomSequence() {
  let seed = 421263
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// The tile spans 14 m by one floodlight interval. Avoid a pool of grey all
// the way across the circuit. Bright shoulders, darker tyre grooves, a cool
// seam between lamp banks and warm highlights close to the walls.
function asphalt(p: Pen) {
  const random = randomSequence()
  const w = p.canvas.width, h = p.canvas.height
  const data = p.createImageData(w, h)
  const bytes = data.data
  const column = Array.from({ length: w }, (_, x) => {
    const side = Math.abs(2 * x / w - 1)
    const tyre = Math.exp(-(((side - 0.137) * 17) ** 2))
    const wear = Math.max(0, 1 - side * 2.7)
    const edge = Math.max(0, (side - 0.85) / 0.15)
    return {
      base: 70 - 8 * wear - tyre * (15 + random() * 7) - 22 * edge * edge,
      power: 32 + 22 * side ** 2,
      tint: side * side * 9,
      groove: 0.8 * random() + 0.2,
    }
  })
  for (let y = 0, n = 0; y < h; y++) {
    const phase = 2 * Math.PI * y / h
    const light = 0.5 + 0.5 * Math.cos(phase)
    const lamp = light * light
    const wave = Math.round(Math.sin(phase) * 2.4 + Math.sin(2 * phase) * 1.8)
    for (let x = 0; x < w; x++) {
      const c = column[Math.min(w - 1, Math.max(0, x + wave))]
      const grain = 20 * (random() + random() - 1)
      const shade = c.base + lamp * c.power + grain - c.groove * 5
      bytes[n++] = shade + lamp * c.tint
      bytes[n++] = shade + 7 + light * 3
      bytes[n++] = shade + 20 + (1 - light) * 3
      bytes[n++] = 255
    }
  }
  p.putImageData(data, 0, 0)
  // Faint resurfacing joints, rubber laid down by the braking wheels and
  // small rubber marbles that gather off line. Keep the repeating seam clean.
  for (const x of [93, 174, 335, 436]) {
    p.fillStyle = '#141e331f'
    p.fillRect(x, 0, 1, h)
    p.fillStyle = '#f6eed30d'
    p.fillRect(x + 1, 0, 1, h)
  }
  for (let i = 0; i < 750; i++) {
    const side = random() < 0.5 ? 1 : -1
    const x = w / 2 + side * (w * (i < 90 ? 0.065 : 0.2 + random() * 0.27) + random() * 15)
    const y = random() * h
    p.fillStyle = random() < 0.3 ? '#f3ebcc38' : '#080e1b6d'
    p.fillRect(x, y, random() * 1.3 + 0.6, i < 90 ? random() * 95 : random() * 4 + 1)
  }
  // Drain grates set into the hard shoulder.
  for (const x of [1, w - 16]) {
    p.fillStyle = '#343c49'
    p.fillRect(x, 475, 15, 41)
    p.fillStyle = '#111d29'
    for (let y = 477; y < 515; y += 5) p.fillRect(x + 1, y, 13, 3)
  }
}

// One 0.3 × 0.4 m link, repeated in UV space. Sixteen-pixel tiles also
// keep the portable rasterizer from flattening alpha at lower mip levels.
function diamonds(p: Pen) {
  p.strokeStyle = '#8092a8'
  p.lineWidth = 1.08
  p.beginPath()
  for (let x = -16; x <= 32; x += 16) {
    p.moveTo(x, 0)
    p.lineTo(x - 16, 16)
    p.moveTo(x, 0)
    p.lineTo(x + 16, 16)
  }
  p.stroke()
}

const ink = '#0e213c', blue = '#1567bb', gold = '#ffda42', pearl = '#f7fbf8'

function mascot(p: Pen, x: number, y: number, r: number) {
  const points: number[] = []
  for (let i = 0; i < 26; i++) {
    const a = i * Math.PI / 13
    const k = r * (i % 2 ? 0.81 : 1)
    points.push(x + k * Math.cos(a), y + k * Math.sin(a))
  }
  polygon(p, '#aeeb31', ...points)
  circle(p, x, y + 2, r * 0.62, '#ffeb6d')
  circle(p, x - r * 0.24, y, r * 0.09, ink)
  circle(p, x + r * 0.25, y, r * 0.09, ink)
  p.fillStyle = ink
  p.fillRect(x - r * 0.1, y + r * 0.21, 0.2 * r, 0.08 * r)
  polygon(p, '#36da95', x - 1, y - r * 0.7, x + 7, y - r, x + 24, y - r, x + 15, y - r * 0.75)
}

// Each full-width wall illustration occupies 512 × 96 pixels. The narrow
// panels below them carry separate braking, turn and pit-lane markings.
export const paintBox = {
  blue: [0, 0, 512, 96],
  pearl: [512, 0, 512, 96],
  sg: [0, 96, 512, 96],
  roll: [512, 96, 512, 96],
  stripe: [0, 192, 512, 96],
  wings: [512, 192, 512, 96],
  left: [0, 288, 256, 96],
  right: [256, 288, 256, 96],
  check: [512, 288, 512, 96],
  oneFifty: [0, 384, 160, 128],
  hundred: [160, 384, 160, 128],
  fifty: [320, 384, 160, 128],
  pit: [480, 384, 224, 128],
  white: [928, 384, 96, 128],
}

function text(p: Pen, word: string, x: number, y: number, width: number, size: number, colour: string) {
  p.fillStyle = colour
  p.font = '900 ' + size + 'px Nunito, Arial, sans-serif'
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  p.fillText(word, x, y, width)
}

function panels(p: Pen) {
  p.fillStyle = pearl
  p.fillRect(0, 0, 1024, 512)
  const random = randomSequence()
  for (const [i, colour] of [blue, pearl, '#cb294e', '#0d3a64', '#1467a4', '#302965'].entries()) {
    p.save()
    p.translate(512 * (i % 2), 96 * Math.floor(i / 2))
    const g = p.createLinearGradient(0, 0, 0, 96)
    g.addColorStop(0, colour)
    g.addColorStop(0.75, colour)
    g.addColorStop(1, '#26344a')
    p.fillStyle = g
    p.fillRect(0, 0, 512, 96)
    p.fillStyle = '#ffffff7a'
    p.fillRect(0, 2, 512, 4)
    if (i === 2) {
      circle(p, 60, 45, 28, pearl)
      circle(p, 71, 40, 24, colour)
      for (let j = 0; j < 5; j++) {
        const a = (j * 2 / 5 - 0.5) * Math.PI
        circle(p, 73 + 13 * Math.cos(a), 43 + 13 * Math.sin(a), 3.7, pearl)
      }
      text(p, 'SINGAPORE', 284, 47, 377, 66, pearl)
    } else if (i === 3) {
      mascot(p, 59, 46, 41)
      text(p, 'DURIAN', 210, 47, 205, 64, '#f8fbcc')
      text(p, 'ROLL', 395, 47, 149, 64, '#bef741')
    } else if (i === 4 || i === 5) {
      const c = i === 4 ? '#55d3ed' : '#bb82ff'
      for (let j = 0; j < 8; j++) {
        const x = j * 65
        polygon(p, c, x - 30, 80, x + 30, 12, x + 52, 12, x - 8, 80)
      }
      if (i === 5) {
        polygon(p, '#292460', 120, 9, 412, 9, 383, 82, 90, 82)
        text(p, 'NIGHT LAP', 253, 47, 264, 52, pearl)
      }
    }
    // Expansion joints, anchor bolts and scuffs along the concrete toe.
    for (const x of [0, 508]) {
      p.fillStyle = '#0d204b5d'
      p.fillRect(x, 0, 4, 96)
      for (const y of [16, 68]) circle(p, x === 0 ? 14 : 498, y, 2.4, '#07173380')
    }
    for (let j = 0; j < 68; j++) {
      p.fillStyle = '#0b16363d'
      p.fillRect(8 + random() * 458, 68 + 26 * random(), 36 * random(), 2.4 * random())
    }
    p.restore()
  }
  for (const side of [-1, 1]) {
    p.save()
    p.translate(128 + (side > 0 ? 256 : 0), 336)
    p.scale(side, 1)
    p.beginPath()
    p.rect(-128, -48, 256, 96)
    p.clip()
    p.fillStyle = ink
    p.fillRect(-128, -48, 256, 96)
    for (let x = -135; x < 128; x += 66) {
      polygon(p, gold, x, -38, x + 34, -38, x + 66, 0, x + 34, 38, x, 38, x + 32, 0)
    }
    p.restore()
  }
  p.fillStyle = ink
  for (let j = 0; j < 3; j++)
    for (let i = j % 2; i < 16; i += 2) p.fillRect(512 + i * 32, 288 + j * 32, 32, 32)
  for (const [i, word] of ['150', '100', '50'].entries()) {
    const x = i * 160
    p.fillStyle = ink
    p.fillRect(x, 384, 160, 128)
    p.fillStyle = i === 2 ? gold : pearl
    p.fillRect(x + 7, 391, 146, 114)
    text(p, word, x + 80, 452, 132, 94, ink)
  }
  p.fillStyle = blue
  p.fillRect(480, 384, 224, 128)
  text(p, 'PIT', 592, 451, 174, 114, pearl)
  p.fillStyle = '#fff'
  p.fillRect(928, 384, 96, 128)
}

export function circuitMaps() {
  return {
    asphalt: paint(512, 1024, asphalt),
    panels: paint(1024, 512, panels),
    net: paint(16, 16, diamonds),
  }
}
