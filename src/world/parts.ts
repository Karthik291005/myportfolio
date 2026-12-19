import {
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  LatheGeometry,
  PlaneGeometry,
  Vector2,
  type BufferGeometry,
  type Material,
} from 'three'
import type { Batch } from './batch'
import type { Materials } from './materials'
import { seeded } from './noise'

/** Building blocks shared by the station, the bases and the vehicles. */

export interface Gap {
  at: number
  w: number
  y0?: number
  y1: number
}

export function scaleUv(g: BufferGeometry, u: number, v: number) {
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v)
  return g
}

/** A wall along local x, facing local +z, with ribs, light lines and openings. */
export function wall(b: Batch, m: Materials, length: number, h: number, gaps: Gap[] = [], rib = 4, strip: Material = m.lightDim) {
  const cuts = [-length / 2, ...gaps.flatMap((g) => [g.at - g.w / 2, g.at + g.w / 2]), length / 2]
  for (let i = 0; i < cuts.length; i += 2) {
    const w = cuts[i + 1] - cuts[i]
    if (w <= 0.01) continue
    const x = (cuts[i] + cuts[i + 1]) / 2
    b.box(m.wall, w, h, 0.4, x, h / 2, -0.2)
    b.box(m.dark, w, 0.36, 0.16, x, 0.18, 0.06)
    b.box(m.dark, w, 0.3, 0.3, x, h - 0.4, 0.12)
    b.box(strip, w, 0.05, 0.06, x, h - 0.58, 0.2)
    b.box(strip, w, 0.025, 0.03, x, 0.42, 0.06)
    const n = Math.max(1, Math.round(w / rib))
    for (let k = 0; k <= n; k++) {
      const rx = cuts[i] + (w * k) / n
      b.box(m.dark, 0.34, h, 0.34, rx, h / 2, 0.06)
      b.box(m.steel, 0.1, h * 0.5, 0.05, rx, h * 0.5, 0.25)
    }
    for (const [py, r] of [[0.72, 0.07], [0.76, 0.045]])
      b.add(m.steel, new CylinderGeometry(r, r, w, 8), x, py * h, 0.13, 0, 0, Math.PI / 2)
  }
  for (const g of gaps) {
    if (h - g.y1 > 0.05) b.box(m.wall, g.w, h - g.y1, 0.4, g.at, (h + g.y1) / 2, -0.2)
    if (!g.y0) continue
    const tall = g.y1 - g.y0
    const y = (g.y0 + g.y1) / 2
    b.box(m.wall, g.w, g.y0, 0.4, g.at, g.y0 / 2, -0.2)
    b.box(m.dark, g.w, 0.12, 0.5, g.at, g.y0, 0)
    b.box(m.dark, g.w, 0.16, 0.5, g.at, g.y1, 0)
    const panes = Math.max(1, Math.round(g.w / 2.4))
    for (let k = 0; k <= panes; k++) b.box(m.dark, 0.14, tall, 0.36, g.at - g.w / 2 + (g.w * k) / panes, y, -0.05)
    b.add(m.glass, new PlaneGeometry(g.w, tall), g.at, y, -0.12)
  }
}

/** A flat disc with a constant texture density. */
export function metricDisc(r: number, tile: number, segments = 64) {
  const g = new CircleGeometry(r, segments)
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ((uv.getX(i) - 0.5) * 2 * r) / tile, ((uv.getY(i) - 0.5) * 2 * r) / tile)
  return g
}

/** A conical ceiling between two radii. */
export function cone(r0: number, y0: number, r1: number, y1: number, segments = 48) {
  const g = new LatheGeometry([new Vector2(r0, y0), new Vector2(r1, y1)], segments)
  return scaleUv(g, Math.round((Math.PI * 2 * r0) / 4), Math.hypot(r1 - r0, y1 - y0) / 4)
}

/** Frames and lights every three metres turn a box into a corridor. */
export function corridor(b: Batch, m: Materials, from: number, to: number) {
  const len = to - from
  const mid = (from + to) / 2
  b.box(m.floor, 4, 0.2, len, 0, -0.1, mid)
  b.box(m.dark, 4, 0.2, len, 0, 3.9, mid)
  for (const s of [-1, 1]) {
    b.at(s * 2, 0, mid, (-s * Math.PI) / 2, () => wall(b, m, len, 3.8, [], 3))
    b.box(m.dark, 0.9, 0.2, len, s * 1.72, 3.55, mid, 0, 0, s * -0.8)
    b.box(m.dark, 0.5, 0.2, len, s * 1.85, 0.12, mid, 0, 0, s * 0.6)
  }
  for (let z = from + 1.5; z < to; z += 3) {
    b.box(m.light, 1.5, 0.04, 0.22, 0, 3.79, z)
    for (const s of [-1, 1]) b.box(m.dark, 0.24, 3.8, 0.3, s * 1.86, 1.9, z - 1.5)
  }
}

/** Small boxes and tanks that give a hull its sense of scale. */
export function greebles(b: Batch, m: Materials, w: number, d: number, n: number, seed: number) {
  const r = seeded(seed)
  for (let i = 0; i < n; i++) {
    const s = 0.4 + r() ** 2 * 2.6
    const x = (r() - 0.5) * (w - s)
    const z = (r() - 0.5) * (d - s)
    const h = 0.2 + r() * 0.8
    if (r() < 0.2) b.add(m.hullDark, new CylinderGeometry(s * 0.3, s * 0.34, h * 1.6, 12), x, h * 0.8, z)
    else b.box(r() < 0.35 ? m.hullDark : m.hull, s, h, s * (0.4 + r()), x, h / 2, z)
  }
}

/** A standing terminal with an angled screen, facing local +z. */
export function desk(b: Batch, m: Materials) {
  b.add(m.dark, new CylinderGeometry(0.34, 0.55, 1, 8), 0, 0.5, 0)
  b.box(m.steel, 1.5, 0.08, 0.8, 0, 1.06, 0.06, 0.45)
  b.box(m.black, 1.36, 0.03, 0.66, 0, 1.11, 0.08, 0.45)
  b.box(m.lightBlue, 1.1, 0.02, 0.02, 0, 0.92, 0.42)
}

/** A boulder cut by random planes, so that no two look alike. */
export function boulder(seed: number, detail = 2) {
  const g = new IcosahedronGeometry(1, detail)
  const p = g.attributes.position
  const r = seeded(seed)
  const cuts = Array.from({ length: 9 }, () => {
    const a = r() * 7
    const y = r() * 2 - 1
    const q = Math.sqrt(1 - y * y)
    return [Math.cos(a) * q, y, Math.sin(a) * q, 0.62 + r() * 0.3]
  })
  const out = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)]
    for (const [a, b, c, d] of cuts) {
      const k = v[0] * a + v[1] * b + v[2] * c - d
      if (k > 0) {
        v[0] -= a * k
        v[1] -= b * k
        v[2] -= c * k
      }
    }
    out.set([v[0], v[1] * 0.75, v[2]], i * 3)
  }
  g.setAttribute('position', new Float32BufferAttribute(out, 3))
  g.computeVertexNormals()
  return g
}
