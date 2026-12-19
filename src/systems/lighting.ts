import {
  AmbientLight,
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  FogExp2,
  FrontSide,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PMREMGenerator,
  PointLight,
  Scene,
  SpotLight,
  Vector3,
  type Texture,
  type WebGLRenderer,
} from 'three'
import type { Quality } from '../state'
import { ARCHIVE, COMMS, LAB } from '../world/layout'
import { damp } from '../world/noise'
import { skyDome } from '../world/planets'
import { sunDirection, warm } from '../world/space'

export type Place = 'hub' | 'hangar' | 'lab' | 'archive' | 'comms' | 'space' | 'education' | 'experience'

/** Low evening sun over the green world, higher and harsher over the desert. */
export const groundSun = {
  education: new Vector3(-0.78, 0.4, -0.48).normalize(),
  experience: new Vector3(0.55, 0.5, -0.45).normalize(),
}

interface Mood {
  sky: number
  ground: number
  ambient: number
  sun: number
  env: number
  /** Ceiling height for the shadow-casting lamp, 0 outdoors. */
  lamp: number
  lampTint: number
  fog: number
  fogTint: number
  points: [x: number, y: number, z: number, tint: number, power: number, reach: number][]
}
const midLab = (LAB.x0 + LAB.x1) / 2
const midArchive = (ARCHIVE.x0 + ARCHIVE.x1) / 2

const moods: Record<Place, Mood> = {
  hub: {
    sky: 0xcfe2ff, ground: 0x2a313d, ambient: 0.5, sun: 0, env: 0.62, lamp: 8.6, lampTint: 0xf0f6ff, fog: 0, fogTint: 0,
    points: [[0, 2.3, 0, 0x6fbcff, 26, 13], [0, 6, 9, 0xe8f1ff, 60, 18], [0, 6, -9, 0xe8f1ff, 60, 18], [0, 3, -23, 0xffd9a8, 18, 12]],
  },
  hangar: {
    sky: 0xc2d2e8, ground: 0x30343c, ambient: 0.5, sun: 0.0, env: 0.5, lamp: 15, lampTint: 0xf4f7ff, fog: 0, fogTint: 0,
    points: [[-15, 9, -46, 0xffcf9a, 190, 34], [15, 9, -46, 0xffcf9a, 190, 34], [0, 12, -66, 0xdfeaff, 300, 40], [0, 6, -88, 0x58aaff, 140, 30]],
  },
  lab: {
    sky: 0xb8dcff, ground: 0x1c2836, ambient: 0.42, sun: 0, env: 0.5, lamp: 6.5, lampTint: 0xd8ecff, fog: 0, fogTint: 0,
    points: [[midLab, 3.3, 0, 0x5fb4ff, 60, 18], [midLab - 8, 5.6, 6, 0xd4e9ff, 42, 16], [midLab + 8, 5.6, -6, 0xd4e9ff, 42, 16], [midLab + 10, 3, 6, 0x5fb4ff, 26, 14]],
  },
  archive: {
    sky: 0xffe2bd, ground: 0x2b211a, ambient: 0.34, sun: 0, env: 0.4, lamp: 7.4, lampTint: 0xffe4bf, fog: 0, fogTint: 0,
    points: [[midArchive + 8, 4.6, -7, 0xffc583, 60, 16], [midArchive - 6, 4.6, -7, 0xffc583, 60, 16], [midArchive, 3.8, 5, 0xffd9a5, 60, 18], [ARCHIVE.x1 + 5, 5, 0, 0xffe1ba, 46, 14]],
  },
  comms: {
    sky: 0x9cc8ff, ground: 0x18202c, ambient: 0.34, sun: 0, env: 0.42, lamp: 8, lampTint: 0xcfe4ff, fog: 0, fogTint: 0,
    points: [[0, 2.6, COMMS.z, 0x4fa8ff, 46, 14], [0, 3.5, COMMS.z + 10, 0x86b8ff, 60, 16], [-7, 5, COMMS.z, 0xbfdcff, 30, 13], [7, 5, COMMS.z, 0xbfdcff, 30, 13]],
  },
  space: {
    sky: 0x5d7fb8, ground: 0x2b3d5e, ambient: 0.34, sun: 3.6, env: 0.5, lamp: 0, lampTint: 0, fog: 0, fogTint: 0,
    points: [[0, 7, -84, 0x9fc8ff, 420, 46], [0, 10, -60, 0xffe0b8, 300, 40], [0, 5, 0, 0xe8f1ff, 60, 20], [0, 5, COMMS.z, 0x86b8ff, 60, 18]],
  },
  education: {
    sky: 0xb4d2ea, ground: 0x7f7a50, ambient: 1.5, sun: 5.2, env: 0.95, lamp: 0, lampTint: 0xffc98d, fog: 0.00095, fogTint: 0x9fa9a4,
    points: [[0, -50, 0, 0, 0, 1], [0, -50, 0, 0, 0, 1], [0, -50, 0, 0, 0, 1], [0, -50, 0, 0, 0, 1]],
  },
  experience: {
    sky: 0xe2b597, ground: 0x8a4c30, ambient: 1.3, sun: 4.2, env: 0.6, lamp: 0, lampTint: 0xffe0c2, fog: 0.0016, fogTint: 0xb87a55,
    points: [[0, -50, 0, 0, 0, 1], [0, -50, 0, 0, 0, 1], [0, -50, 0, 0, 0, 1], [0, -50, 0, 0, 0, 1]],
  },
}

