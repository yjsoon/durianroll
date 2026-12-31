/** npm run paint-menus. Match the bilingual order, prices, dishes and
 * cabinet contents on the playable aisle. The outer 73 bays get the
 * twelve contributed panels and rotating traditional fascia designs. */
import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { createHawkerSigns, dish, menu } from './src/swarm/hawker-signs'
import { menus } from './src/menus'
import { boardLabel, boardCount, boardSize, firstWing, lastWing, rectangle } from './src/market-boards'
Object.assign(globalThis, { Path2D })
for (const [family, weight] of [
  ['Fredoka', 700],
  ['Nunito', 900],
] as const) {
  const f = family.toLowerCase()
  if (
    !GlobalFonts.registerFromPath(
      'node_modules/@fontsource/' + f + '/files/' + f + '-latin-' + weight + '-normal.woff',
      family,
    )
  )
    throw Error('Missing local ' + family + ' font')
}
if (!GlobalFonts.families.some((x) => x.family.includes('Noto Sans CJK')))
  throw Error('Install fonts-noto-cjk before generating the menus')
const sheet = createCanvas(boardSize, boardSize),
  p = sheet.getContext('2d')
const wing = createCanvas(1, 1),
  signs = createHawkerSigns(wing as unknown as HTMLCanvasElement)
const cream = '#fff5d8',
  gold = '#ffcf4b',
  ink = '#34212a',
  jade = '#028f82'
p.fillStyle = cream
p.fillRect(0, 0, boardSize, boardSize)
p.textAlign = 'center'
p.textBaseline = 'middle'
p.lineCap = 'round'
p.lineJoin = 'round'

function oval(c: string, x: number, y: number, w: number, h: number, a = 0) {
  p.fillStyle = c
  p.beginPath()
  p.ellipse(x, y, w, h, a, 0, Math.PI * 2)
  p.fill()
}
function path(c: string, d: string) {
  p.fillStyle = c
  p.fill(new Path2D(d))
}
function shuiKueh() {
  // Five cakes on a banana leaf, with chai poh and a dab of sambal.
  oval(ink, 0, 8, 96, 65)
  oval(cream, 0, 2, 96, 65)
  oval('#197456', 0, 2, 89, 58)
  for (const [x, y] of [[-32, -32], [25, -32], [-56, 1], [0, 1], [49, 10]]) {
    oval('#dcbf98', x, y + 7, 27, 18)
    oval('#fffdf6', x, y, 28, 18)
    oval('#8c3512', x, y - 2, 18, 10)
    for (let k = 0; k < 6; k++) oval('#d67c26', x + 11 * Math.sin(k * 4), y - 3 + 5 * Math.cos(k), 5, 3, k)
  }
  oval('#bd2116', -16, 37, 25, 13)
  oval('#ff5726', -20, 34, 16, 7)
}
function tea() {
  oval(ink, 0, 43, 87, 27)
  oval(cream, 0, 38, 87, 26)
  oval('#83dcca', 0, 37, 74, 19)
  oval(cream, 52, -2, 37, 30, -0.3)
  oval('#035645', 54, -2, 24, 17, -0.3)
  path(cream, 'M-71 -29 Q-70 46 -11 45 Q46 44 49 -29Z')
  path('#058973', 'M-70 -14 Q-12 10 47 -14 L43 -1 Q-14 26 -68 -2Z')
  path('#2da975', 'M-63 9 Q-14 32 39 8 L30 22 Q-14 38 -56 22Z')
  oval('#fffdf3', -11, -29, 60, 22)
  oval('#49281e', -11, -29, 53, 16)
  oval('#ac6733', -13, -32, 39, 8)
  oval('#62341d', -6, -30, 37, 8)
  for (const x of [-35, 0, 24]) {
    p.strokeStyle = cream
    p.lineWidth = 6
    p.stroke(new Path2D('M' + x + ' -54 c15 -9 -15 -13 1 -26'))
  }
}
function cold(pink: boolean) {
  const c = pink ? '#ed3862' : '#ff931c'
  p.fillStyle = cream
  p.fillRect(-54, -50, 108, 121)
  p.fillStyle = c
  p.fillRect(-44, -30, 88, 91)
  p.fillStyle = pink ? '#ffb9c3' : '#ffca35'
  p.fillRect(-44, -25, 88, 29)
  oval('#fffafa', 0, -51, 54, 16)
  oval(c, 0, -48, 43, 10)
  p.strokeStyle = jade
  p.lineWidth = 10
  p.stroke(new Path2D('M-19 -43 L-32 -79 L-62 -82'))
  for (const [x, y] of [
    [-22, 5],
    [8, -11],
    [21, 29],
    [-14, 42],
  ]) {
    p.save()
    p.translate(x, y)
    p.rotate(0.47)
    p.fillStyle = '#fffcefbc'
    p.fillRect(-11, -11, 22, 22)
    p.restore()
  }
  if (pink) {
    oval('#24833f', 47, 20, 30, 13, -0.36)
    for (let i = 0; i < 5; i++) oval(c, 56 + 16 * Math.cos(i * 1.257), 43 + 16 * Math.sin(i * 1.257), 13, 14)
    oval(gold, 56, 43, 11, 11)
  } else {
    oval(cream, 53, 36, 35, 35)
    oval('#ef6c16', 53, 36, 30, 30)
    for (let j = 0; j < 8; j++)
      oval(gold, 53 + 15 * Math.cos(j * 0.785), 36 + 15 * Math.sin(j * 0.785), 12, 5, j * 0.785)
  }
}
function buns() {
  oval(ink, 0, 35, 90, 39)
  p.fillStyle = '#cf7032'
  p.fillRect(-90, -9, 180, 39)
  oval('#ec9848', 0, 26, 90, 32)
  oval('#ffd384', 0, -9, 90, 38)
  oval('#8e4024', 0, -7, 82, 30)
  for (const [x, y] of [
    [0, -39],
    [-39, -11],
    [34, -7],
  ]) {
    oval(cream, x, y, 34, 28)
    for (let j = -2; j <= 2; j++) oval('#ffd987', x + 9 * j, y - 12, 2.4, 10, j * 0.24)
    oval('#fffdf5', x, y - 21, 14, 8)
    oval('#f4574a', x, y - 23, 6, 5)
  }
  oval('#bf6329', 0, 14, 82, 5)
}

