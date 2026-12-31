/** WebGL preview: npx vite, then /tools/swarm/bay-arcs/night.html?view=drive */
import * as T from 'three'
import { stage } from './stage'

const { scene, camera } = stage(
  new URLSearchParams(location.search).get('view') ?? 'drive',
  innerWidth / innerHeight,
)
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(devicePixelRatio)
renderer.setSize(innerWidth, innerHeight)
document.body.append(renderer.domElement)
renderer.render(scene, camera)
const { calls, triangles } = renderer.info.render
document.title = `ready ${calls} calls ${triangles} triangles`