/** Softly lit rooms and skies, filtered once for reflections. */
export function makeReflections(gl: WebGLRenderer) {
  const pmrem = new PMREMGenerator(gl)
  const room = new Scene()
  const panel = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number, power: number, side?: typeof BackSide) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(power), side: side ?? FrontSide }))
    mesh.position.set(x, y, z)
    room.add(mesh)
  }
  panel(20, 10, 20, 0, 3, 0, 0x2a3442, 0.55, BackSide)
  for (const x of [-6, 0, 6]) panel(1.2, 0.1, 15, x, 7.6, 0, 0xeaf3ff, 9)
  for (const z of [-9.6, 9.6]) panel(14, 1.6, 0.1, 0, 3.4, z, 0x7db8ff, 1.5)
  panel(0.1, 4, 5, 9.7, 2.5, 3, 0xffc48a, 2.2)
  panel(0.1, 4, 5, -9.7, 2.5, -3, 0xbcd9ff, 2.2)
  panel(20, 0.1, 20, 0, -1.8, 0, 0x151a22, 0.6)

  const void_ = new Scene()
  void_.background = new Color(0x06080d)
  const lamp = (d: Vector3, size: number, hex: number, power: number) => {
    const mesh = new Mesh(new BoxGeometry(size, size, size), new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(power) }))
    mesh.position.copy(d).multiplyScalar(30)
    void_.add(mesh)
  }
  lamp(sunDirection, 4, 0xfff1dc, 40)
  lamp(new Vector3(0.16, -0.32, 0.94), 26, 0x4c7fc4, 0.8)

  const outdoors = (kind: 'education' | 'experience') => {
    const s = new Scene()
    const dome = skyDome(kind, groundSun[kind])
    dome.scale.setScalar(0.01)
    s.add(dome)
    const ground = new Mesh(new BoxGeometry(80, 0.1, 80), new MeshBasicMaterial({ color: kind === 'education' ? 0x4a4a30 : 0x6b3a22 }))
    ground.position.y = -2
    s.add(ground)
    return s
  }
  const education = outdoors('education')
  const experience = outdoors('experience')
  const ready = warm(gl, room, void_, education, experience)
  return async () => {
    await ready
    const bake = (s: Scene, blur: number) => pmrem.fromScene(s, blur).texture
    const result = { interior: bake(room, 0.025), space: bake(void_, 0.03), education: bake(education, 0.02), experience: bake(experience, 0.02) }
    pmrem.dispose()
    return result
  }
}