function primary(i: number) {
  const [name, chinese, bg, price, pickup, unit] = menus[i],
    [x, y] = [505, 112]
  p.fillStyle = cream
  p.fillRect(0, 0, 1024, 224)
  p.fillStyle = bg
  p.fillRect(16, 16, 992, 192)
  p.strokeStyle = gold
  p.lineWidth = 3
  p.strokeRect(25, 25, 974, 174)
  p.save()
  p.translate(140, y)
  const found = menu.find((m) => m[0] === name)
  if (pickup === 42) shuiKueh()
  else if (pickup === 2) tea()
  else if (found) dish(p as unknown as CanvasRenderingContext2D, found[0])
  else if (i === 6) buns()
  else if (i === 3 || i === 8) cold(i === 8)
  else throw Error('Missing menu illustration ' + name)
  p.restore()
  // Short Chinese names get a pair of enamel lines to balance the plate.
  const title = chinese.split('').join(' ')
  p.font = '700 61px "Noto Sans CJK SC","Noto Sans CJK JP"'
  const half = Math.min(226, p.measureText(title).width * 0.5)
  p.fillStyle = gold
  if (half < 182)
    for (const side of [-1, 1]) {
      const line = 214 - half
      p.fillRect(x + side * (half + line * 0.5 + 23) - line * 0.5, 67, line, 4)
    }
  p.fillStyle = cream
  p.fillText(title, x, 69, 452)
  p.fillStyle = ink
  p.font = '700 82px Fredoka, sans-serif'
  p.fillText(name.toUpperCase(), x + 2, 155, 516)
  p.fillStyle = '#fffdf6'
  p.fillText(name.toUpperCase(), x, 149, 516)
  p.fillStyle = cream
  p.fillRect(786, 40, 196, 144)
  p.fillStyle = gold
  p.fillRect(786, 110, 196, 74)
  p.fillStyle = ink
  p.font = '900 50px Nunito,sans-serif'
  p.fillText(unit ?? '#02-' + (i + 12), 884, 77, 183)
  p.font = '900 57px Nunito,sans-serif'
  p.fillText('S' + price, 884, 150, 181)
}
for (let i = 0; i < boardCount; i++) {
  const { x, y, w, h } = rectangle(i)
  p.save()
  p.translate(x, y)
  if (i < firstWing) primary(i)
  else if (i < lastWing) {
    const n = i - firstWing
    p.drawImage(wing, (n % 2) * 976, Math.floor(n / 2) * 224, 976, 224, 0, 0, w, h)
  } else {
    p.fillStyle = cream
    p.fillRect(0, 0, w, h)
    p.fillStyle = ['#a12b22', '#04796f', '#a65018', '#225c8c', '#902f52'][i % 5]
    p.fillRect(7, 7, w - 14, h - 14)
    p.strokeStyle = gold
    p.lineWidth = 2
    p.strokeRect(14, 14, w - 28, h - 28)
    p.fillStyle = cream
    p.font = '900 47px Nunito,"Noto Sans CJK SC","Noto Sans CJK JP",sans-serif'
    p.fillText(boardLabel(i), w * 0.5, h * 0.535, w - 52)
  }
  p.restore()
}
signs.dispose()
const bytes = sheet.toBuffer('image/webp', 92)
writeFileSync('public/map/atlas/hawker.webp', bytes)
console.log(boardCount, 'menu illustrations and panels in', bytes.length, 'bytes')
