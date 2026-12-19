import { AnimationMixer, Box3, Group, Vector3, type AnimationAction } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Materials } from '../world/materials'
import { damp } from '../world/noise'
import { buildSuit, type Motion } from './suit'

/**
 * CHARACTER SLOT
 *
 * To use a licensed character (for example Astro Stardust, once its owner has
 * given written permission), put a rigged GLB in public/models/ and set `url`.
 * The model should face +z, as glTF characters do. Clips are found by name;
 * any that are missing fall back to `idle`. Nothing else needs to change.
 */
export const CHARACTER = {
  url: null as string | null, // e.g. 'models/astro-stardust.glb'
  height: 1.8,
  clips: { idle: 'Idle', walk: 'Walk', run: 'Run', float: 'Float', sit: 'Sit', operate: 'Operate' },
}

export interface Explorer {
  root: Group
  setHeadVisible(on: boolean): void
  update(dt: number, motion: Motion): void
}

export async function loadExplorer(m: Materials): Promise<Explorer> {
  if (!CHARACTER.url) return buildSuit(m)
  const gltf = await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + CHARACTER.url)
  const root = new Group()
  const model = gltf.scene
  const size = new Box3().setFromObject(model).getSize(new Vector3())
  model.scale.setScalar(CHARACTER.height / size.y)
  model.rotation.y = Math.PI
  model.traverse((o) => void (o.castShadow = true))
  root.add(model)
  const mixer = new AnimationMixer(model)
  type Clip = keyof typeof CHARACTER.clips
  const actions: Partial<Record<Clip, AnimationAction>> = {}
  for (const [key, name] of Object.entries(CHARACTER.clips)) {
    const clip = gltf.animations.find((c) => c.name.toLowerCase() === name.toLowerCase())
    if (!clip) continue
    const action = mixer.clipAction(clip)
    action.play()
    action.weight = 0
    actions[key as Clip] = action
  }
  return {
    root,
    setHeadVisible: (on) => void (model.visible = on),
    update(dt, motion) {
      const wanted: Clip =
        motion.pose === 'sit' ? 'sit' : motion.pose === 'float' ? 'float' : motion.reach > 0.5 ? 'operate' : motion.speed > 3 ? 'run' : motion.speed > 0.2 ? 'walk' : 'idle'
      const active = actions[wanted] ? wanted : 'idle'
      for (const [key, action] of Object.entries(actions)) action.weight += ((key === active ? 1 : 0) - action.weight) * damp(9, dt)
      mixer.update(dt)
    },
  }
}
