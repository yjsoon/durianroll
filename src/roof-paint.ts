// Every 512px facade plate also holds a roof plan at the top and a
// 56px tool strip on the right. The medium-distance mesh and distant
// instances share the same sheet and mipmaps.
type Paint = (color: string, x: number, y: number, w: number, h: number) => void
const edge = '#fff9e6'
const dark = '#253c4e'

export function roofPlan(p: CanvasRenderingContext2D, rect: Paint, k: number, roof: string) {
  const line = (color: string, width: number, ...points: number[]) => {
    p.beginPath()
    p.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) p.lineTo(points[i], points[i + 1])
    p.strokeStyle = color
    p.lineWidth = width
    p.stroke()
  }
  const plant = (x: number, y: number, width: number, depth: number) => {
    rect('#423a3d53', x + 10, y + 5, width, depth)
    rect('#b1b2a8', x + 7, y + 3, width, depth)
    rect(edge, x, y, width, depth)
    rect('#84969a', x + 5, y + 3, width - 10, depth - 6)
    for (let i = 0; i < Math.floor(width / 22); i++) {
      rect('#5a7481', x + 8 + i * 21, y + 6, 15, depth - 12)
      rect('#abc7c6', x + 8 + i * 21, y + 7, 15, 3)
    }
  }
  const pv = (x: number, y: number, width: number, depth: number) => {
    rect('#42465260', x + 6, y + 3, width, depth)
    rect('#bbd0d3', x, y, width, depth)
    const count = Math.round(width / 14)
    const size = width / count
    for (let i = 0; i < count; i++) {
      rect(i % 4 === 0 ? '#3e6280' : '#426f93', x + i * size + 1, y + 1, size - 2, depth - 2)
      rect('#86bccc', x + i * size + 1, y + depth * 0.48, size - 2, 1.8)
    }
  }
  rect(roof, 0, 0, 512, 90)
  if (k === 15 || (k >= 1 && k <= 3)) {
    // Ridge, party walls and hip runs. Long terraces in the snapshot
    // generally have the road along the short edge of each plot.
    for (let i = 0; i < 512; i += 11) rect('#40161f32', i, 0, 2, 90)
    for (let i = 0; i < 90; i += 8) rect('#fff2cb31', 0, i, 512, 2)
    const rows = k === 15 ? 3 : k === 2 ? 1 : 2
    for (let i = 0; i < rows; i++) {
      const x = (i * 512) / rows,
        w = 512 / rows
      rect('#2c131f42', x, 0, w * 0.5, 90)
      rect('#ffebbcac', x + w * 0.5 - 3, 0, 5, 90)
      rect('#401c259d', x + 3, 0, 5, 90)
      if (k !== 15) {
        line('#ffecc574', 3, x, 0, x + w * 0.5, 24, x + w, 0)
        line('#602a3853', 3, x, 90, x + w * 0.5, 66, x + w, 90)
      } else {
        rect('#fff6dab0', x, 0, 6, 90)
        rect('#4c363638', x, 58, w, 32)
      }
    }
    if (k === 2) pv(112, 19, 124, 48)
    rect('#ffdfb56b', 0, 4, 512, 3)
    rect('#542d395f', 0, 82, 512, 6)
    return
  }
  if (k === 11) {
    for (let i = 0; i < 512; i += 12) rect('#28354734', i, 0, 3, 90)
    rect('#314e6836', 0, 46, 512, 44)
    rect('#ddf1f7', 0, 42, 512, 4)
    for (let i = 0; i < 6; i++) rect('#f5f3e7', 30 + i * 84, 10, 14, 67)
    return
  }
  rect('#47504c60', 4, 4, 506, 80)
  rect(roof, 10, 9, 495, 74)
  for (let i = 42; i < 490; i += 42) rect('#6a71721d', i, 9, 2, 72)
  for (let j = 27; j < 76; j += 17) rect('#7d86851f', 10, j, 494, 1.5)
  if (k === 13) {
    rect('#859697', 24, 15, 464, 60)
    for (let i = 36; i < 489; i += 17) {
      rect(edge, i, 15, 2, 17)
      rect(edge, i, 58, 2, 17)
    }
    for (let i = 0; i < 9; i++)
      rect(['#ececd9', '#304967', '#b44437'][i % 3], 55 + 46 * i, i % 3 ? 15 : 58, 11, 15)
    plant(327, 29, 83, 34)
  } else if (k === 7) {
    rect('#7aa69b', 15, 12, 484, 4)
    rect('#7aa69b', 15, 75, 484, 4)
    plant(75, 23, 55, 35)
    plant(377, 35, 64, 33)
    rect('#a19e8d', 184, 42, 142, 4)
  } else if (k >= 4 && k <= 6) {
    const x = k === 4 ? 42 : k === 5 ? 307 : 222
    plant(x, 18, 96, 46)
    const from = k === 4 ? 194 : 33
    pv(from, 19, k === 6 ? 145 : 201, 21)
    if (k !== 4) pv(from, 47, k === 6 ? 145 : 201, 20)
    if (k === 6) plant(378, 32, 55, 26)
  } else if (k === 12 || k === 14) {
    rect('#64885d', 28, 18, 255, 47)
    rect('#9bc464', 36, 22, 238, 38)
    if (k === 12) {
      rect(edge, 66, 25, 176, 32)
      rect('#2daabd', 73, 28, 162, 26)
      rect('#83d9d6', 74, 44, 161, 10)
    } else {
      line(edge, 2, 82, 22, 82, 59, 218, 59, 218, 23, 82, 23)
      rect(edge, 149, 23, 2, 36)
    }
    plant(327, 18, 106, 47)
  } else if (k === 8 || k === 9 || k === 10) {
    const x = k === 8 ? 98 : k === 9 ? 208 : 165
    rect('#23374560', x + 18, 20, 199, 55)
    rect('#e1ebeb', x, 13, 197, 54)
    rect('#567589', x + 6, 17, 184, 46)
    plant(x + 25, 22, 77, 34)
    pv(x + 112, 23, 60, 33)
    if (k === 8) plant(340, 29, 62, 35)
    if (k === 9) pv(61, 23, 99, 43)
  } else {
    pv(72, 25, 149, 33)
    plant(316, 20, 83, 43)
  }
}

