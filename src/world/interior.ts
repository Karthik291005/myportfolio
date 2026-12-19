import { CylinderGeometry, Group, Mesh, PlaneGeometry, RingGeometry, TorusGeometry } from 'three'
import { Batch } from './batch'
import { ARCHIVE, COMMS, HANGAR, LAB, certificateStands, doorPlans, doors, projectBays, skillStands } from './layout'
import { curtain, type Materials } from './materials'
import { clamp, seeded } from './noise'
import { cone, corridor, desk, metricDisc, wall } from './parts'
import { lit, sign } from './screens'
import { drawing } from './textures'

export type Room = 'hub' | 'hangar' | 'lab' | 'archive' | 'comms'
const PI = Math.PI

/** Landing guides painted on the hangar deck. */
const deckMarking = () =>
  drawing(1024, 2048, (c) => {
    c.strokeStyle = 'rgba(226,170,88,.85)'
    c.lineWidth = 10
    c.strokeRect(60, 60, 904, 1928)
    c.lineWidth = 5
    c.strokeStyle = 'rgba(214,226,240,.5)'
    c.beginPath()
    c.arc(512, 1180, 330, 0, 7)
    c.moveTo(512, 100)
    c.lineTo(512, 800)
    c.stroke()
    c.fillStyle = 'rgba(226,170,88,.85)'
    for (let i = 0; i < 24; i++) {
      const x = 60 + i * 38
      c.beginPath()
      c.moveTo(x, 60)
      c.lineTo(x + 18, 60)
      c.lineTo(x + 48, 100)
      c.lineTo(x + 30, 100)
      c.fill()
    }
  })

function hub(b: Batch, m: Materials) {
  const n = 24
  const chord = 2 * 15.15 * Math.tan(PI / n)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2
    b.at(Math.sin(a) * 15.15, 0, Math.cos(a) * 15.15, a + PI, () => {
      const view = [2, 3, 4].includes(i % 6)
      if (i % 6 === 0) {
        b.box(m.wall, chord, 2.7, 0.4, 0, 5.15, -0.2)
        for (const s of [-1, 1]) {
          b.box(m.dark, 0.3, 3.9, 0.7, s * (chord / 2 - 0.1), 1.95, 0.05)
          b.box(m.light, 0.04, 3.4, 0.05, s * (chord / 2 - 0.28), 1.9, 0.4)
        }
        b.box(m.dark, chord, 0.3, 0.7, 0, 3.9, 0.05)
      } else wall(b, m, chord, 6.5, view ? [{ at: 0, w: chord - 0.5, y0: 0.9, y1: 5.2 }] : [], 4)
      b.box(m.dark, 0.5, 6.6, 0.6, chord / 2, 3.3, 0.1)
      b.box(m.dark, 0.3, 0.45, 10.6, chord / 2, 7.95, 5, -0.29)
    })
  }
  b.add(m.floor, metricDisc(15.4, 4), 0, 0, 0, -PI / 2)
  for (const [r, w] of [[3.1, 0.05], [8.4, 0.06], [13.9, 0.05]]) b.add(m.lightDim, new RingGeometry(r, r + w, 96), 0, 0.012, 0, -PI / 2)
  b.add(m.wallIn, cone(15.3, 6.4, 5.2, 9.4))
  b.add(m.dark, new TorusGeometry(5.2, 0.32, 10, 64), 0, 9.4, 0, PI / 2)
  b.add(m.light, new TorusGeometry(5.55, 0.07, 6, 80), 0, 9.02, 0, PI / 2)
  b.add(m.light, new TorusGeometry(12.6, 0.06, 6, 100), 0, 7.04, 0, PI / 2)
  b.add(m.glass, metricDisc(5.2, 4), 0, 9.5, 0, PI / 2)
  for (let i = 0; i < 3; i++) b.box(m.dark, 10.2, 0.16, 0.12, 0, 9.5, 0, 0, (i * PI) / 3)
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + (i * PI) / 2
    b.at(Math.sin(a) * 13.4, 0, Math.cos(a) * 13.4, a, () => {
      b.box(m.dark, 5, 0.4, 0.9, 0, 0.2, 0)
      b.box(m.fabricGrey, 4.8, 0.12, 0.8, 0, 0.46, 0)
    })
  }
  for (let i = 0; i < 4; i++) b.at(0, 0, 0, (i * PI) / 2, () => corridor(b, m, 15, 30))
  // Holographic table
  b.add(m.dark, new CylinderGeometry(2.1, 1.5, 0.9, 12), 0, 0.45, 0)
  b.add(m.steel, new TorusGeometry(2.08, 0.07, 8, 64), 0, 0.92, 0, PI / 2)
  b.add(m.black, new CylinderGeometry(2, 2, 0.04, 48), 0, 0.92, 0)
  b.add(m.lightBlue, new TorusGeometry(1.5, 0.02, 6, 64), 0, 0.95, 0, PI / 2)
  b.at(9.2, 0, -9.2, -PI / 4, () => desk(b, m))
  b.at(-9.2, 0, -9.2, PI / 4, () => desk(b, m))
  b.at(9.2, 0, 9.2, (-3 * PI) / 4, () => desk(b, m))
}

