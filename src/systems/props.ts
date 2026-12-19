import { Group, Vector3 } from 'three'
import { Batch } from '../world/batch'
import { confine, pushOut, rect } from '../world/collision'
import { HANGAR, stationBlockers } from '../world/layout'
import type { Materials } from '../world/materials'
import { seeded } from '../world/noise'

interface Crate {
  mesh: Group
  size: number
  velocity: Vector3
  spin: Vector3
  floating: boolean
}
const deck = [rect(-HANGAR.x, HANGAR.x, HANGAR.z1 + 1, HANGAR.z0)]

/** Cargo that reacts to touch: it slides on the deck and drifts outside. */
export function createProps(m: Materials) {
  const group = new Group()
  const random = seeded(2)
  const crate = (x: number, y: number, z: number, size: number, floating: boolean): Crate => {
    const b = new Batch(m.tiles)
    b.box(m.hull, size, size, size)
    for (const s of [-1, 1]) {
      b.box(m.dark, size * 1.04, size * 0.12, size * 1.04, 0, s * size * 0.45, 0)
      for (const t of [-1, 1]) b.box(m.dark, size * 0.12, size, size * 0.12, s * size * 0.47, 0, t * size * 0.47)
    }
    b.box(m.paint, size * 0.5, size * 0.2, size * 1.02, 0, 0, 0)
    const mesh = new Group()
    mesh.add(b.build({ cast: true }))
    mesh.position.set(x, y, z)
    mesh.rotation.y = random() * 3
    if (floating) mesh.rotation.x = random() * 3
    group.add(mesh)
    return { mesh, size, velocity: new Vector3(), spin: floating ? new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.3) : new Vector3(), floating }
  }
  const crates = [
    crate(-11.5, 0.5, -41, 1, false),
    crate(-12.4, 0.4, -43, 0.8, false),
    crate(11.6, 0.5, -45, 1, false),
    ...Array.from({ length: 7 }, (_, i) => crate(-13 + random() * 26, 1 + random() * 11, -101 - i * 4, 0.8 + random() * 0.9, true)),
  ]
  const gap = new Vector3()
  return {
    group,
    push(at: Vector3, velocity: Vector3, radius = 0.4) {
      for (const c of crates) {
        gap.copy(c.mesh.position).sub(at)
        if (!c.floating) gap.y = 0
        const d = gap.length()
        const min = radius + c.size * 0.62
        if (d >= min || (!c.floating && at.z < HANGAR.z1)) continue
        gap.multiplyScalar(1 / Math.max(d, 0.01))
        c.mesh.position.addScaledVector(gap, min - d)
        c.velocity.addScaledVector(gap, Math.max(0.6, velocity.length() * 0.75))
        c.spin.set(gap.z * 0.9, c.floating ? 0.3 : 0, -gap.x * 0.9).multiplyScalar(c.floating ? 1 : 0)
      }
    },
    update(dt: number) {
      for (const c of crates) {
        c.velocity.multiplyScalar(Math.exp(-(c.floating ? 0.08 : 3.2) * dt)).clampLength(0, 9)
        c.mesh.position.addScaledVector(c.velocity, dt)
        c.mesh.rotation.x += c.spin.x * dt
        c.mesh.rotation.y += c.spin.y * dt
        c.mesh.rotation.z += c.spin.z * dt
        if (c.floating) {
          // A weak tether keeps the cargo near the hangar mouth.
          gap.set(0, 7, -115).sub(c.mesh.position)
          if (gap.length() > 34) c.velocity.addScaledVector(gap, 0.02 * dt)
        } else {
          pushOut(stationBlockers, c.mesh.position, c.size * 0.6)
          confine(deck, c.mesh.position, c.size * 0.7)
        }
      }
    },
  }
}
