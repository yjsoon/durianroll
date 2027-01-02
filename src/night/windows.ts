import * as T from 'three'
import { facadeAtlas } from '../skyline'
import { mulberry } from '../geo'

// Shares the 4x4 layout and UVs of the daylight skyline. A smaller sheet
// suffices here: its job is to light groups of rooms on each floor.
let sheet: T.CanvasTexture | undefined
export function nightAtlas() {
  if (sheet) return sheet
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const p = canvas.getContext('2d', { willReadFrequently: true })!
  const rand = mulberry(2130)
  const warm = ['#ffdf96', '#ffa76e', '#fff4c5', '#f9ba78', '#e5865a']
  const cool = ['#b8f1ff', '#78c4ff', '#ffa98a', '#9ed8f4', '#fcf1ba']
  const paint = (x: number, y: number, w: number, h: number, c: string) => {
    p.fillStyle = c
    p.fillRect(x, y, w, h)
  }
  for (let k = 0; k < 16; k++) {
    p.save()
    p.translate((k % 4) * 256, Math.floor(k / 4) * 256)
    const glass = k >= 8 && k <= 10,
      hdb = k >= 4 && k <= 6
    const colours = glass ? cool : warm
    paint(0, 0, 256, 256, glass ? '#122645' : hdb ? '#454b72' : '#364367')
    paint(0, 0, 256, 43, k === 14 || k === 15 ? '#783e4e' : '#394471')
    paint(6, 6, 115, 28, '#262e51')
    for (let j = 0; j < 21; j++) {
      const y = 255 - 10 * (j + 1)
      const on = glass && j % 7 === 4
      paint(0, y, 256, 1, glass ? '#506085' : '#526489')
      for (let i = 0; i < 16; i++) {
        const x = 2 + 14 * i
        const lit = on || rand() < (glass ? 0.275 : hdb ? 0.47 : 0.4)
        paint(x + 1, y + 1, 12, 7, '#111e3d')
        if (hdb && i % 6 === 4) {
          paint(x + 2, y, 3, 10, '#6e6491')
          paint(x + 7, y + 2, 4, 2, j % 2 === 0 ? '#85bbe9' : '#24355f')
        } else if (lit) {
          const c = colours[Math.floor(rand() * colours.length)]
          paint(x + 1, y + 2, glass ? 11 : 10, glass ? 4 : 5, c)
          paint(x + 2, y + 2, glass ? 9 : 4, 1, '#fff7de')
          paint(x + 6, y + 2, 1, 5, '#465073')
        } else if (rand() < 0.42) paint(x + 1, y + 3, 11, 2, '#28436b')
      }
    }
    p.restore()
  }
  sheet = new T.CanvasTexture(canvas)
  sheet.colorSpace = T.SRGBColorSpace
  sheet.anisotropy = 2
  return sheet
}

// A Lambert material is shared by every horizon block. Swapping only
// this view's texture keeps the collectible models on their normal sheet.
export function setSkylineLighting(material: T.MeshLambertMaterial, night: boolean) {
  if (!!material.userData.afterDark === night) return
  material.userData.afterDark = night
  material.map = night ? nightAtlas() : facadeAtlas()
  material.userData.windowLights.value = +night
}
