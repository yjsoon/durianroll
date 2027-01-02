import type { WebGLRenderer } from 'three'
import type { LiteRenderer } from './lite'
import { detail } from './quality'

// `?perf` shows what this device actually presents, for phones and tablets
// without developer tools. It times the gaps between animation frames on its
// own, so the game loop has no hooks for it and nothing loads without the
// parameter. Tap the panel to copy the readings into a bug report.
const slow = 50
export function perfPanel(renderer: WebGLRenderer | LiteRenderer) {
  const gl = 'info' in renderer ? renderer : undefined
  const names = gl?.getContext().getExtension('WEBGL_debug_renderer_info')
  const gpu = gl
    ? String(names ? gl.getContext().getParameter(names.UNMASKED_RENDERER_WEBGL) : 'WebGL')
    : 'Lite canvas'
  const panel = document.createElement('button')
  panel.id = 'perf'
  panel.style.cssText =
    'position:fixed;z-index:90;left:max(8px,env(safe-area-inset-left));top:38%;margin:0;padding:6px 8px;' +
    'border:0;border-radius:8px;background:#163649e0;color:#fffbea;text-align:left;white-space:pre;' +
    'font:11px/1.4 ui-monospace,Menlo,Consolas,monospace;touch-action:manipulation'
  document.body.append(panel)
  const recent: number[] = []
  const hitches: string[] = []
  let then = 0,
    next = 0,
    summary = '',
    copied = 0,
    away = false
  const draw = () => {
    const sorted = recent.slice().sort((a, b) => a - b)
    const total = recent.reduce((sum, gap) => sum + gap, 0)
    const info = gl?.info
    summary = [
      `${((recent.length * 1000) / total).toFixed(0)} fps · p95 ${sorted[Math.floor(sorted.length * 0.95)].toFixed(0)} ms · worst ${sorted[sorted.length - 1].toFixed(0)} ms`,
      info
        ? `${info.render.calls} draws · ${(info.render.triangles / 1000).toFixed(0)}k triangles · ${info.programs?.length ?? 0} shaders`
        : 'no GPU counters',
      `detail level ${detail} · pixel ratio ${renderer.getPixelRatio().toFixed(2)}${gl ? ` · shadows ${gl.shadowMap.enabled ? 'on' : 'off'}` : ''}`,
      `${hitches.length} frames over ${slow} ms`,
    ].join('\n')
    panel.textContent = [summary, ...hitches.slice(-5), copied > then ? 'Copied' : 'Tap to copy'].join('\n')
  }
  panel.onclick = () => {
    const report = [location.href, navigator.userAgent, gpu, summary, ...hitches].join('\n')
    // Embedded pages can refuse the clipboard. The panel still shows the readings.
    void navigator.clipboard?.writeText(report).then(
      () => (copied = then + 2000),
      () => {},
    )
  }
  const frame = (now: number) => {
    const gap = now - then
    then = now
    // A hidden tab presents nothing. Count every other gap, however long:
    // a device that takes two seconds a frame needs reporting most of all.
    if (gap > 0 && !away) {
      recent.push(gap)
      if (recent.length > 240) recent.shift()
      if (gap >= slow && hitches.length < 400)
        hitches.push(`${(now / 1000).toFixed(1).padStart(6)} s  ${gap.toFixed(0)} ms`)
      if (now >= next) {
        next = now + 500
        draw()
      }
    }
    away = document.hidden
    requestAnimationFrame(frame)
  }
  addEventListener('visibilitychange', () => (away = true))
  requestAnimationFrame((now) => {
    then = now
    requestAnimationFrame(frame)
  })
}