function hangar(b: Batch, m: Materials) {
  const { x, z0, z1, h, bayW, bayH } = HANGAR
  const len = z0 - z1
  const mid = (z0 + z1) / 2
  b.box(m.floor, x * 2, 0.3, len, 0, -0.15, mid)
  b.box(m.wall, x * 2, 0.3, len, 0, h + 0.15, mid)
  b.at(0, 0, z0, PI, () => wall(b, m, x * 2, h, [{ at: 0, w: 4, y1: 3.9 }], 6))
  for (const s of [-1, 1]) b.at(s * x, 0, mid, (-s * PI) / 2, () => wall(b, m, len, h, [], 6.2))
  b.at(0, 0, z1, 0, () => wall(b, m, x * 2, h, [{ at: 0, w: bayW * 2, y1: bayH }], 7))
  for (let i = 0; i <= 8; i++) {
    const z = z0 - 3.5 - i * 6.85
    for (const s of [-1, 1]) {
      b.box(m.dark, 1, h - 7, 1, s * (x - 0.5), 7 + (h - 7) / 2, z)
      b.box(m.dark, 7, 0.7, 0.8, s * (x - 3.4), h - 2.6, z, 0, 0, s * -0.72)
    }
    b.box(m.dark, x * 2, 1, 0.7, 0, h - 0.6, z)
    for (const lx of [-13, 0, 13]) b.box(m.light, 5.5, 0.08, 0.5, lx, h - 1.16, z)
  }
  for (const s of [-1, 1]) {
    b.box(m.floor, 2.4, 0.14, len - 4, s * (x - 1.9), 7.4, mid)
    for (const ry of [7.95, 8.5]) b.box(m.steel, 0.05, 0.05, len - 4, s * (x - 3.1), ry, mid)
    for (let z = z0 - 3; z > z1 + 2; z -= 2.5) b.box(m.steel, 0.05, 1.1, 0.05, s * (x - 3.1), 7.95, z)
    b.box(m.lightWarm, 0.1, 0.05, len - 5, s * (x - 3.1), 7.32, mid)
  }
  // Overhead crane
  b.box(m.paint, x * 2 - 4, 0.9, 1.2, 0, h - 3.4, -52)
  b.box(m.dark, 2.6, 1.1, 2, 5, h - 4.2, -52)
  for (const s of [-0.5, 0.5]) b.add(m.steel, new CylinderGeometry(0.03, 0.03, 3.4, 6), 5 + s, h - 6.4, -52)
  b.box(m.paint, 1.5, 0.5, 0.5, 5, h - 8.2, -52)
  // Bay frame
  for (const s of [-1, 1]) {
    b.box(m.dark, 1.2, bayH, 1.6, s * (bayW + 0.4), bayH / 2, z1)
    b.box(m.lightBlue, 0.1, bayH - 0.6, 0.1, s * (bayW - 0.22), bayH / 2, z1 + 0.82)
  }
  b.box(m.dark, bayW * 2 + 2, 1.2, 1.6, 0, bayH + 0.4, z1)
  b.box(m.lightBlue, bayW * 2 - 0.6, 0.1, 0.1, 0, bayH - 0.24, z1 + 0.82)
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) b.box(m.lightWarm, 0.3, 0.03, 0.3, s * 8.9, 0.02, z0 - 9 - i * 4.4)
  b.add(lit(deckMarking(), 0.55), new PlaneGeometry(17, 34), 0, 0.016, -70, -PI / 2)
  for (const p of projectBays)
    b.at(p.x, 0, p.z, (-p.side * PI) / 2, () => {
      for (const s of [-1, 1]) {
        b.box(m.dark, 0.5, 6, 1.7, s * 3.95, 3, 0.85)
        b.box(m.paint, 0.54, 0.5, 1.74, s * 3.95, 0.9, 0.85)
        b.box(m.lightDim, 0.05, 5.2, 0.05, s * 3.68, 3, 1.66)
      }
      b.box(m.dark, 8.4, 0.5, 1.7, 0, 6.1, 0.85)
      b.box(m.light, 6.6, 0.05, 0.4, 0, 5.83, 1.1)
      b.box(m.black, 6.5, 4.15, 0.16, 0, 3.4, 0.42)
      b.box(m.dark, 7.4, 0.9, 1, 0, 0.45, 0.6)
    })
  const r = seeded(4)
  for (const [cx, cz] of [[-17, -33], [-14.6, -33.2], [-19.4, -33], [19.6, -33], [17.4, -33.2]]) {
    b.box(m.hullDark, 2, 1.6, 1.8, cx, 0.8, cz)
    if (r() > 0.4) b.box(m.hull, 1.7, 1.2, 1.6, cx + 0.1, 2.2, cz)
    b.box(m.paint, 2.04, 0.14, 1.84, cx, 1.2, cz)
  }
  b.at(8, 0, -33.6, PI, () => desk(b, m))
}

