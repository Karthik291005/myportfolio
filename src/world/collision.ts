/** Flat walkable areas. Being inside any one of them is enough. */
export type Area = { k: 'rect'; x0: number; x1: number; z0: number; z1: number } | { k: 'circle'; x: number; z: number; r: number }
/** Something solid standing in an area. */
export interface Blocker {
  x: number
  z: number
  r?: number
  /** Half extents, for boxes. */
  w?: number
  d?: number
  on?: () => boolean
}
export interface Point {
  x: number
  z: number
}

export const rect = (x0: number, x1: number, z0: number, z1: number): Area => ({ k: 'rect', x0, x1, z0, z1 })
export const circle = (x: number, z: number, r: number): Area => ({ k: 'circle', x, z, r })

export function inside(areas: Area[], x: number, z: number, margin: number) {
  return areas.some((a) =>
    a.k === 'rect'
      ? x >= a.x0 + margin && x <= a.x1 - margin && z >= a.z0 + margin && z <= a.z1 - margin
      : Math.hypot(x - a.x, z - a.z) <= a.r - margin,
  )
}

/** Moves a point to the nearest allowed place, which makes walls slide. */
export function confine(areas: Area[], p: Point, margin: number) {
  if (inside(areas, p.x, p.z, margin)) return
  let best = Infinity
  let bx = p.x
  let bz = p.z
  for (const a of areas) {
    let x: number
    let z: number
    if (a.k === 'rect') {
      x = Math.min(a.x1 - margin, Math.max(a.x0 + margin, p.x))
      z = Math.min(a.z1 - margin, Math.max(a.z0 + margin, p.z))
    } else {
      const l = Math.hypot(p.x - a.x, p.z - a.z) || 1
      const k = Math.min(1, (a.r - margin) / l)
      x = a.x + (p.x - a.x) * k
      z = a.z + (p.z - a.z) * k
    }
    const d = (x - p.x) ** 2 + (z - p.z) ** 2
    if (d < best) {
      best = d
      bx = x
      bz = z
    }
  }
  p.x = bx
  p.z = bz
}

export function pushOut(blockers: Blocker[], p: Point, radius: number) {
  for (const b of blockers) {
    if (b.on && !b.on()) continue
    const dx = p.x - b.x
    const dz = p.z - b.z
    if (b.r !== undefined) {
      const l = Math.hypot(dx, dz)
      const min = b.r + radius
      if (l < min) {
        const s = l > 1e-4 ? min / l : 0
        p.x = b.x + (s ? dx * s : min)
        p.z = b.z + dz * s
      }
    } else {
      const ox = b.w! + radius - Math.abs(dx)
      const oz = b.d! + radius - Math.abs(dz)
      if (ox > 0 && oz > 0) {
        if (ox < oz) p.x += dx < 0 ? -ox : ox
        else p.z += dz < 0 ? -oz : oz
      }
    }
  }
}
