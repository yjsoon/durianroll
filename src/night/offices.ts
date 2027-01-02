import * as T from 'three'
import { cbdMaterial, officePanels } from '../cbd-atlas'
import { mulberry } from '../geo'

let map: T.CanvasTexture | undefined
/** Keep the signs, crowns and mullions from the daylight sheet. Clusters
 * share a colour and floor, so a row reads as one occupied office. */
export function officeAtlas() {
  if (map) return map
  const src = cbdMaterial().map!.image as HTMLCanvasElement
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const p = canvas.getContext('2d', { willReadFrequently: true })!
  p.scale(0.5, 0.5)
  p.drawImage(src, 0, 0)
  const rand = mulberry(61038)
  const light = ['#99d6ff', '#faf0be', '#ffbc74', '#ffdb93', '#b7e7fa', '#ffd999', '#fcad75']
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    p.fillStyle = c
    p.fillRect(x, y, w, h)
  }
  rect(0, 0, 2048, 1536, '#071637bd')
  rect(0, 1920, 512, 128, '#10194199')
  rect(1792, 1920, 256, 128, '#1d2c58a4')
  officePanels((x, y, type, cols, levels, k) => {
    const w = 248 / cols,
      h = 504 / levels
    if (type === 'mesh') {
      rect(x, y, 256, 512, k === 13 ? '#c9343955' : '#2fa79122')
      return
    }
    const lobby = type === 'lobby',
      masonry = type === 'square'
    for (let j = 0; j < levels; j++) {
      const strong = rand() < 0.12 || j === levels - 1
      const colour = light[(k + j * 2) % light.length]
      let lease = 0
      let lamp = colour
      for (let i = 0; i < cols; i++) {
        if (lease < 1 && (strong || rand() < (lobby ? 0.7 : k % 4 === 2 ? 0.21 : 0.14))) {
          lease = 1 + Math.floor(rand() * 4)
          lamp = strong || rand() < 0.55 ? colour : light[Math.floor(rand() * light.length)]
        }
        if (--lease < 0 || (type === 'terrace' && i % 5 === 0)) continue
        const u = x + 4 + i * w,
          v = y + 4 + j * h
        const side = masonry ? 3.5 : lobby ? 2.3 : 1.2
        const hh = h * (lobby ? 0.45 : masonry ? 0.58 : 0.68)
        rect(u + side, v + h * 0.2, w - side * 1.85, hh, lamp)
        if (strong || rand() > 0.58) rect(u + side, v + h * 0.15, w - side * 1.85, 1.58, '#fffef2')
        if (lobby) rect(u + side, v + h * 0.74, w - side * 1.85, 4, colour)
      }
    }
  })
  map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 3
  return map
}
export function nightOffices(enabled: boolean) {
  const out = cbdMaterial().clone()
  if (enabled) out.map = officeAtlas()
  out.userData.afterDark = enabled
  out.userData.windowLights = { value: +enabled }
  out.onBeforeCompile = (shader) => {
    shader.uniforms.windowLights = out.userData.windowLights
    shader.fragmentShader =
      'uniform float windowLights;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight=mix(outgoingLight, diffuseColor.rgb, windowLights);\n#include <opaque_fragment>',
      )
  }
  return out
}
