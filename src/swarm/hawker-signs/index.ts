import * as T from 'three'

export const menu = [
  ['Chicken Rice', '4.50', '#b52d29'],
  ['Laksa', '4.00', '#006b68'],
  ['Nasi Lemak', '4.50', '#236538'],
  ['Satay', '6.00', '#7f3159'],
  ['Roti Prata', '2.50', '#244e91'],
  ['Prawn Mee', '4.50', '#a33715'],
  ['Kaya Toast', '2.00', '#88451f'],
  ['Chwee Kueh', '3.00', '#08607b'],
  ['Chilli Crab', '28.00', '#99223e'],
  ['Fishball Mee', '4.00', '#4b4189'],
  ['Curry Puff', '1.80', '#156357'],
  ['Ice Kachang', '2.80', '#a11e65'],
] as const

const cream = '#fff5d8', gold = '#ffcf4b', ink = '#34212a'
const width = 976, height = 224, pad = 8

// Coordinates relative to the centre of the enamel plate.
export function dish(c: CanvasRenderingContext2D, name: typeof menu[number][0]) {
  const red = '#ef4224', leaf = '#288448', mint = '#b8ea7a', toast = '#d3772a', brown = '#843924'
  function oval(color: string, x: number, y: number, w: number, h: number, angle = 0) {
    c.beginPath()
    c.ellipse(x, y, w, h, angle, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  function shape(color: string, d: string, stroke = 0) {
    const path = new Path2D(d)
    if (stroke) {
      c.lineWidth = stroke
      c.strokeStyle = color
      c.stroke(path)
    } else {
      c.fillStyle = color
      c.fill(path)
    }
  }
  function egg(x: number, y: number) {
    oval('white', x, y, 23, 18, -0.45)
    oval('#ffae14', x + 3, y, 12, 12)
  }
  function cucumber() {
    for (const x of [-54, -37, -20]) {
      oval(leaf, x, 19, 14, 19, 0.5)
      oval(mint, x, 17, 10, 15, 0.5)
      oval(cream, x, 17, 3, 7, 0.5)
    }
  }
  function bowl() {
    shape(ink, 'M-85 -8 Q-74 61 0 61 Q74 61 85 -8Z')
    shape(cream, 'M-80 -8 Q-68 55 0 55 Q68 55 80 -8Z')
    shape('#138282', 'M-66 17 Q0 55 66 17', 7)
    oval(cream, 0, -9, 82, 34)
  }
  function prawn(x: number, y: number) {
    c.save()
    c.translate(x, y)
    shape('#ff7542', 'M12 13 C-36 22 -19 -33 9 -14 Q27 -5 12 13 L32 5 L26 25Z')
    shape(cream, 'M-13 9 L-5 2 M-15 -6 L-6 -4 M0 -14 L0 -6', 4)
    oval(ink, 10, -6, 3, 3)
    c.restore()
  }
  oval(ink, 0, 10, 91, 55)
  oval(cream, 0, 4, 90, 54)
  oval('#81cfc5', 0, 3, 80, 46)
  oval('#ffedae', 0, 3, 75, 41)
  switch (name) {
    case 'Chicken Rice':
      oval('#fffdf4', -29, -19, 38, 32)
      for (let i = 0; i < 5; i++) {
        oval(toast, 9 + i * 12, 8 - i * 5, 12, 29, -0.43)
        oval('#ffdc98', 9 + i * 12, 12 - i * 5, 9, 23, -0.43)
      }
      cucumber()
      oval(red, 61, 23, 14, 9)
      break
    case 'Nasi Lemak':
      shape(leaf, 'M-78 -21 L44 -45 L77 21 L-48 43Z')
      oval(cream, 10, -9, 42, 37)
      egg(19, -19)
      oval('#bb301a', -33, -14, 25, 19)
      for (let i = 0; i < 5; i++) oval(brown, 35 + i * 6, 25 - i * 5, 13, 3, 0.5)
      cucumber()
      break
    case 'Satay':
      cucumber()
      oval(brown, 46, 19, 25, 17)
      oval(toast, 46, 16, 21, 12)
      for (let i = 0; i < 3; i++) {
        c.save()
        c.translate(-18 + i * 26, -9)
        c.rotate(0.65)
        shape('#f4ad4e', 'M0 -68 V82', 6)
        for (let y = -52; y <= 12; y += 16) {
          oval(brown, 0, y, 14, 12)
          oval('#ea8626', -2, y - 3, 10, 7, 0.3)
        }
        c.restore()
      }
      break
    case 'Roti Prata':
      for (const y of [14, 1, -12]) {
        oval(brown, -16, y, 59, 28)
        oval('#ffce78', -16, y - 5, 58, 27)
      }
      shape(toast, 'M-59 -19 C-39 -47 56 -24 16 -10 S-58 -13 -31 -20 Q-15 -25 -5 -18', 5)
      oval(ink, 54, 16, 30, 20)
      oval(cream, 54, 12, 29, 19)
      oval('#cd4918', 54, 12, 24, 14)
      oval(leaf, 57, 9, 10, 4, -0.6)
      break
    case 'Laksa':
    case 'Prawn Mee':
    case 'Fishball Mee':
      bowl()
      oval(name === 'Laksa' ? '#e34716' : brown, 0, -9, 74, 28)
      for (let i = 0; i < 4; i++) {
        c.save()
        c.translate(-51 + i * 23, -9)
        shape(name === 'Laksa' ? cream : gold, 'M0 9 C-19 -13 32 -25 16 -4 S22 21 30 6', 5)
        c.restore()
      }
      if (name === 'Fishball Mee') {
        for (const x of [-43, -12, 19, 49]) oval('white', x, x % 3 === 0 ? -21 : -35, 17, 16)
      } else {
        prawn(-39, -26)
        if (name === 'Laksa') egg(30, -21)
        else prawn(22, -30)
      }
      for (let i = 0; i < 4; i++) oval(leaf, -19 + i * 9, -7, 5, 10, i)
      break
    case 'Kaya Toast':
      for (const y of [18, -15]) {
        c.save()
        c.translate(0, y)
        shape(brown, 'M-68 -9 L-10 -39 L69 -12 V8 L12 36 L-68 9Z')
        shape('#90b838', 'M-68 -2 L12 20 L69 -4 V4 L12 28 L-68 5Z')
        shape('#f29b36', 'M-68 -11 L-10 -42 L69 -13 L12 16Z')
        shape('#ffca69', 'M-50 -12 L-9 -34 L51 -13 L11 8Z')
        c.restore()
      }
      shape('#fff491', 'M-21 -29 L2 -39 L25 -31 L2 -19Z')
      break
    case 'Chwee Kueh':
      for (const [x, y] of [[-34, -23], [32, -20], [0, 13]]) {
        oval('#d5c7aa', x, y + 8, 32, 18)
        oval('white', x, y, 34, 19)
        for (let i = 0; i < 11; i++) oval(i % 3 ? brown : toast, x + Math.sin(i * 4) * 14, y + Math.cos(i) * 6, 7, 5, i)
      }
      oval(red, 50, 17, 16, 10)
      break
    case 'Chilli Crab':
      oval('#a42c19', 0, 7, 73, 39)
      for (const side of [-1, 1]) {
        c.save()
        c.scale(side, 1)
        shape(red, 'M26 -9 L48 -27 Q29 -49 56 -64 L56 -43 L75 -56 Q86 -23 61 -20 L40 1Z')
        for (let i = 0; i < 3; i++) {
          c.translate(-6, 12)
          shape('#ff6936', 'M36 -10 L69 -8 L77 5', 6)
        }
        c.restore()
      }
      oval(red, 0, 0, 45, 32)
      oval('#ff873d', -8, -10, 27, 13)
      for (const x of [-16, 16]) oval(ink, x, -29, 5, 5)
      break
    case 'Curry Puff':
      for (const x of [-20, 19]) {
        c.save()
        c.translate(x, x * 0.65)
        c.rotate(-0.35)
        shape(brown, 'M-61 6 C-56 -73 56 -73 61 6 Q0 44 -61 6')
        shape('#ffaf33', 'M-59 3 C-54 -66 54 -66 59 3 Q0 33 -59 3')
        for (let i = -5; i <= 5; i++) oval(toast, i * 10, 13 - i * i * 0.5, 5, 9, 0.6)
        oval(gold, -15, -25, 21, 6, -0.4)
        c.restore()
      }
      break
    case 'Ice Kachang':
      bowl()
      shape('white', 'M-71 -6 Q0 -143 71 -6 Q0 26 -71 -6')
      shape('#f33460', 'M-69 -6 Q-22 -91 7 -72 L-20 -44 L-20 -20 L-37 -27 L-48 1Z')
      shape('#2eb567', 'M5 -72 Q39 -68 69 -6 L42 1 L32 -29 L24 -18Z')
      for (let i = 0; i < 12; i++) oval(i % 3 ? gold : brown, 42 * Math.sin(i * 5), -7 + 8 * Math.cos(i), 7, 5)
  }
}

export function createHawkerSigns(canvas = document.createElement('canvas')) {
  canvas.width = width * 2
  canvas.height = height * menu.length / 2
  const c = canvas.getContext('2d')!
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const boards = menu.map(([name, price, color], i) => {
    const x = (i % 2) * width, y = Math.floor(i / 2) * height
    c.save()
    c.translate(x, y)
    c.fillStyle = cream
    c.fillRect(0, 0, width, height)
    c.fillStyle = color
    c.fillRect(15, 15, 946, 194)
    c.strokeStyle = gold
    c.lineWidth = 3
    c.strokeRect(25, 25, 926, 174)
    c.save()
    c.translate(134, 112)
    dish(c, name)
    c.restore()
    c.fillStyle = gold
    for (const h of [51, 173]) {
      c.fillRect(263, h - 2, 187, 4)
      c.fillRect(512, h - 2, 187, 4)
      for (const dx of [-20, 0, 20]) {
        c.save()
        c.translate(481 + dx, h)
        c.rotate(Math.PI / 4)
        const r = dx ? 4 : 9
        c.fillRect(-r, -r, 2 * r, 2 * r)
        c.restore()
      }
    }
    c.font = '700 93px Fredoka, sans-serif'
    c.fillStyle = ink
    c.fillText(name.toUpperCase(), 483, 122, 477)
    c.fillStyle = cream
    c.fillText(name.toUpperCase(), 481, 116, 477)
    c.fillRect(742, 41, 192, 142)
    c.fillStyle = gold
    c.fillRect(742, 110, 192, 73)
    c.fillStyle = ink
    c.font = '900 51px Nunito, sans-serif'
    c.fillText(`#02-${22 + i}`, 838, 79, 174)
    c.font = '900 56px Nunito, sans-serif'
    c.fillText(`S$${price}`, 838, 150, 174)
    c.restore()

    const board = new T.PlaneGeometry(3.472, 0.754)
    const uv = board.getAttribute('uv')
    for (let j = 0; j < uv.count; j++) {
      uv.setXY(j, (x + pad + uv.getX(j) * (width - 2 * pad)) / canvas.width,
        1 - (y + pad + (1 - uv.getY(j)) * (height - 2 * pad)) / canvas.height)
    }
    return board
  })
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshBasicMaterial({ map })
  return { boards, material, dispose() {
    boards.forEach(board => board.dispose())
    material.dispose()
    map.dispose()
  } }
}
