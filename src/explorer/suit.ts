import { CapsuleGeometry, CylinderGeometry, Group, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three'
import { Batch } from '../world/batch'
import type { Materials } from '../world/materials'
import { damp, mix } from '../world/noise'

/**
 * STAND-IN, NOT THE FINAL CHARACTER. A plain, unbranded pressure suit that
 * keeps the world playable until a licensed model is supplied. It deliberately
 * does not imitate any existing character. See src/explorer/character.ts.
 */

export interface Motion {
  /** Metres per second over the ground. */
  speed: number
  pose: 'ground' | 'float' | 'sit'
  /** 0 to 1 while the hand is on a control. */
  reach: number
  /** Where the head looks, relative to the body. */
  lookYaw: number
  lookPitch: number
}

const PI = Math.PI

export function buildSuit(m: Materials) {
  const root = new Group()
  const joint = (parent: Group, x: number, y: number, z: number, build?: (b: Batch) => void) => {
    const g = new Group()
    g.position.set(x, y, z)
    if (build) {
      const b = new Batch(m.tiles)
      build(b)
      g.add(b.build({ cast: true }))
    }
    parent.add(g)
    return g
  }
  const limb = (b: Batch, r0: number, r1: number, len: number) => {
    // Soft folds where the fabric bunches.
    const p: Vector2[] = []
    for (let i = 0; i <= 14; i++) {
      const t = i / 14
      p.push(new Vector2(mix(r0, r1, t) + Math.sin(t * PI * 5) * 0.004 + Math.sin(t * PI) * 0.006, -t * len))
    }
    b.add(m.fabric, new LatheGeometry(p.reverse(), 20))
  }

  const hips = joint(root, 0, 0.94, 0, (b) => {
    b.add(m.fabric, new CapsuleGeometry(0.15, 0.05, 6, 24).scale(1.28, 0.9, 0.98), 0, 0.045, 0)
    b.add(m.steel, new TorusGeometry(0.18, 0.02, 8, 36).scale(1.1, 0.92, 1), 0, 0.12, 0, PI / 2)
    b.add(m.rubber, new TorusGeometry(0.187, 0.03, 6, 36).scale(1.08, 0.9, 1), 0, 0.075, 0, PI / 2)
    for (const s of [-1, 1]) b.box(m.dark, 0.07, 0.1, 0.09, s * 0.205, 0.05, 0.02)
  })
  const chest = joint(hips, 0, 0.13, 0, (b) => {
    const p = [[0.15, 0], [0.175, 0.04], [0.195, 0.16], [0.215, 0.28], [0.205, 0.38], [0.15, 0.45], [0.115, 0.475]].map(([r, y]) => new Vector2(r, y))
    b.add(m.fabric, new LatheGeometry(p, 28).scale(1.08, 1, 0.84))
    b.box(m.hull, 0.25, 0.17, 0.07, 0, 0.24, -0.185, -0.06)
    b.box(m.dark, 0.21, 0.06, 0.02, 0, 0.275, -0.225, -0.06)
    b.box(m.lightBlue, 0.07, 0.022, 0.006, -0.05, 0.28, -0.238, -0.06)
    for (const x of [0.03, 0.065]) b.add(m.paint, new CylinderGeometry(0.011, 0.011, 0.02, 10), x, 0.277, -0.236, PI / 2)
    for (const x of [-0.08, 0, 0.08]) b.add(m.steel, new CylinderGeometry(0.015, 0.015, 0.03, 12), x, 0.2, -0.225, PI / 2)
    for (const s of [-1, 1]) {
      b.box(m.rubber, 0.045, 0.36, 0.012, s * 0.105, 0.27, -0.172, 0.16)
      b.add(m.rubber, new TorusGeometry(0.12, 0.014, 8, 18, PI * 0.9), s * 0.16, 0.22, -0.06, 0, PI / 2, 0)
    }
    // Life-support pack
    b.box(m.hull, 0.38, 0.5, 0.17, 0, 0.22, 0.245)
    b.box(m.hull, 0.3, 0.1, 0.15, 0, 0.51, 0.235)
    b.box(m.dark, 0.3, 0.14, 0.02, 0, 0.3, 0.335)
    b.box(m.paint, 0.38, 0.035, 0.172, 0, 0.1, 0.246)
    b.box(m.lightRed, 0.04, 0.012, 0.01, 0.1, 0.43, 0.333)
    for (const s of [-1, 1]) b.add(m.steel, new CapsuleGeometry(0.045, 0.28, 4, 14), s * 0.21, 0.2, 0.27)
    b.add(m.steel, new TorusGeometry(0.128, 0.02, 10, 36), 0, 0.485, 0, PI / 2)
  })
  const head = joint(chest, 0, 0.5, 0, (b) => {
    b.add(m.hull, new SphereGeometry(0.172, 36, 26).scale(0.96, 1.05, 1.02), 0, 0.13, 0.008)
    b.add(m.visor, new SphereGeometry(0.162, 40, 22, PI * 1.12, PI * 0.76, PI * 0.26, PI * 0.45).scale(1.01, 1.06, 1.12), 0, 0.128, -0.014)
    b.add(m.dark, new TorusGeometry(0.166, 0.012, 8, 40, PI * 0.95).scale(1, 1, 1), 0, 0.135, -0.03, 0.2, 0, 0.08)
    for (const s of [-1, 1]) {
      b.add(m.dark, new CylinderGeometry(0.045, 0.05, 0.035, 18), s * 0.168, 0.12, 0.01, 0, 0, PI / 2)
      b.box(m.light, 0.03, 0.02, 0.02, s * 0.12, 0.255, -0.07)
    }
  })
  const arms = [-1, 1].map((s) => {
    const upper = joint(chest, s * 0.235, 0.39, 0, (b) => {
      b.add(m.fabric, new SphereGeometry(0.088, 20, 14))
      b.add(m.steel, new TorusGeometry(0.083, 0.012, 8, 28), s * 0.005, -0.035, 0, PI / 2)
      b.at(0, -0.02, 0, 0, () => limb(b, 0.086, 0.068, 0.27))
      b.add(m.paint, new TorusGeometry(0.079, 0.007, 6, 26), 0, -0.19, 0, PI / 2)
      if (s < 0) b.box(m.paint, 0.012, 0.07, 0.1, -0.082, -0.1, 0)
    })
    const lower = joint(upper, 0, -0.29, 0, (b) => {
      b.add(m.fabricGrey, new SphereGeometry(0.064, 16, 12))
      limb(b, 0.068, 0.056, 0.23)
      b.add(m.steel, new TorusGeometry(0.054, 0.01, 8, 24), 0, -0.235, 0, PI / 2)
      if (s < 0) b.box(m.dark, 0.075, 0.1, 0.03, 0, -0.14, -0.058)
      if (s < 0) b.box(m.lightBlue, 0.05, 0.06, 0.004, 0, -0.14, -0.075)
    })
    joint(lower, 0, -0.27, 0, (b) => {
      b.add(m.fabricGrey, new SphereGeometry(0.05, 16, 12).scale(0.8, 1.15, 1.05), 0, -0.02, 0)
      for (let f = 0; f < 4; f++) b.add(m.rubber, new CapsuleGeometry(0.0125, 0.05, 3, 8), 0, -0.09, -0.032 + f * 0.021, 0, 0, -s * 0.16)
      b.add(m.rubber, new CapsuleGeometry(0.014, 0.035, 3, 8), -s * 0.018, -0.04, -0.054, -0.7)
    })
    return { upper, lower, s }
  })
  const legs = [-1, 1].map((s) => {
    const upper = joint(hips, s * 0.098, -0.03, 0, (b) => {
      b.add(m.fabric, new SphereGeometry(0.114, 20, 14))
      limb(b, 0.114, 0.084, 0.4)
      b.box(m.fabricGrey, 0.1, 0.13, 0.035, 0, -0.17, -0.1)
      b.add(m.paint, new TorusGeometry(0.1, 0.007, 6, 28), 0, -0.275, 0, PI / 2)
    })
    const lower = joint(upper, 0, -0.41, 0, (b) => {
      b.add(m.fabricGrey, new SphereGeometry(0.085, 18, 12))
      b.box(m.rubber, 0.09, 0.09, 0.03, 0, 0, -0.07)
      limb(b, 0.084, 0.074, 0.36)
      b.add(m.steel, new TorusGeometry(0.078, 0.011, 8, 26), 0, -0.3, 0, PI / 2)
    })
    const foot = joint(lower, 0, -0.4, 0, (b) => {
      b.add(m.fabricGrey, new CapsuleGeometry(0.076, 0.13, 6, 16).scale(1, 1, 0.9), 0, -0.02, -0.045, PI / 2)
      b.box(m.rubber, 0.16, 0.05, 0.32, 0, -0.077, -0.045)
    })
    return { upper, lower, foot, s }
  })

  let phase = 0
  let time = 0
  const w = { move: 0, run: 0, float: 0, sit: 0, reach: 0 }

  return {
    root,
    head,
    setHeadVisible: (on: boolean) => void (head.visible = on),
    update(dt: number, motion: Motion) {
      time += dt
      const ease = damp(9, dt)
      w.move += ((motion.pose === 'ground' ? Math.min(1, motion.speed / 1.4) : 0) - w.move) * ease
      w.run += (Math.min(1, Math.max(0, (motion.speed - 2.4) / 2.6)) - w.run) * ease
      w.float += ((motion.pose === 'float' ? 1 : 0) - w.float) * damp(4, dt)
      w.sit += ((motion.pose === 'sit' ? 1 : 0) - w.sit) * damp(12, dt)
      w.reach += (motion.reach - w.reach) * damp(8, dt)
      phase += dt * mix(5.2, 9.2, w.run) * Math.min(1.25, 0.35 + motion.speed * 0.3)

      const breathe = Math.sin(time * 1.5)
      const ground = 1 - Math.max(w.float, w.sit)
      const stride = mix(0.46, 0.86, w.run) * w.move * ground
      hips.position.y = mix(0.94, 0.94, w.sit) - 0.02 * w.move - Math.abs(Math.cos(phase)) * mix(0.025, 0.06, w.run) * w.move * ground + w.run * 0.03
      hips.rotation.y = Math.sin(phase) * 0.09 * w.move * ground
      hips.rotation.z = Math.sin(phase) * 0.025 * w.move * ground
      hips.rotation.x = -(0.05 * w.move + 0.2 * w.run) * ground - 0.3 * w.float + 0.1 * w.sit
      chest.rotation.x = breathe * 0.012 - 0.06 * w.run
      chest.rotation.y = -Math.sin(phase) * 0.15 * w.move * ground
      chest.rotation.z = Math.sin(time * 0.6) * 0.012 * (1 - w.move)
      head.rotation.y = motion.lookYaw
      head.rotation.x = motion.lookPitch + 0.16 * w.run + 0.25 * w.float + Math.sin(time * 0.43) * 0.04 * (1 - w.move)

      for (const l of legs) {
        const p = phase + (l.s > 0 ? PI : 0)
        const swing = Math.sin(p)
        const drift = Math.sin(time * 0.8 + l.s) * 0.12
        l.upper.rotation.x = swing * stride + 0.06 * w.move * ground + (0.32 + drift) * w.float + 1.45 * w.sit
        l.upper.rotation.z = l.s * (0.03 + 0.08 * w.float + 0.1 * w.sit)
        l.lower.rotation.x = -(Math.max(0, Math.cos(p)) * mix(0.75, 1.5, w.run) + 0.08) * w.move * ground - (0.7 - drift) * w.float - 1.45 * w.sit
        l.foot.rotation.x = Math.max(-0.35, -swing * 0.3) * w.move * ground - 0.4 * w.float
      }
      for (const a of arms) {
        const p = phase + (a.s > 0 ? 0 : PI)
        const drift = Math.sin(time * 0.7 + a.s * 2) * 0.14
        const hand = a.s > 0 ? w.reach : w.reach * 0.35
        const rest = Math.sin(p) * mix(0.4, 0.85, w.run) * w.move * ground + breathe * 0.01 + (0.55 + drift) * w.float + 0.85 * w.sit
        a.upper.rotation.x = mix(rest, 1.15, hand)
        a.upper.rotation.z = a.s * mix(0.11 + 0.1 * w.run + (0.5 + drift) * w.float, 0.04, hand)
        a.lower.rotation.x = mix(0.16 + mix(0.15, 1.15, w.run) * w.move * ground + 0.65 * w.float + 0.55 * w.sit, 0.42 + Math.sin(time * 9) * 0.06, hand)
      }
    },
  }
}
export type Suit = ReturnType<typeof buildSuit>
