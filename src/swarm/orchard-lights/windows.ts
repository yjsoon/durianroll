import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from 'three'

// Two cuts of each original shop-window vignette fit in six rows. Leave
// the bottom two rows white so the same texture can shade the canopy trim.
export const atlasSize = 512
export const tileWidth = 128, tileHeight = 64
export const schemes = [
  ['#233249', '#44647b', '#f7ca96', '#ffefcc'], // ION: sculpture
  ['#42252f', '#92494c', '#f9af67', '#ffe0ac'], // Shaw: cinema
  ['#48372f', '#a15845', '#f5aa67', '#ffe1ab'], // Tangs: ceramics
  ['#48402b', '#ac7842', '#ffbc62', '#fff0ba'], // Lucky: sundries
  ['#203952', '#307285', '#85d9d8', '#e3ffff'], // Wisma: accessories
  ['#502f34', '#97534a', '#f0ad77', '#ffe8b9'], // Ngee Ann: patisserie
  ['#38364b', '#685d76', '#dca6b1', '#ffe4cf'], // Paragon: atelier
  ['#3d2f49', '#784766', '#f78372', '#ffe8b8'], // 313: sneakers
  ['#253e55', '#496e91', '#9cdce6', '#ecfaff'], // Gateway: audio
  ['#2d4545', '#547a69', '#b8d590', '#eff4c2'], // Emerald: florist
  ['#344737', '#657c58', '#d5d88e', '#fff8d5'], // Central: homewares
  ['#38364d', '#69688a', '#d2b4d5', '#fff0cf'], // Plaza: stationery
] as const

