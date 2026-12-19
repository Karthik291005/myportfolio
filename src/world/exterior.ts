import { CylinderGeometry, Group, LatheGeometry, PlaneGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three'
import { Batch } from './batch'
import { COMMS } from './layout'
import type { Materials } from './materials'
import { seeded } from './noise'
import { greebles, metricDisc, scaleUv } from './parts'

const PI = Math.PI

/** Height and radius of the rotating habitat ring. */
export const RING = { y: 34, r: 58, tube: 6 }

/** The outside of the station: hulls, mast, rotating ring, solar wings and dish. */
export function buildExterior(m: Materials) {
  const group = new Group()
  const b = new Batch(m.tiles)

  type Side = 'plain' | 'door' | 'detailed'
  const side = (w: number, h: number, seed: number, kind: Side = 'detailed') => {
    if (kind === 'door') {
      // Leaves the corridor mouth open: 4.4 m wide, up to 4.1 m above the deck.
      const top = h - 5.5
      const flank = (w - 4.4) / 2
      b.add(m.hull, scaleUv(new PlaneGeometry(w, top), w / 12, top / 12), 0, (h - top) / 2, 0)
      for (const s of [-1, 1]) b.add(m.hull, scaleUv(new PlaneGeometry(flank, h - top), flank / 12, (h - top) / 12), s * (2.2 + flank / 2), -top / 2, 0)
    } else b.add(m.hull, scaleUv(new PlaneGeometry(w, h), w / 12, h / 12))
    if (kind !== 'detailed') return
    const r = seeded(seed)
    for (let i = 0; i < w / 2.2; i++) {
      const s = 0.5 + r() * 1.8
      b.box(r() < 0.4 ? m.hullDark : m.hull, s, s * (0.3 + r()), 0.5, (r() - 0.5) * (w - 3), (r() - 0.5) * (h - 2), 0.1)
    }
    for (let x = -w / 2 + 2; x < w / 2 - 2; x += 1.5) if (r() < 0.55) b.box(m.window, 0.8, 0.34, 0.06, x, h * 0.18, 0.04)
  }
  const hull = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, seed: number, kinds: { x0?: Side; x1?: Side; z1?: Side; open?: boolean } = {}) => {
    const [w, h, d] = [x1 - x0, y1 - y0, z1 - z0]
    const [cx, cy, cz] = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]
    b.box(m.hull, w, 0.3, d, cx, y1 + 0.15, cz)
    b.at(cx, y1 + 0.3, cz, 0, () => greebles(b, m, w - 2, d - 2, Math.round((w * d) / 26), seed))
    b.box(m.hullDark, w, 0.3, d, cx, y0 - 0.15, cz)
    b.at(x1, cy, cz, PI / 2, () => side(d, h, seed + 1, kinds.x1))
    b.at(x0, cy, cz, -PI / 2, () => side(d, h, seed + 2, kinds.x0))
    b.at(cx, cy, z1, 0, () => side(w, h, seed + 3, kinds.z1))
    if (!kinds.open) b.at(cx, cy, z0, PI, () => side(w, h, seed + 4))
    for (const ex of [x0, x1]) for (const ez of [z0, z1]) b.box(m.hullDark, 1.4, h + 1, 1.4, ex, cy, ez)
  }

  hull(-26, -2.5, -93, 26, 19.6, -29.6, 40, { z1: 'door', open: true })
  for (const s of [-1, 1]) {
    b.box(m.hull, 8.6, 22, 1.2, s * 21.8, 8.5, -93)
    for (let i = 0; i < 7; i++) b.box(m.lightWarm, 0.5, 0.5, 0.2, s * 18.6, 1 + i * 2, -93.7)
    b.box(m.hullDark, 1, 0.5, 10, s * 13, -2.2, -98)
  }
  b.box(m.hull, 35, 6.4, 1.2, 0, 16.6, -93)
  b.box(m.hull, 35, 2.2, 1.2, 0, -1.4, -93)
  hull(29.6, -1.4, -14.4, 59.6, 8.6, 14.4, 60, { x0: 'door', x1: 'plain' })
  hull(-61.6, -1.4, -12.4, -29.6, 9.6, 12.4, 70, { x1: 'door', z1: 'plain' })

  // Hub and comms drums. The window bands stay open so the rooms glow through.
  const drum = (z: number, r: number, y0: number, y1: number) => {
    b.add(m.hull, scaleUv(new CylinderGeometry(r, r, y1 - y0, 48, 1, true), Math.round((PI * 2 * r) / 12), (y1 - y0) / 12), 0, (y0 + y1) / 2, z)
    for (const y of [y0, y1]) b.add(m.hullDark, new TorusGeometry(r, 0.5, 8, 64), 0, y, z, PI / 2)
  }
  drum(0, 16.4, -2, 0.6)
  drum(0, 16.4, 5.6, 7)
  b.add(m.hull, scaleUv(new CylinderGeometry(5.6, 16.4, 3.2, 48, 1, true), 8, 0.4), 0, 8.5, 0)
  b.add(m.hullDark, metricDisc(16.4, 12), 0, -2, 0, PI / 2)
  drum(COMMS.z, 13.2, -1.6, 0.4)
  drum(COMMS.z, 13.2, 7, 8.4)
  b.add(m.hull, scaleUv(new CylinderGeometry(1.4, 13.2, 1.9, 48, 1, true), 7, 1), 0, 9.3, COMMS.z)
  b.add(m.hullDark, metricDisc(13.2, 12), 0, -1.6, COMMS.z, PI / 2)
  for (let i = 0; i < 4; i++)
    b.at(0, 0, 0, (i * PI) / 2, () => {
      for (const s of [-1, 1]) b.at(s * 2.7, 1.7, 22.5, (s * PI) / 2, () => b.add(m.hull, scaleUv(new PlaneGeometry(13, 5), 1, 0.4)))
      b.box(m.hull, 5.4, 0.3, 13, 0, 4.3, 22.5)
      b.box(m.hullDark, 5.4, 0.3, 13, 0, -0.9, 22.5)
      for (let z = 17; z < 29; z += 3) for (const s of [-1, 1]) b.box(m.hullDark, 0.4, 5.8, 0.4, s * 2.9, 1.7, z)
    })

  // Mast, carried over the glass roof by four struts
  for (let i = 0; i < 4; i++) b.at(0, 0, 0, (i * PI) / 2 + PI / 4, () => b.box(m.hullDark, 0.9, 15.5, 0.9, 0, 14.6, 7.6, -0.62))
  b.add(m.hull, scaleUv(new CylinderGeometry(3, 3.6, 34, 24), 2, 3), 0, 38, 0)
  b.add(m.hullDark, new CylinderGeometry(4.6, 4.6, 5, 32), 0, 34, 0)
  b.add(m.steel, new CylinderGeometry(0.16, 0.3, 22, 8), 0, 66, 0)
  b.add(m.lightRed, new SphereGeometry(0.35, 10, 8), 0, 77, 0)

  for (const s of [-1, 1]) {
    const root = s > 0 ? 60 : -62
    for (const [y, z] of [[4.6, -0.9], [4.6, 0.9], [3, 0]]) b.box(m.steel, 78, 0.35, 0.35, root + s * 39, y, z)
    for (let i = 0; i < 26; i++) b.box(m.steel, 0.12, 0.12, 2.6, root + s * (i * 3 + 1), 4.1, 0, 0.9, i % 2 ? 0.8 : -0.8)
    for (let i = 0; i < 4; i++)
      for (const t of [-1, 1]) {
        b.box(m.solar, 13, 0.12, 34, root + s * (20 + i * 16), 4.2, t * 20.5, 0, 0, 0.42)
        b.box(m.foil, 0.5, 0.5, 35, root + s * (20 + i * 16), 4.05, t * 20.5)
      }
  }
  b.at(0, 10, COMMS.z, 0.6, () => {
    b.add(m.hullDark, new CylinderGeometry(0.5, 0.8, 5, 12), 0, 2, 0)
    const curve = Array.from({ length: 12 }, (_, i) => new Vector2((i / 11) * 7, ((i / 11) * 7) ** 2 * 0.045))
    b.add(m.wallIn, new LatheGeometry(curve, 40), 0, 5, 0, 0.6)
    b.add(m.steel, new CylinderGeometry(0.08, 0.08, 5, 6), 0, 7, 1.4, 0.6)
  })
  group.add(b.build({ receive: false }))

  const ring = new Group()
  const R = RING.r
  b.add(m.hull, scaleUv(new TorusGeometry(R, 4.4, 14, 120), 30, 2.2), 0, 0, 0, PI / 2)
  const r = seeded(77)
  for (let i = 0; i < 150; i++) {
    const a = (i / 150) * PI * 2
    b.at(Math.sin(a) * R, 0, Math.cos(a) * R, a, () => {
      for (const s of [-1, 1]) if (r() < 0.75) b.box(m.window, 1.3, 0.5, 0.2, 0, 1.6, s * 4.08)
      if (i % 10 === 0) b.box(m.hullDark, 1.2, 10, 10.4)
      if (r() < 0.4) b.box(m.hull, 1 + r() * 1.5, 1, 1 + r() * 3, 0, 4.4, (r() - 0.5) * 3)
    })
  }
  for (let i = 0; i < 6; i++)
    b.at(0, 0, 0, (i * PI) / 3, () => {
      b.add(m.hull, scaleUv(new CylinderGeometry(1.5, 1.5, R - 8, 16), 1, 4), 0, 0, R / 2, PI / 2)
      b.box(m.hullDark, 4, 4, 2, 0, 0, 24)
      b.box(m.window, 0.4, 0.12, 34, 1.4, 0.6, 30)
    })
  ring.add(b.build({ receive: false }))
  ring.position.y = RING.y
  group.add(ring)

  return { group, update: (dt: number) => void (ring.rotation.y += dt * 0.035) }
}
