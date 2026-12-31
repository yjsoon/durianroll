import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from 'three'

export const atlasSize = [512, 256] as const
export const panels = {
  notices: [6, 6, 292, 198],
  indicator: [308, 6, 190, 78],
  call: [308, 96, 46, 132],
  access: [368, 96, 128, 54],
} as const

let material: MeshBasicMaterial | undefined

// All decks share this opaque, procedural atlas. It is painted once on the
// first approach, with no webfont, fetch, animation or texture uploads per deck.
export function lobbyMaterial() {
  if (material) return material
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = atlasSize
  const p = canvas.getContext('2d')!
  const ink = '#173641', paper = '#fff4d7', mint = '#b4d8c2', amber = '#ffc054'
  function rect(c: string, x: number, y: number, w: number, h: number) {
    p.fillStyle = c
    p.fillRect(x, y, w, h)
  }
  function text(c: string, value: string, x: number, y: number, size: number, width: number) {
    p.fillStyle = c
    p.font = `bold ${size}px sans-serif`
    p.textBaseline = 'middle'
    p.fillText(value, x, y, width)
  }
  function arrow(x: number, y: number, w: number) {
    p.beginPath()
    p.moveTo(x, y)
    p.lineTo(x - w / 2, y + w / 2)
    p.lineTo(x + w / 2, y + w / 2)
    p.fillStyle = amber
    p.fill()
    rect(amber, x - w * 0.13, y + w * 0.4, w * 0.26, w * 0.33)
  }
  function rivet(x: number, y: number) {
    p.beginPath()
    p.arc(x, y, 2.3, 0, Math.PI * 2)
    p.fillStyle = '#7f9c99'
    p.fill()
    rect(ink, x - 1.5, y, 3, 1)
  }
  rect(ink, 0, 0, ...atlasSize)
  function panel(key: keyof typeof panels, paint: (w: number, h: number) => void) {
    const [x, y, w, h] = panels[key]
    p.save()
    p.translate(x, y)
    paint(w, h)
    p.restore()
  }
  panel('notices', (w, h) => {
    rect('#31716d', 4, 4, w - 8, h - 8)
    rect('#4b9388', 8, 8, w - 16, h - 16)
    rect(ink, 14, 12, w - 28, 51)
    rect(amber, 14, 12, 5, 51)
    text(paper, 'RESIDENTS’ NOTICES', 28, 30, 22, 236)
    text(mint, 'NOTIS PENDUDUK', 29, 51, 14, 231)
    for (const [x, color, title, sub, kind] of [
      [15, '#f9dfa3', 'BULKY ITEMS', 'BARANG PUKAL', 0],
      [151, '#d7eddd', 'CLEANING', 'PEMBERSIHAN', 1],
    ] as const) {
      rect('#28645c', x + 3, 79, 123, 88)
      rect(color, x, 75, 123, 88)
      rect(paper, x + 48, 71, 26, 9)
      text(ink, title, x + 8, 95, 17, 109)
      text(ink, sub, x + 8, 114, 12, 109)
      rect(ink, x + 9, 127, 54, 2)
      rect('#547178', x + 9, 135, 46, 2)
      rect('#547178', x + 9, 143, 32, 2)
      if (kind === 0) {
        rect('#b76835', x + 78, 124, 31, 26)
        rect('#df9c52', x + 78, 121, 31, 7)
        rect(paper, x + 90, 121, 6, 13)
      } else {
        p.save()
        p.translate(x + 94, 135)
        p.rotate(0.43)
        rect('#226c69', -2, -14, 4, 20)
        rect('#226c69', -10, 4, 20, 5)
        rect('#c28b42', -10, 9, 20, 8)
        p.restore()
      }
    }
    rect(ink, 14, 171, w - 28, 17)
    text(paper, 'KEEP CLEAR  /  PASTIKAN LALUAN LAPANG', 24, 180, 11, 244)
    for (const x of [6, w - 6]) for (const y of [6, h - 6]) rivet(x, y)
  })
  panel('indicator', (w, h) => {
    rect('#637b81', 4, 4, w - 8, h - 8)
    rect('#172727', 9, 9, 81, 60)
    rect('#5b4730', 18, 19, 23, 5)
    rect('#5b4730', 18, 57, 23, 5)
    rect(amber, 39, 22, 6, 17)
    rect(amber, 39, 42, 6, 17)
    arrow(65, 32, 25)
    rect(ink, 95, 9, 86, 60)
    text(paper, 'LIFT A', 105, 31, 23, 66)
    text(mint, 'LIF A', 106, 54, 17, 65)
  })
  panel('call', (w, h) => {
    rect('#779097', 3, 3, w - 6, h - 6)
    rect('#bfd0cb', 6, 5, w - 12, h - 10)
    rivet(23, 11)
    rivet(23, 121)
    rect(ink, 9, 25, 28, 49)
    rect('#395855', 12, 29, 22, 41)
    arrow(23, 41, 19)
    for (let y = 86; y < 103; y += 5) rect('#526f74', 15, y, 16, 2)
  })
  panel('access', (w, h) => {
    rect('#246761', 2, 2, w - 4, h - 4)
    rect(mint, 5, 5, 35, h - 10)
    text(ink, '1', 14, 27, 32, 24)
    text(paper, 'LEVEL', 48, 18, 17, 69)
    text(mint, 'ARAS', 48, 37, 14, 69)
  })
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return (material = new MeshBasicMaterial({ map }))
}