let shared: MeshBasicMaterial | undefined
export function windowMaterial() {
  if (shared) return shared
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = atlasSize
  // Paint on the CPU. On a cold start the GPU canvas compiled shaders for
  // this artwork and held up a frame inside the market by about 130 ms.
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  const box = (c: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = c
    g.fillRect(x, y, w, h)
  }
  const path = (c: string, d: string) => {
    g.fillStyle = c
    g.beginPath()
    // Use the same canvas path operations in the browser and the Lite
    // route recorder, whose Node canvas does not install DOM globals.
    let x = 0, y = 0
    for (const [_, cmd, rest] of d.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
      const p = rest.trim().split(/\s+/).map(Number)
      switch (cmd) {
        case 'M': g.moveTo(x = p[0], y = p[1]); break
        case 'L': g.lineTo(x = p[0], y = p[1]); break
        case 'H': g.lineTo(x = p[0], y); break
        case 'V': g.lineTo(x, y = p[0]); break
        case 'Q': g.quadraticCurveTo(p[0], p[1], x = p[2], y = p[3]); break
        case 'C': g.bezierCurveTo(p[0], p[1], p[2], p[3], x = p[4], y = p[5]); break
        case 'Z': g.closePath(); break
      }
    }
    g.fill()
  }
  const oval = (c: string, x: number, y: number, rx: number, ry = rx) => {
    g.beginPath()
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    g.fillStyle = c
    g.fill()
  }
  box('#ffffff', 0, 384, atlasSize, 128)
  for (let slot = 0; slot < schemes.length * 2; slot++) {
    const i = slot % schemes.length, alternate = slot >= schemes.length
    const [shadow, wall, accent, warm] = schemes[i]
    g.save()
    g.translate((slot % 4) * tileWidth, Math.floor(slot / 4) * tileHeight)
    g.scale(1, .5)
    box(shadow, 0, 0, 128, 128)
    box(wall, 11, 14, 106, 91)
    g.save()
    g.beginPath()
    g.rect(11, 14, 106, 91)
    g.clip()
    const glow = g.createRadialGradient(65, 40, 8, 65, 40, 80)
    glow.addColorStop(0, warm + 'bf')
    glow.addColorStop(1, accent + '00')
    g.fillStyle = glow
    g.fillRect(11, 14, 106, 91)
    path(wall, 'M11 87H117V107H11Z')
    oval('#1c1e2c55', 64, 93, 47, 8)
    const plinth = (x: number, y: number, w: number) => {
      box(shadow, x, y, w, 106 - y)
      box(accent, x, y, w, 3)
    }
    const vase = (x: number, y: number, c: string, scale: number) => {
      g.save(); g.translate(x, y); g.scale(scale, scale)
      path(c, 'M-7 -29H7L6 -21Q24 -18 15 -5Q12 0 0 0Q-12 0 -15 -5Q-24 -18 -6 -21Z')
      path(warm, 'M-5 -27H5V-25H-5ZM-13 -13Q-6 -7 13 -11L12 -9Q-4 -4 -13 -10Z')
      g.restore()
    }
    g.save()
    if (alternate) {
      // A side display has a smaller hero object and a framed swatch from
      // the same collection, with the glass reflections held in place.
      box(shadow, 82, 31, 25, 31)
      box(accent, 85, 34, 19, 25)
      path(warm, 'M87 52L96 38L102 46L93 56Z')
      g.translate(-2, 23)
      g.scale(.76, .77)
    }
    switch (i) {
      case 0:
        plinth(24, 88, 80)
        path(accent, 'M33 82L52 37L70 25L61 53L83 82Z')
        path(warm, 'M54 36L70 25L89 54L75 70L61 53Z')
        path('#92c8d7', 'M61 53L75 70L83 82H50Z')
        path(shadow, 'M62 44L69 42L78 55L72 61Z')
        break
      case 1:
        box(shadow, 26, 25, 76, 67)
        box(accent, 31, 30, 66, 56)
        oval(warm, 75, 48, 10)
        path(wall, 'M31 80L59 49L78 70L89 61L97 71V86H31Z')
        path(shadow, 'M33 78L50 65L66 76L85 68L97 79V86H31Z')
        for (let y = 30; y < 89; y += 9) for (const x of [22, 102]) box(warm, x, y, 4, 3)
        break
      case 2:
        plinth(23, 88, 81)
        vase(51, 88, shadow, 1.65)
        vase(86, 87, '#6b846d', 1.05)
        oval(warm, 83, 53, 9, 3)
        break
      case 3:
        for (const y of [61, 94]) {
          for (let j = 0; j < 5; j++) {
            const x = 23 + 17 * j, h = 12 + (j * 7 + y) % 16
            box([accent, '#b35343', '#697e63', warm][(j + y) % 4], x, y - h, 13, h)
            box(shadow, x + 2, y - h + 5, 9, 3)
          }
          box(shadow, 18, y, 93, 5); box(warm, 18, y, 93, 1)
        }
        break
      case 4:
        plinth(22, 88, 84)
        path(shadow, 'M39 50H77L83 87H32Z')
        path(warm, 'M47 53V43Q47 30 58 30Q70 30 70 43V53H66V43Q66 34 58 34Q51 34 51 43V53Z')
        path(accent, 'M52 62H63L68 72L57 79L47 71Z')
        path('#4ba0af', 'M80 63H99L103 86H76Z')
        break
      case 5:
        plinth(20, 88, 88)
        path(shadow, 'M34 82H94V86H66V88H62V86H34Z')
        path(warm, 'M40 76C40 45 51 40 64 40C77 40 88 45 88 76Z')
        oval(accent, 64, 40, 4, 5)
        for (const x of [52, 64, 76]) {
          box('#a45247', x - 4, 65, 8, 11); box(accent, x - 3, 69, 6, 2)
          oval(wall, x, 65, 4, 2)
        }
        path('#ffffff9e', 'M46 65Q49 49 61 46L60 49Q52 53 49 66Z')
        break
      case 6:
        plinth(27, 94, 75)
        path(shadow, 'M61 33H68V42L82 49L74 65L87 92H42L55 65L46 49L61 42Z')
        path(accent, 'M57 45L66 51L73 45L81 50L72 64L85 91H45L57 64L48 50Z')
        path(warm, 'M56 62Q64 66 73 62L74 65Q65 70 55 65ZM62 69H65L60 89H56Z')
        break
      case 7:
        plinth(23, 91, 83)
        path(warm, 'M26 77L36 66L49 45L59 45L66 57L91 67Q104 68 103 81L99 86H28Z')
        path(accent, 'M28 77L42 70L55 59L66 61L84 72L99 72L102 78L76 81L58 76L27 82Z')
        path(shadow, 'M51 55L67 64L64 67L49 58ZM47 62L60 68L57 71L45 65Z')
        break
      case 8:
        plinth(23, 90, 82)
        path(warm, 'M37 68V56C37 19 91 19 91 56V68H85V56C85 27 43 27 43 56V68Z')
        oval(shadow, 42, 69, 10, 16); oval(shadow, 86, 69, 10, 16)
        box(accent, 38, 60, 4, 16); box(accent, 86, 60, 4, 16)
        break
      case 9:
        plinth(32, 92, 65)
        path('#356149', 'M62 77L62 47L52 37L55 34L65 44L78 33L81 38L67 48L68 78Z')
        path('#54764c', 'M64 66Q41 65 42 49Q58 50 64 62Q73 46 89 48Q88 63 64 66Z')
        for (const [x, y] of [[49, 36], [64, 32], [79, 36]]) {
          oval(x === 64 ? warm : '#e6ad9a', x, y, 8, 6); oval('#bc8555', x, y, 3)
        }
        vase(65, 93, shadow, 0.85)
        break
      case 10:
        plinth(22, 94, 85)
        path(shadow, 'M61 58H65V90H78V93H48V90H61Z')
        path(warm, 'M50 35H76L88 63H39Z')
        path(accent, 'M50 35H57L50 63H39ZM68 35H76L88 63H75Z')
        oval(wall, 63, 62, 23, 3)
        break
      case 11:
        plinth(21, 92, 86)
        path(shadow, 'M27 84V45L37 40L68 43V88L35 91Z')
        path(accent, 'M36 46L68 44V88L36 91Z')
        path(warm, 'M41 52L63 51V70L41 72Z')
        path('#71778f', 'M73 48L96 42L101 85L76 90Z')
        path(accent, 'M97 72L99 35L103 30L106 36L102 74Z')
        break
    }
    g.restore()
    // The glass reflects a pale diagonal, rather than reading as a sign.
    path('#e9fcff23', 'M18 103L67 14H77L29 103ZM91 14H96L49 103H44Z')
    g.restore()
    box(accent, 11, 106, 106, 2)
    box('#ffffff5c', 11, 14, 106, 1)
    g.restore()
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  shared = new MeshBasicMaterial({ map, vertexColors: true })
  return shared
}