export function createLighting(scene: Scene, quality: Quality, env: Record<'interior' | 'space' | 'education' | 'experience', Texture>) {
  const hemisphere = new HemisphereLight(0xffffff, 0x444444, 0.5)
  const ambient = new AmbientLight(0xffffff, 0.06)
  const sun = new DirectionalLight(0xffffff, 0)
  const lamp = new SpotLight(0xffffff, 0, 60, 1, 0.75, 1.1)
  const points = Array.from({ length: 4 }, () => new PointLight(0xffffff, 0, 20, 1.7))
  const target = new Object3D()
  sun.target = target
  lamp.target = target
  scene.add(hemisphere, ambient, sun, lamp, target, ...points)
  const fog = new FogExp2(0, 0)
  scene.fog = fog

  const shadows = quality !== 'low'
  const size = quality === 'high' ? 2048 : 1024
  sun.castShadow = lamp.castShadow = shadows
  sun.shadow.mapSize.setScalar(size)
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 220 })
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.05
  lamp.shadow.mapSize.setScalar(1024)
  lamp.shadow.bias = -0.0006
  lamp.shadow.normalBias = 0.02
  lamp.shadow.camera.near = 0.5

  // Both maps must exist before the first draw, even while one is paused.
  sun.shadow.needsUpdate = lamp.shadow.needsUpdate = shadows

  let current: Place | null = null
  const dir = new Vector3()
  return {
    update(place: Place, focus: Vector3, dt: number) {
      const mood = moods[place]
      const k = damp(4, dt)
      if (place !== current) {
        const outdoors = place === 'education' || place === 'experience'
        const hard = current === null || outdoors || current === 'education' || current === 'experience'
        scene.environment = outdoors ? env[place] : place === 'space' ? env.space : env.interior
        points.forEach((p, i) => {
          const [x, y, z, tint, , reach] = mood.points[i]
          p.position.set(x, y, z)
          p.color.setHex(tint)
          p.distance = reach
          p.intensity *= 0.4
        })
        fog.color.setHex(mood.fogTint)
        fog.density = mood.fog
        sun.color.setHex(place === 'education' ? 0xffc48c : place === 'experience' ? 0xffdcb8 : 0xfff4e6)
        if (hard) {
          sun.intensity = mood.sun
          scene.environmentIntensity = mood.env
          hemisphere.intensity = mood.ambient
        }
        hemisphere.color.setHex(mood.sky)
        hemisphere.groundColor.setHex(mood.ground)
        lamp.color.setHex(mood.lampTint)
        current = place
      }
      hemisphere.intensity += (mood.ambient - hemisphere.intensity) * k
      scene.environmentIntensity += (mood.env - scene.environmentIntensity) * k
      sun.intensity += (mood.sun - sun.intensity) * k
      lamp.intensity += ((mood.lamp ? mood.lamp * 11 : 0) - lamp.intensity) * k
      points.forEach((p, i) => (p.intensity += (mood.points[i][4] - p.intensity) * k))

      dir.copy(place === 'education' || place === 'experience' ? groundSun[place] : sunDirection)
      // Snap the shadow camera to whole metres so edges do not crawl.
      target.position.set(Math.round(focus.x), focus.y, Math.round(focus.z))
      sun.position.copy(target.position).addScaledVector(dir, 110)
      lamp.position.set(focus.x * 0.985 + 0.4, mood.lamp || 10, focus.z + 0.9)
      // Changing castShadow would recompile every material, so only the map is paused.
      sun.shadow.autoUpdate = shadows && mood.sun > 0
      lamp.shadow.autoUpdate = shadows && mood.lamp > 0
    },
  }
}
export type Lighting = ReturnType<typeof createLighting>
