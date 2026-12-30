import { format, type Game } from './game'
import { mulberry } from './geo'

const ink = '#133548',
  paper = '#fff9dd',
  gold = '#ffce2f',
  green = '#087666',
  red = '#ec4d40',
  blue = '#3182b3'
const big = 'Fredoka, Nunito, sans-serif'
/** A local souvenir of a frozen in-game pose. The only data used here
 * are the public place label, the rendered model and the roll stats. */
export function postcard(g: Game, area: string, cutout: HTMLCanvasElement) {
  const c = document.createElement('canvas')
  c.width = 1440
  c.height = 1080
  const p = c.getContext('2d')!
  const paint = (col: string) => (p.fillStyle = col)
  const box = (x: number, y: number, w: number, h: number, col: string, r = 0) => {
    paint(col)
    if (!r) {
      p.fillRect(x, y, w, h)
      return
    }
    p.beginPath()
    p.roundRect(x, y, w, h, r)
    p.fill()
  }
  const oval = (x: number, y: number, w: number, h: number, col: string) => {
    paint(col)
    p.beginPath()
    p.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    p.fill()
  }
  const text = (
    s: string,
    x: number,
    y: number,
    px: number,
    col = ink,
    max = 999,
    face = 'Nunito, sans-serif',
  ) => {
    p.font = (face === big ? '700 ' : '900 ') + px + 'px ' + face
    paint(col)
    p.fillText(s, x, y, max)
  }
  const line = (x: number, y: number, u: number, v: number, width: number, col: string) => {
    p.beginPath()
    p.moveTo(x, y)
    p.lineTo(u, v)
    p.lineWidth = width
    p.strokeStyle = col
    p.stroke()
  }
  const rng = mulberry(859)
  box(0, 0, 1440, 1080, paper)
  p.save()
  p.beginPath()
  p.rect(14, 14, 1412, 1052)
  p.clip()
  for (let j = -14; j < 21; j++) line(j * 96, 1101, j * 96 + 870, -20, 31, j % 2 ? red : blue)
  p.restore()
  box(32, 32, 1376, 1016, paper)
  p.save()
  p.beginPath()
  p.roundRect(52, 52, 1336, 976, 21)
  p.clip()
  const sky = p.createLinearGradient(0, 52, 0, 838)
  sky.addColorStop(0, '#38c1ee')
  sky.addColorStop(1, '#b9efea')
  p.fillStyle = sky
  p.fillRect(52, 52, 1336, 796)
  oval(1092, 255, 151, 151, '#fff0a6')
  oval(1092, 255, 132, 132, '#ffdb50')
  for (const [x, y, r] of [
    [371, 366, 52],
    [152, 479, 62],
    [1164, 453, 68],
    [707, 185, 51],
    [1379, 320, 39],
  ]) {
    box(x - r * 2, y - r, 4.3 * r, r, '#ddfcfa', r)
    for (const [u, v, f] of [
      [-1.16, -0.8, 0.65],
      [0.04, -1.05, 1],
      [1.15, -0.75, 0.69],
    ])
      oval(x + r * u, y + v * r, f * r, f * r, '#effffd')
  }
  for (let x = 36; x < 1400; x += 50) {
    const h = rng() * 178 + 82
    box(x, 810 - h, 62, h, rng() > 0.5 ? '#68bcc5' : '#89ced3')
    for (let j = 0; j < Math.floor(h / 24); j++) box(x + 7, 820 - h + j * 24, 36, 7, '#ace3d8')
  }
  // HDB blocks to the west.
  for (const [x, y, w, col] of [
    [35, 547, 187, '#f57f54'],
    [213, 638, 174, green],
    [313, 502, 130, '#e7aa54'],
  ] as const) {
    box(x + 24, y - 15, w * 0.27, 19, col)
    box(x, y, w, 294, paper)
    for (let f = 0; f < 8; f++)
      for (let k = 1; k < 5; k++) box(x + (w * k) / 5 - 13, y + 28 * f + 19, 18, 13, '#366880')
    box(x + w * 0.72, y, 14, 300, col)
    box(x + 6, y, 12, 300, col)
    box(x, y, w, 9, col)
  }
  // Singapore Flyer.
  p.strokeStyle = paper
  p.lineWidth = 7
  p.beginPath()
  p.arc(1164, 585, 162, 0, 2 * Math.PI)
  p.stroke()
  for (let j = 0; j < 28; j++) {
    const a = (j * Math.PI) / 14,
      x = 1164 + Math.cos(a) * 162,
      y = 585 + Math.sin(a) * 162
    line(1164, 585, x, y, 2, paper)
    box(x - 11, y - 6, 23, 12, blue, 6)
  }
  line(1164, 585, 1096, 799, 14, paper)
  line(1164, 585, 1230, 799, 14, paper)
  // Bayfront, SkyPark and pool.
  for (let j = 0; j < 3; j++) {
    const x = 809 + j * 105
    line(x + 14, 538, x - 29, 788, 48, paper)
    box(x, 523, 56, 270, '#3789a5')
    for (let i = 0; i < 14; i++) box(x + 6, 539 + i * 17, 49, 3, '#8dd4d4')
    box(x + 54, 527, 8, 269, paper)
  }
  p.beginPath()
  p.moveTo(735, 500)
  p.lineTo(1172, 500)
  p.quadraticCurveTo(1156, 550, 1040, 549)
  p.lineTo(811, 549)
  p.quadraticCurveTo(756, 544, 735, 500)
  paint(paper)
  p.fill()
  box(792, 496, 262, 8, blue)
  for (let i = 0; i < 7; i++) oval(815 + i * 34, 491, 15, 11, green)
  for (let x = 26; x < 1469; x += 28) oval(x, 777, 43, 25 + rng() * 34, rng() > 0.5 ? '#67b642' : '#158e68')
  box(31, 779, 1374, 75, '#149dac')
  for (let i = 0; i < 50; i++) box(43 + 1330 * rng(), 783 + 54 * rng(), 24 + 47 * rng(), 4, '#77decd', 2)
  box(36, 844, 1374, 186, ink)
  oval(730, 798, 241, 25, '#073a584a')
  // The same turntable orientation the player chose.
  p.shadowColor = '#10304152'
  p.shadowBlur = 14
  p.shadowOffsetY = 16
  p.drawImage(cutout, 374, 96, 692, 692)
  p.shadowColor = 'transparent'
  p.restore()
  p.save()
  p.translate(98, 246)
  p.rotate(-0.124)
  p.transform(1, 0, -0.125, 1, 0, 0)
  p.lineJoin = 'round'
  p.lineWidth = 22
  p.strokeStyle = ink
  p.font = '700 114px ' + big
  for (const [s, x, y, col] of [
    ['Durian', 0, 0, gold],
    ['Roll', 43, 93, paper],
  ] as const) {
    p.strokeText(s, x, y + 6)
    p.strokeText(s, x, y)
    paint(col)
    p.fillText(s, x, y)
  }
  p.restore()
  p.save()
  p.translate(1233, 190)
  p.rotate(0.162)
  oval(0, 0, 106, 106, paper)
  for (let i = 0; i < 37; i++) {
    const a = (2 * Math.PI * i) / 37
    oval(105 * Math.cos(a), 105 * Math.sin(a), 7, 7, paper)
  }
  oval(0, 0, 96, 96, red)
  oval(0, 0, 91, 91, paper)
  oval(0, 0, 83, 83, red)
  p.textAlign = 'center'
  text('SINGAPORE', 0, -38, 20, paper, 126)
  text(g.won ? 'WIN' : 'SG', 0, 22, 68, paper, 132, big)
  text(g.won ? 'LIAO LOR!' : 'ON A ROLL', 0, 53, 19, paper, 123)
  p.restore()
  const label = g.won ? 'Win liao lor!' : area
  text(
    g.won
      ? 'ALL 22 ISLANDS'
      : g.trial
        ? 'TIME TRIAL'
        : g.countdown
          ? 'COUNTDOWN'
          : g.quick
            ? 'QUICK ROLL'
            : 'FREE PLAY',
    98,
    907,
    26,
    gold,
  )
  text(label, 96, 977, 57, paper, 514, big)
  for (const [j, [field, value]] of [
    ['DIAMETER', format(g.d)],
    ['PICKUPS', g.count.toLocaleString('en-SG')],
    ['POINTS', g.points.toLocaleString('en-SG')],
  ].entries()) {
    const x = 652 + j * 232
    line(x - 20, 889, x - 20, 982, 2, '#689296')
    text(field, x, 907, 24, '#8ee5d9')
    text(value, x, 972, 45, paper, 187, big)
  }
  return c
}
export function savePostcard(canvas: HTMLCanvasElement) {
  const a = document.createElement('a')
  a.download = 'durian-roll.png'
  a.href = canvas.toDataURL('image/png')
  document.body.appendChild(a)
  a.click()
  a.remove()
}