function lab(b: Batch, m: Materials) {
  const { x0, x1, z, h } = LAB
  const mid = (x0 + x1) / 2
  const len = x1 - x0
  b.box(m.floor, len, 0.2, z * 2, mid, -0.1, 0)
  b.box(m.wall, len, 0.2, z * 2, mid, h + 0.1, 0)
  b.at(x0, 0, 0, PI / 2, () => wall(b, m, z * 2, h, [{ at: 0, w: 4, y1: 3.9 }], 4, m.lightBlue))
  b.at(x1, 0, 0, -PI / 2, () => wall(b, m, z * 2, h, [{ at: 0, w: 16, y0: 0.9, y1: 5.4 }], 4, m.lightBlue))
  for (const s of [-1, 1]) b.at(mid, 0, s * z, s > 0 ? PI : 0, () => wall(b, m, len, h, [], 4.2, m.lightBlue))
  for (let i = 0; i < 4; i++) {
    const x = x0 + 4 + i * 6.6
    b.box(m.dark, 0.6, 0.6, z * 2, x, h - 0.3, 0)
    for (const s of [-1, 1]) b.box(m.light, 3.4, 0.06, 1.1, x + 3.3 - (i === 3 ? 1.4 : 0), h - 0.06, s * 6.4)
  }
  for (const s of skillStands)
    b.at(s.x, 0, s.side * 9.2, s.side > 0 ? PI : 0, () => {
      b.box(m.dark, 2.8, 0.9, 0.9, 0, 0.45, 0)
      b.box(m.steel, 3, 0.07, 1.05, 0, 0.94, 0)
      b.box(m.black, 2.2, 0.05, 0.5, 0, 1.06, 0.2, 0.5)
      b.box(m.lightBlue, 2.6, 0.03, 0.03, 0, 0.86, 0.47)
      for (const k of [-1.1, 1.1]) b.add(m.steel, new CylinderGeometry(0.12, 0.15, 0.5, 16), k, 1.2, -0.2)
    })
  b.add(m.dark, new CylinderGeometry(2.1, 2.4, 0.7, 40), 44, 0.35, 0)
  b.add(m.lightBlue, new TorusGeometry(2.02, 0.03, 6, 64), 44, 0.72, 0, PI / 2)
  b.add(m.dark, new CylinderGeometry(1.5, 0.9, 1, 40), 44, h - 0.6, 0)
  b.add(m.lightBlue, new CylinderGeometry(0.8, 0.8, 0.06, 32), 44, h - 1.14, 0)
}

