import { mulberry } from '../../geo'

export type Subject = 'kopi' | 'kueh' | 'moon'
export const texWidth = 512
export const texHeight = 256

const ink = '#243b46', cream = '#ffe9ae', coral = '#df604d', gold = '#f4ae4e', jade = '#458c78'
const colours = {
  kopi: ['#bce0cd', '#75b4a2', '#367d76'],
  kueh: ['#f4d98d', '#edab61', '#bd654f'],
  moon: ['#b9c8c6', '#7c9ca4', '#4c6c84'],
}

// Original artwork, drawn in wall coordinates once when the building first streams in.
export function paint(c: CanvasRenderingContext2D, subject: Subject) {
  const [base, light, dark] = colours[subject]
  function shape(fill: string, draw: () => void) {
    c.beginPath()
    draw()
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }
  function ellipse(fill: string, x: number, y: number, rx: number, ry: number, turn = 0) {
    shape(fill, () => c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2))
  }
  function line(colour: string, width: number, draw: () => void) {
    c.beginPath()
    draw()
    c.lineCap = c.lineJoin = 'round'
    c.strokeStyle = colour
    c.lineWidth = width
    c.stroke()
  }
  const m = (x: number, y: number) => c.moveTo(x, y)
  const l = (x: number, y: number) => c.lineTo(x, y)
  const q = (x: number, y: number, a: number, b: number) => c.quadraticCurveTo(x, y, a, b)
  const b = (x: number, y: number, a: number, e: number, u: number, v: number) => c.bezierCurveTo(x, y, a, e, u, v)

  c.fillStyle = base
  c.fillRect(0, 0, texWidth, texHeight)
  ellipse(light, 269, 133, 188, 101, -0.08)
  ellipse(cream, 277, 118, 153, 83, -0.08)
  // Taper the brushstroke inside the field so it cannot read as a panel edge.
  shape(dark, () => {
    m(34, 209); b(151, 234, 350, 169, 487, 207); b(354, 188, 158, 259, 34, 209)
  })
  for (let i = 0; i < 9; i++) {
    const x = 68 + i * 43, y = 228 - i * 3 + Math.sin(i * 0.8) * 4
    line(dark, 2, () => { m(x, y + 6); q(x + 8, y - 6, x + 19, y + 1) })
  }
  for (const [x, y, size] of [[69, 99, 10], [115, 53, 5], [399, 61, 8], [441, 117, 12], [427, 158, 5]]) {
    shape(cream, () => {
      m(x, y - size); q(x + 1, y - 2, x + size, y); q(x + 2, y + 1, x, y + size)
      q(x - 2, y + 1, x - size, y); q(x - 1, y - 2, x, y - size)
    })
  }

  if (subject === 'kopi') {
    // A kopi saucer moonlights as a bird bath. The steam doubles as birdsong.
    const bird = (x: number, y: number, scale: number, tint: string) => {
      c.save()
      c.translate(x, y)
      c.scale(scale, Math.abs(scale))
      shape(ink, () => {
        m(-13, 14); l(-42, -16); q(-23, -15, -10, -4); q(5, -18, 15, -32)
        q(27, -44, 36, -28); l(47, -24); l(34, -18); q(38, 9, 11, 18); q(-2, 22, -13, 14)
      })
      ellipse(tint, 13, 3, 18, 11, -0.46)
      shape(cream, () => { m(-19, -5); q(7, -9, 17, -3); q(6, 9, -7, 5) })
      ellipse(cream, 29, -28, 2.9, 2.9)
      line(ink, 2, () => { m(3, 16); l(0, 25); l(6, 25); m(11, 17); l(10, 25); l(16, 25) })
      c.restore()
    }
    bird(115, 157, 1.36, gold)
    bird(382, 126, -1.19, coral)
    ellipse(ink, 254, 195, 104, 22, -0.02)
    ellipse(cream, 254, 189, 99, 18, -0.02)
    line(ink, 17, () => { m(292, 139); b(356, 113, 360, 172, 294, 176) })
    line(jade, 10, () => { m(295, 139); b(353, 118, 352, 169, 299, 173) })
    shape(jade, () => { m(177, 132); l(320, 132); b(313, 179, 290, 196, 246, 195); q(186, 191, 177, 132) })
    ellipse(ink, 248, 132, 72, 15)
    ellipse('#9b5b42', 248, 132, 63, 9)
    line(cream, 4, () => { m(198, 151); q(215, 170, 236, 173); m(182, 130); q(245, 110, 314, 129) })
    line(coral, 6, () => { m(245, 113); b(185, 80, 288, 79, 243, 41); m(267, 99); b(244, 78, 298, 67, 276, 40) })
  } else if (subject === 'kueh') {
    // A little marching band of striped steamed kueh, with pandan pennants.
    line(ink, 3, () => { m(59, 73); q(256, 9, 455, 72) })
    for (let i = 0; i < 8; i++) {
      const x = 81 + i * 49, y = 40 + 0.0007 * (x - 256) ** 2
      shape(i % 2 ? coral : jade, () => { m(x, y); l(x + 26, y + 2); l(x + 13, y + 22) })
    }
    for (const [x, y, turn, tint] of [[144, 136, -0.14, coral], [254, 106, 0.13, jade], [372, 131, -0.16, '#b9778b']] as const) {
      c.save()
      c.translate(x, y)
      c.rotate(turn)
      line(ink, 5, () => {
        m(-32, 38); l(-34, 69); l(-56, 71); m(25, 41); l(37, 61); l(55, 58)
        m(-43, 17); q(-64, 5, -66, -12); m(44, 16); q(63, 9, 69, -4)
      })
      shape(ink, () => { m(-54, 0); l(-16, -19); l(55, -12); l(54, 38); l(19, 55); l(-53, 48) })
      shape(tint, () => { m(-51, 0); l(19, 8); l(19, 51); l(-50, 44) })
      shape(light, () => { m(19, 8); l(52, -10); l(50, 36); l(19, 51) })
      shape(cream, () => { m(-51, 0); l(-16, -16); l(52, -10); l(19, 8) })
      for (const s of [1, 2, 3]) line(cream, 2.3, () => { m(-50, 10 * s); l(19, 10 * s + 8); l(50, 10 * s - 7) })
      ellipse(ink, -31, 19, 3, 5)
      ellipse(ink, -3, 22, 3, 5)
      line(ink, 2.7, () => { m(-22, 26); q(-17, 34, -12, 26) })
      c.restore()
    }
  } else {
    // A round lantern and a sway of red tassels frame a cat on the roof tiles.
    for (const [x, y, rx] of [[137, 87, 33], [355, 72, 39], [420, 101, 26]]) {
      line(ink, 2, () => { m(x, 6); l(x, y + rx + 21) })
      ellipse(ink, x, y, rx + 3, rx * 0.84 + 3)
      ellipse(coral, x, y, rx, rx * 0.84)
      ellipse(gold, x, y, rx * 0.45, rx * 0.84)
      line(cream, 3, () => { m(x - rx / 2, y - 5); q(x, y - 10, x + rx / 2, y - 5) })
      line(ink, 5, () => { m(x - 10, y + rx * 0.84); l(x + 10, y + rx * 0.84) })
      for (const d of [-5, 0, 5]) line(coral, 2.6, () => { m(x + d, y + rx); q(x + d + 2, y + rx + 12, x + d + 5, y + rx + 18) })
    }
    line(ink, 15, () => { m(291, 185); b(369, 203, 348, 144, 314, 160) })
    ellipse(ink, 251, 160, 54, 32)
    shape(ink, () => {
      m(173, 156); q(157, 140, 169, 119); l(164, 93); q(179, 94, 193, 107)
      q(207, 103, 220, 110); l(239, 96); l(238, 124); q(251, 157, 220, 165); q(192, 172, 173, 156)
    })
    ellipse(gold, 262, 151, 29, 18, -0.2)
    line(cream, 3, () => { m(177, 133); q(183, 126, 190, 134); m(210, 132); q(217, 125, 224, 132) })
    ellipse(coral, 201, 140, 4, 2.5)
    line(jade, 4, () => { m(218, 152); q(228, 155, 239, 145) })
    line(coral, 9, () => { m(116, 186); b(167, 207, 341, 203, 403, 170) })
    for (let i = 0; i < 10; i++) ellipse(gold, 155 + i * 24, 196 - ((i - 4) ** 2) * 0.71, 6, 2.3)
  }

  // Sparse limewash flecks across both figures and ground, fixed between loads.
  const rand = mulberry(701)
  for (let i = 0; i < 8300; i++) {
    c.fillStyle = i % 3 === 0 ? '#2b46342c' : '#fff1c733'
    c.fillRect(rand() * texWidth, rand() * texHeight, 0.6 + rand() * 2.4, 0.65 + rand() * 1.45)
  }
}
