import * as T from 'three'

/** Shared by the Lite test and the WebGL page. Points are in model metres. */
export const views: Record<string, { eye: [number, number, number]; at: [number, number, number]; fov?: number }> = {
  night: { eye: [46, 10, 34], at: [5, 5.6, 64], fov: 60 },
  garages: { eye: [25, 3.2, 46], at: [6, 4.6, 24], fov: 55 },
  podium: { eye: [30, 7, 88], at: [4, 6, 66], fov: 55 },
  deck: { eye: [34, 6, 184], at: [2, 7, 146], fov: 50 },
  driver: { eye: [18, 1.6, 66], at: [9, 4.2, 20], fov: 65 },
  above: { eye: [105, 105, 10], at: [0, 0, -12], fov: 58 },
  rear: { eye: [-46, 16, 140], at: [-6, 5, 70], fov: 58 },
}

export function camera(name: string, aspect: number) {
  const { eye, at, fov } = views[name]
  const c = new T.PerspectiveCamera(fov ?? 50, aspect, 0.2, 1250)
  c.position.set(...eye)
  c.lookAt(...at)
  return c
}

/** Blue-white floodlights from the track side. The dark ground belongs to the preview only. */
export function stage(model: T.Object3D) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x0b1530)
  scene.fog = new T.Fog(0x0b1530, 320, 900)
  scene.add(new T.HemisphereLight(0xa9c2ff, 0x25304f, 1.05))
  const flood = new T.DirectionalLight(0xe2edff, 1.5)
  flood.position.set(70, 90, 40)
  scene.add(flood)
  const ground = new T.Mesh(
    new T.PlaneGeometry(900, 900).rotateX(-Math.PI / 2),
    new T.MeshLambertMaterial({ color: 0x353d4e }),
  )
  scene.add(ground, model)
  return scene
}
