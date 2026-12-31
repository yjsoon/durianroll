import { Turntable, type Exhibit } from '../../collection'

// One private Lite turntable per preview. The live pile and the gallery's
// current camera never move. Keep all captions inside a 50 px print margin.
export function postcard(pins: { model?: Exhibit; name: string; place: string }[]) {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 800
  canvas.setAttribute(
    'aria-label',
    'Singapore postcard: ' + pins.map((p) => `${p.name} in ${p.place}`).join(', '),
  )
  const p = canvas.getContext('2d')!
  const ink = '#153749',
    paper = '#fffae6',
    red = '#db473b',
    teal = '#086c68'
  function rect(x: number, y: number, w: number, h: number, r: number, color: string) {
    p.beginPath()
    p.roundRect(x, y, w, h, r)
    p.fillStyle = color
    p.fill()
  }
  function text(label: string, x: number, y: number, size: number, width: number, color = ink, bold = false) {
    p.fillStyle = color
    p.font = bold ? `700 ${size}px Fredoka, sans-serif` : `900 ${size}px Nunito, sans-serif`
    p.fillText(label, x, y, width)
  }
  rect(0, 0, 1200, 800, 0, paper)
  p.save()
  p.transform(1, 0, -0.65, 1, 0, 0)
  for (let x = 0; x < 1800; x += 62) rect(x, 0, 33, 800, 0, x % 124 ? red : teal)
  p.restore()
  rect(19, 19, 1162, 762, 6, paper)
  text('DURIAN ROLL   /   MY KEEPSAKES', 68, 83, 25, 600, teal)
  text('Greetings from Singapore!', 64, 164, 76, 890, ink, true)
  // A little spiky cancellation stamp, with curved post-office ink lines.
  p.save()
  p.translate(1051, 118)
  p.rotate(-0.16)
  p.strokeStyle = red
  p.lineWidth = 5
  p.beginPath()
  p.arc(0, 0, 67, 0, 2 * Math.PI)
  p.stroke()
  p.beginPath()
  for (let j = 0; j < 32; j++) {
    const r = j % 2 ? 40 : 53
    p.lineTo(Math.cos((j * Math.PI) / 16) * r, Math.sin((j * Math.PI) / 16) * r)
  }
  p.fillStyle = red
  p.fill()
  p.textAlign = 'center'
  text('SG', 0, 14, 42, 69, paper, true)
  for (const y of [-16, 0, 16]) {
    p.beginPath()
    p.moveTo(51, y)
    p.bezierCurveTo(82, y - 18, 89, y + 17, 114, y)
    p.stroke()
  }
  p.restore()
  const viewer = new Turntable()
  p.textAlign = 'center'
  pins.forEach(({ model, name, place }, i) => {
    const x = 600 + (i - (pins.length - 1) / 2) * 368
    const accent = [teal, '#ab4627', '#286184'][i]
    rect(x - 174, 211, 348, 468, 32, ink)
    rect(x - 174, 204, 348, 466, 32, ['#b9eada', '#ffda8a', '#bde8f6'][i])
    rect(x - 151, 224, 55, 39, 20, accent)
    text('0' + (i + 1), x - 124, 252, 25, 49, paper, true)
    p.beginPath()
    p.ellipse(x, 524, 111, 10, 0, 0, Math.PI * 2)
    p.fillStyle = '#15374922'
    p.fill()
    try {
      if (!model) throw Error('Unavailable')
      viewer.select(model)
      const image = viewer.cutout(448)
      if (image.width <= 1) throw Error('Blank')
      p.drawImage(image, x - 137, 255, 274, 274)
    } catch {
      text(name[0], x, 450, 166, 240, accent, true)
    }
    p.font = '700 33px Fredoka, sans-serif'
    const words = name.split(' ')
    let split = 0
    if (p.measureText(name).width > 310) {
      for (let j = 1; j < words.length; j++)
        if (
          Math.abs(words.slice(0, j).join(' ').length - name.length / 2) <
          Math.abs(words.slice(0, split).join(' ').length - name.length / 2)
        )
          split = j
    }
    if (split) text(words.slice(0, split).join(' '), x, 566, 30, 310, ink, true)
    text(words.slice(split).join(' '), x, split ? 599 : 583, split ? 30 : 33, 310, ink, true)
    text(place, x, 640, 24, 310, accent)
  })
  text('Map © OpenStreetMap contributors · openstreetmap.org/copyright', 600, 720, 20, 1060)
  text('Contains information from URA via data.gov.sg · Singapore Open Data Licence 1.0', 600, 748, 19, 1060)
  return canvas
}
