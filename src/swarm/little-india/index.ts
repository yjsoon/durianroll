import * as T from 'three'
import { Art, cream, gem, gold, label } from '../../art'
import type { Hud } from '../../hud'
import type { View } from '../../view'
import { LiteRenderer } from '../../lite'
import { model } from '../../props'
import { bell, distance, Market, start, yaw } from './market'
export { Market, start }
export const intro = 'Roll through the flowers, then serve the matching tables.'

const glow = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
const plum = 0x451b49
const light = 0xffef8e
function petals(color: number) {
  const a = new Art()
  for (let i = 0; i < 16; i++) {
    const t = (i * Math.PI) / 8,
      x = Math.sin(t),
      z = Math.cos(t)
    a.ground(plum, x * 0.59, 0.034, z * 0.59, 0.234, 0.32, t + Math.PI / 4)
    a.ground(i % 2 ? color : light, x * 0.59, 0.037, z * 0.59, 0.19, 0.27, t + Math.PI / 4)
    a.ground(cream, x * 0.405, 0.04, z * 0.405, 0.146, 0.048, t)
    if (!(i % 2)) a.ground(color, x * 0.83, 0.035, z * 0.83, 0.09, 0.09, t + Math.PI / 4)
  }
  return new T.Mesh(a.geo(), glow)
}

// All details belong to a physical prop or to a ground marking. The normal
// stall handles the counter, projecting canopy, camera and 13 m pickup.
function decorate(root: T.Group, order: Market['orders'][number], index: number) {
  const { stall, food, table, drop, name, color } = order
  const paint = '#' + color.toString(16).padStart(6, '0')
  const front = new T.Group(),
    seat = new T.Group()
  front.position.set(stall.x, 0, stall.z)
  front.rotation.y = stall.yaw
  seat.position.set(table.x, 0, table.z)
  seat.rotation.y = -yaw
  const awning = new Art()
  awning.box(plum, 0, 2.105, 1.087, 3.07, 0.52, 0.08)
  awning.box(color, 0, 0.49, 0.698, 2.68, 0.76, 0.06)
  awning.box(plum, 0, 0.47, 0.734, 2.46, 0.57, 0.03)
  // Strings of marigolds and little oil lamps on a scalloped valance.
  for (let j = -10; j <= 10; j++) {
    const x = j * 0.139,
      y = 1.82 - 0.16 * Math.abs(Math.sin((j * Math.PI) / 10))
    awning.add(gem, j % 3 ? gold : color, x, y, 1.089, 0.16, 0.16, 0.136)
    awning.add(gem, j % 2 ? color : light, x, 2.39, 1.09, 0.12)
    if (!(j % 5)) {
      awning.box(plum, x, y - 0.12, 1.09, 0.022, 0.2, 0.022)
      awning.add(gem, light, x, y - 0.255, 1.09, 0.12, 0.24, 0.13)
      awning.add(gem, 0xef6241, x, y - 0.36, 1.09, 0.26, 0.118, 0.21)
    }
    awning.box(j % 2 ? gold : color, x * 0.82, 0.47, 0.77, 0.105, 0.105, 0.04, 0, Math.PI / 4)
  }
  front.add(new T.Mesh(awning.geo(), glow))
  label(front, `${index + 1}   ${name.toUpperCase()}`, 0, 2.11, 1.133, 2.92, 0.42, paint, '#361932')
  const blind = new Art()
  for (let j = 0; j < 10; j++)
    blind.box(j === 9 ? gold : j % 2 ? 0x83405c : 0x9c5266, 0, -0.081 * j, 0, 2.56, 0.082, 0.042)
  const shutter = blind.mesh(false)
  shutter.position.set(0, 1.858, 0.687)
  front.add(shutter)

  const sign = new Art()
  sign.cyl(plum, 0, 1.135, 0, 0.036, 0.73)
  sign.box(plum, 0, 1.48, 0, 0.95, 0.43, 0.045)
  sign.cyl(color, 0, 0.81, 0, 1.05, 0.035)
  seat.add(sign.mesh(false))
  label(seat, `Table ${index + 1}`, 0, 1.48, 0.029, 0.9, 0.34, paint, '#361932')
  const reverse = seat.children[1].clone()
  reverse.position.z = -0.029
  reverse.rotation.y = Math.PI
  seat.add(reverse)
  const meal = new Art().add(model(food.k), 0xffffff, 0, 0.83, 0.28, food.s).mesh(false)
  seat.add(meal)
  const pickup = petals(color),
    delivery = pickup.clone()
  pickup.position.set(food.x, 0, food.z)
  delivery.position.set(drop.x, 0, drop.z)
  root.add(pickup, delivery, seat, front)
  return { front, seat, meal, pickup, delivery, shutter }
}

