// Browser entry bundled by render.ts.
import * as T from 'three'
import { stage, type Name } from './stage'

const params = new URLSearchParams(location.hash.slice(1))
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(devicePixelRatio)
renderer.setSize(innerWidth, innerHeight)
document.body.append(renderer.domElement)
const { scene, camera } = stage((params.get('view') ?? 'driver') as Name, innerWidth / innerHeight)
renderer.render(scene, camera)
document.title = JSON.stringify(renderer.info.render)