export const letters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
// Utilities occupy 56 x 56 cells in the right hand strip. Keep UVs 3px
// from the edges so neighbouring fixtures never show through on a roof.
export const enum Swatch {
  White,
  Slab,
  Steel,
  Clay,
  Lawn,
  Solar,
  Louvres,
  Fan,
  Pool,
  Pitch,
  Parking,
  Skylight,
  Tank,
  Balcony,
  Tile,
  Glass,
}

export function roofSwatches(p: CanvasRenderingContext2D, rect: Paint, k: number) {
  const inset = 456
  p.save()
  p.translate(inset, 96)
  rect('#ffffff', 0, 0, 56, 56)
  if (k === Swatch.Slab || k === Swatch.Lawn) {
    for (let i = 2; i < 56; i += 13) {
      rect('#797e8426', i, 0, 1, 56)
      rect('#797e8426', 0, i, 56, 1)
    }
    if (k === Swatch.Lawn) {
      rect('#468155', 3, 3, 50, 50)
      rect('#89ba51', 6, 6, 44, 44)
      rect('#c5d76f', 9, 13, 15, 19)
      rect('#689b3d', 27, 25, 21, 20)
      rect('#f3deb4', 13, 37, 20, 3)
      rect('#f3deb4', 31, 13, 3, 27)
      rect('#b0cf57', 37, 8, 10, 10)
    }
  } else if (k === Swatch.Clay || k === Swatch.Steel || k === Swatch.Tile) {
    for (let i = 0; i < 56; i += 5) rect(k === Swatch.Steel ? '#43546e55' : '#49242436', i, 0, 1.5, 56)
    if (k !== Swatch.Steel) for (let i = 1; i < 56; i += 8) rect('#502a3145', 0, i, 56, 1.5)
    if (k === Swatch.Tile) {
      rect('#45162652', 0, 3, 56, 24)
      rect('#fff1cc9c', 0, 26, 56, 3)
      rect('#60202473', 0, 48, 56, 4)
    }
  } else if (k === Swatch.Solar) {
    rect('#c4d2d0', 0, 0, 56, 56)
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 5; i++) {
        const x = 4 + i * 9.7,
          y = 4 + j * 16
        rect((i + j) % 4 ? '#31567d' : '#3d7290', x, y, 8.6, 14.7)
        rect('#6697af', x + 3.9, y, 0.9, 14.7)
        rect('#87adb7', x, y + 6.9, 8.6, 0.9)
      }
  } else if (k === Swatch.Fan) {
    rect('#dde0d4', 0, 0, 56, 56)
    for (let i = 0; i < 10; i++) rect('#8e9b9a', 4, 4 + i * 5, 48, 2)
    for (const [r, paint] of [
      [22, '#f9f4e4'],
      [19, dark],
      [14, '#56727d'],
      [10, dark],
      [5, edge],
    ] as const) {
      p.beginPath()
      p.arc(28, 28, r, 0, 2 * Math.PI)
      p.fillStyle = paint
      p.fill()
    }
  } else if (k === Swatch.Louvres || k === Swatch.Tank) {
    const tank = k === Swatch.Tank
    rect('#d9e3df', 0, 0, 56, 56)
    for (let i = 2; i < 56; i += tank ? 10 : 6) {
      rect(tank ? '#76929b' : '#4f6d79', 0, i, 56, tank ? 2 : 4)
      if (tank) rect('#a4b5b6', i, 0, 1.8, 56)
    }
    if (!tank) for (let i = 4; i < 56; i += 22) rect(edge, i, 0, 2.3, 56)
  } else if (k === Swatch.Pool) {
    rect('#f6efdc', 0, 0, 56, 56)
    rect('#33959f', 6, 6, 44, 44)
    rect('#46ced0', 8, 9, 42, 41)
    for (let i = 0; i < 5; i++) rect('#8eeeeb', 10, 11 + i * 8, 38, 2)
  } else if (k === Swatch.Pitch) {
    rect('#5daa6c', 0, 0, 56, 56)
    p.lineWidth = 1.7
    p.strokeStyle = edge
    p.strokeRect(6, 6, 44, 44)
    p.beginPath()
    p.arc(28, 28, 9, 0, Math.PI * 2)
    p.stroke()
    rect(edge, 27, 6, 2, 44)
    rect(edge, 6, 21, 6, 14)
    rect(edge, 44, 21, 6, 14)
  } else if (k === Swatch.Parking) {
    rect('#8d9999', 0, 0, 56, 56)
    for (let i = 4; i < 51; i += 5) for (const y of [5, 40]) rect(edge, i, y, 1, 11)
    rect('#f8f1d4', 4, 27, 48, 1)
    for (let i = 0; i < 6; i++)
      rect([edge, '#434952', '#759aba'][i % 3], 5 + ((i * 3) % 10) * 5, i % 2 ? 6 : 41, 3.3, 9)
  } else if (k === Swatch.Skylight) {
    rect('#465d68', 0, 0, 56, 56)
    for (let i = 3; i < 53; i += 10) {
      rect('#83b6bf', i, 4, 8, 48)
      rect('#c4dfdb', i, 4, 2, 48)
    }
  } else if (k === Swatch.Balcony || k === Swatch.Glass) {
    rect('#20394e', 0, 0, 56, 56)
    for (let i = 3; i < 53; i += 10) {
      rect('#6792a8', i, 7, 9, 43)
      rect('#86c5ce', i, 28, 9, 20)
      rect('#d0e6e6', i, 30, 9, 3)
      rect(edge, i, 7, 1, 43)
    }
    rect(k === Swatch.Balcony ? edge : '#3d5c75', 0, 47, 56, 6)
  }
  // Split the HDB block alphabet across three plates.
  if (k < 3) {
    rect('#fff8e5', 0, 62, 56, 288)
    p.font = '900 32px sans-serif'
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    p.fillStyle = '#163e55'
    for (let i = 0; i < 12; i++)
      p.fillText(letters[k * 12 + i], 14 + (i % 2) * 28, 86 + Math.floor(i / 2) * 48, 24)
  }
  p.restore()
}