export function mount(view: View, market: Market, hud?: Hud) {
  const g = view.game
  const root = new T.Group()
  root.name = 'Tekka evening market'
  const shops = market.orders.map((o, i) => decorate(root, o, i))
  const mat = new Art()
  mat.ground(0x196562, 0, 0.018, -9.75, 2.64, 22.5)
  for (const side of [-1, 1]) {
    mat.ground(0x431841, side * 1.19, 0.021, -9.75, 0.26, 22.5)
    mat.ground(gold, side * 1.03, 0.022, -9.75, 0.033, 22.5)
    for (let j = 0; j < 75; j++) {
      mat.ground(j % 2 ? 0xff607a : gold, side * 1.19, 0.024, 1.35 - j * 0.3, 0.133, 0.133, Math.PI / 4)
      mat.ground(cream, side * 0.94, 0.025, 1.35 - j * 0.3, 0.045, 0.045, Math.PI / 4)
    }
  }
  const runner = new T.Mesh(mat.geo(), glow)
  runner.position.set(start.x, 0, start.z)
  runner.rotation.y = -yaw
  root.add(runner)
  const arch = new Art()
  // Blade signs read along the pavement rather than across the road.
  for (let j = 0; j < 2; j++) {
    const shop = shops[j ? 2 : 0].front
    label(shop, j ? 'SERANGOON RD' : 'TEKKA', -1.51, 1.91, 0, 2.08, 0.47, '#472449', '#ffdf78', -Math.PI / 2)
    const back = shop.children.at(-1)!.clone()
    back.position.x = 1.51
    back.rotation.y = Math.PI / 2
    shop.add(back)
  }
  arch.cyl(gold, 0, 0.68, 0, 0.48, 0.44)
  arch.cyl(light, 0, 0.45, 0, 0.62, 0.09)
  arch.add(gem, plum, 0, 0.37, 0, 0.15)
  arch.add(gem, gold, 0, 0.93, 0, 0.23)
  const gong = new T.Mesh(arch.geo(), glow),
    marker = petals(gold)
  marker.add(gong)
  marker.position.set(bell.x, 0, bell.z)
  root.add(marker)
  const cue = new Art()
  for (const sign of [-1, 1]) cue.box(light, sign * 0.13, 0, 0, 0.39, 0.105, 0.115, 0, sign * 0.69)
  const arrow = new T.Mesh(cue.geo(), glow)
  root.add(arrow)
  view.scene.add(root)
  // Use the sky's existing sphere so the Lite fallback and WebGL both
  // keep the same far plane and rotating banks of clouds.
  const dome = view.sky.children[0] as T.Mesh
  const sky = dome.material,
    sun = view.sunlight.color.clone(),
    fog = view.fog.color.clone()
  const sunset = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 ray; void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 ray; void main(){float y=normalize(ray).y;
      vec3 c=mix(vec3(1.,.64,.42),vec3(.56,.32,.57),smoothstep(0.,.25,y));
      gl_FragColor=vec4(mix(c,vec3(.13,.1,.34),smoothstep(.18,.67,y)),1.);}`,
  })
  let evening = false
  const panel = hud && document.createElement('div')
  if (panel && hud) {
    market.sound = (hz) => hud.beep(hz)
    panel.id = 'tekka'
    panel.innerHTML = `<style>
      #hud:has(#tekka) :is(#center,#pace,#radar,#challenge,#service,#finds,#tips){display:none}
      #tekka{position:absolute;top:var(--gap);left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:9px;background:#3a1b42;color:#fff5da;border:2px solid #ffcb62;border-radius:20px;padding:6px 15px 6px 9px;box-shadow:0 3px #33153380;white-space:nowrap;font:600 18px/1.17 Fredoka,sans-serif}
      #tekka i{display:grid;place-items:center;background:#ffcf65;color:#421e3c;width:33px;height:33px;border-radius:50%;font:bold 25px/1 sans-serif}
      #tekka small{display:block;color:#ffcf65;font:800 13px/1.4 Nunito,sans-serif}
      #hud:has(#tekka) #toasts{top:auto;bottom:34px;max-width:84vw}
      #hud:has(#tekka):has(#pickup:not([hidden])) #toasts{display:none}
      @media(max-width:760px){#tekka{top:auto;bottom:calc(26px + env(safe-area-inset-bottom));width:max-content;max-width:94%;white-space:normal;font-size:clamp(14px,4.2vw,16px)}#tekka i{flex-shrink:0}#hud:has(#tekka) :is(#toasts,#pickup){display:none}}
    </style><i>↑</i><div><b></b><small></small></div>`
    document.getElementById('hud')!.append(panel)
  }
  const pointer = panel?.querySelector('i'),
    title = panel?.querySelector('b'),
    sub = panel?.querySelector('small')
  const touch = panel && matchMedia('(pointer:coarse)').matches
  return () => {
    const nearby = distance(g, start) < 130
    root.visible = nearby && g.d < 28
    if (nearby !== evening) {
      evening = nearby
      dome.material = evening ? sunset : sky
      if (view.renderer instanceof LiteRenderer) view.renderer.backdrop = evening ? 0xff995f95 : undefined
      if (evening) {
        view.sunlight.color.set(0xff9d59)
        view.fog.color.set(0xf9a18d)
      } else {
        view.sunlight.color.copy(sun)
        view.fog.color.copy(fog)
      }
      for (const cloud of view.sky.children.slice(1)) cloud.visible = !evening
    }
    const { text, detail, target } = market.guide(g)
    if (pointer && title && sub) {
      const hint = touch && !g.elapsed ? 'Tekka · Drag left side to roll' : detail
      const caption = text + (target ? ` · ${Math.ceil(distance(target, g))}m` : '')
      if (caption !== title.textContent) title.textContent = caption
      if (sub.textContent !== hint) sub.textContent = hint
      pointer.textContent = target ? '↑' : '✓'
      pointer.style.transform = target
        ? `rotate(${Math.atan2(target.x - g.x, g.z - target.z) - g.yaw}rad)`
        : ''
    }
    if (!root.visible) return
    runner.visible = market.orders.some((o) => !g.taken.has(o.stall.id))
    const bob = g.steady ? 0 : 0.085 * Math.sin(g.streetTime * 4)
    marker.visible = market.served === 3 && !market.deadline && !market.finish
    gong.position.y = bob
    arrow.visible = !!target
    if (target) {
      arrow.position.set(target.x, (target === bell ? 1.42 : 1.05) + bob, target.z)
      arrow.rotation.y = -g.yaw
    }
    for (const [i, o] of market.orders.entries()) {
      const m = shops[i]
      m.front.visible = !g.taken.has(o.stall.id)
      m.seat.visible = !g.taken.has(o.table.id)
      m.meal.visible = o.served
      if (o.served) {
        const flight = g.steady ? 1 : Math.min(1, (g.elapsed - o.servedAt) * 2)
        m.meal.position.set((i === 1 ? 1 : -1) * 1.65 * (1 - flight), 0.7 * Math.sin(flight * Math.PI), 0)
      }
      m.pickup.visible = market.deadline ? !o.closed : !o.loaded
      m.delivery.visible = o.loaded && !o.served
      const t = g.steady ? 1 : Math.min(1, (g.elapsed - o.changed) * 2.4)
      const shut = market.deadline ? o.closed : o.loaded
      m.shutter.scale.y = 0.04 + 0.96 * (shut ? t : 1 - t)
    }
  }
}