function archive(b: Batch, m: Materials) {
  const { x0, x1, z, h } = ARCHIVE
  const mid = (x0 + x1) / 2
  const len = x0 - x1
  b.box(m.floor, len, 0.2, z * 2, mid, -0.1, 0)
  b.box(m.wall, len, 0.2, z * 2, mid, h + 0.1, 0)
  b.at(x0, 0, 0, -PI / 2, () => wall(b, m, z * 2, h, [{ at: 0, w: 4, y1: 3.9 }], 4, m.lightWarm))
  b.at(x1, 0, 0, PI / 2, () => wall(b, m, z * 2, h, [], 5.5, m.lightWarm))
  b.at(mid, 0, -z, 0, () => wall(b, m, len, h, [], 5.2, m.lightWarm))
  b.at(mid, 0, z, PI, () => wall(b, m, len, h, [-9, 0, 9].map((at) => ({ at, w: 5, y0: 0.9, y1: 5.6 })), 5, m.lightWarm))
  for (let i = 0; i < 5; i++) {
    b.box(m.dark, 0.7, 0.8, z * 2, x1 + 3 + i * 6, h - 0.4, 0)
    b.box(m.lightWarm, 0.12, 0.05, z * 2 - 3, x1 + 3 + i * 6, h - 0.83, 0)
  }
  b.box(m.rubber, len - 4, 0.02, 4, mid, 0.01, 0)
  for (const s of [-1, 1]) b.box(m.lightWarm, len - 4, 0.025, 0.04, mid, 0.012, s * 2)
  for (const c of certificateStands)
    b.at(c.x, 0, c.z, 0, () => {
      b.box(m.dark, 3.7, 2.8, 0.14, 0, 2.5, 0.32)
      b.box(m.gold, 3.5, 2.6, 0.04, 0, 2.5, 0.39)
      b.box(m.lightWarm, 2.6, 0.05, 0.12, 0, 4.2, 0.75)
      b.box(m.dark, 0.08, 0.08, 0.8, 0, 4.26, 0.4)
    })
}

