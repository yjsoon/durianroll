import type { Lettering } from '../../cbd-atlas'

// Pen paths on a 4 × 6 drafting grid. Each pair is x,y; spaces lift the pen.
const strokes: Record<string, string> = {
  A: '060210304246 0343', B: '00063645443303 033342413000', C: '4130100105163645',
  D: '06003041453606', E: '40000646 0333', F: '400006 0333', G: '41301001051636454323',
  H: '0006 4046 0343', I: '0040 2026 0646', L: '000646', M: '0600234046', N: '06004640',
  O: '103041453616050110', P: '06003041423303', R: '06003041423303 2346',
  S: '413010010213334445361605', T: '0040 2026', U: '000516364540', V: '0004264440',
  W: '00051623364540', X: '0046 4006', Y: '002340 2326',
}

export function towerLetters(p: CanvasRenderingContext2D, key: Lettering, title: string, x: number, y: number) {
  if (!['six', 'land', 'fraser', 'vfive', 'uic', 'beds', 'suites'].includes(key)) return false
  const text = title.toUpperCase().replace('  ', ' ')
  const step = 224 / (text.length - 0.35)
  p.save()
  p.strokeStyle = p.fillStyle
  p.lineWidth = Math.min(4.8, step * 0.24)
  p.lineJoin = 'round'
  p.lineCap = 'square'
  p.beginPath()
  for (let i = 0; i < text.length; i++) {
    if (text[i] === ' ') continue
    for (const path of strokes[text[i]].split(' ')) {
      for (let j = 0; j < path.length; j += 2) {
        const u = x + 16 + step * (i + Number(path[j]) * 0.1625)
        const v = y + 14 + Number(path[j + 1]) * 6
        if (j) p.lineTo(u, v)
        else p.moveTo(u, v)
      }
    }
  }
  p.stroke()
  p.restore()
  return true
}