function comms(b: Batch, m: Materials) {
  const { z, r, h } = COMMS
  const n = 20
  const R = r + 0.15
  const chord = 2 * R * Math.tan(PI / n)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2
    if (i === n / 2) continue
    const open = i <= 4 || i >= n - 4
    b.at(Math.sin(a) * R, 0, z + Math.cos(a) * R, a + PI, () => {
      wall(b, m, chord, h, open ? [{ at: 0, w: chord - 0.3, y0: 0.7, y1: 6.6 }] : [], 4, m.lightBlue)
      b.box(m.dark, 0.36, h, 0.5, chord / 2, h / 2, 0.1)
    })
  }
  b.at(0, 0, z - R, 0, () => b.box(m.wall, chord + 0.4, h - 3.9, 0.4, 0, (h + 3.9) / 2, -0.2))
  b.add(m.floor, metricDisc(R + 0.2, 4), 0, 0, z, -PI / 2)
  b.add(m.wallIn, cone(R + 0.1, h, 1.2, h + 1.6), 0, 0, z)
  b.add(m.dark, new CylinderGeometry(1.3, 1.6, 0.8, 32), 0, h + 1.2, z)
  for (const q of [4, 8]) b.add(m.lightBlue, new TorusGeometry(q, 0.04, 6, 80), 0, h + (R - q) * 0.145 - 0.15, z, PI / 2)
  b.add(m.dark, new CylinderGeometry(1.5, 1.75, 0.8, 40), 0, 0.4, z)
  b.add(m.lightBlue, new TorusGeometry(1.44, 0.025, 6, 64), 0, 0.82, z, PI / 2)
  for (const q of [2.6, 9.8]) b.add(m.lightDim, new RingGeometry(q, q + 0.05, 96), 0, 0.012, z, -PI / 2)
  b.at(-6.4, 0, 44, 2.3, () => desk(b, m))
  b.at(6.4, 0, 44, -2.3, () => desk(b, m))
}

export function buildInterior(m: Materials) {
  const rooms = {} as Record<Room, Group>
  for (const [name, build] of Object.entries({ hub, hangar, lab, archive, comms })) {
    const b = new Batch(m.tiles)
    build(b, m)
    rooms[name as Room] = b.build()
  }

  const leaves: { id: (typeof doorPlans)[number]['id']; mesh: Group; s: number }[] = []
  for (const d of doorPlans) {
    const holder = new Group()
    holder.position.set(d.x, 0, d.z)
    holder.rotation.y = d.alongX ? 0 : PI / 2
    for (const s of [-1, 1]) {
      const b = new Batch(m.tiles)
      b.box(m.dark, 1.96, 3.7, 0.22, s * 0.98, 1.85, 0)
      b.box(m.wall, 1.5, 1.4, 0.28, s * 1.05, 2.6, 0)
      b.box(m.wall, 1.5, 1.1, 0.28, s * 1.05, 0.9, 0)
      b.box(m.paint, 1.9, 0.14, 0.27, s * 0.98, 1.7, 0)
      b.box(m.lightBlue, 0.04, 2.8, 0.3, s * 0.1, 1.85, 0)
      const mesh = b.build({ cast: true })
      holder.add(mesh)
      leaves.push({ id: d.id, mesh, s })
    }
    const frame = new Batch(m.tiles)
    for (const s of [-1, 1]) {
      frame.box(m.dark, 0.3, 3.8, 1, s * 1.85, 1.9, 0)
      frame.box(m.black, 0.06, 0.5, 0.34, s * 1.68, 1.35, 0.72)
      frame.box(m.lightBlue, 0.07, 0.06, 0.24, s * 1.68, 1.46, 0.72)
    }
    frame.box(m.dark, 4, 0.3, 1, 0, 3.75, 0)
    holder.add(frame.build())
    rooms.hub.add(holder)

    const label = new Mesh(new PlaneGeometry(3.4, 0.425), lit(sign(d.label), 1.2))
    const a = Math.atan2(d.x, d.z)
    label.position.set(Math.sin(a) * 14.7, 4.5, Math.cos(a) * 14.7)
    label.rotation.y = a + PI
    rooms.hub.add(label)
  }

  const field = new Mesh(new PlaneGeometry(HANGAR.bayW * 2, HANGAR.bayH), curtain())
  field.position.set(0, HANGAR.bayH / 2, HANGAR.z1)
  rooms.hangar.add(field)

  const group = new Group()
  group.add(...Object.values(rooms))
  return {
    group,
    rooms,
    update(dt: number) {
      for (const d of Object.values(doors)) d.open += clamp(d.want - d.open, -dt * 1.5, dt * 1.5)
      for (const l of leaves) {
        const e = doors[l.id].open
        l.mesh.position.x = l.s * 1.82 * e * e * (3 - 2 * e)
      }
    },
  }
}
