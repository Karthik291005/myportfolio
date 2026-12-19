import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type Material,
  type Texture,
} from 'three'
import { achievements, certifications, education, experience, leadership } from '../content/journey'
import { profile } from '../content/profile'
import { skillGroups } from '../content/skills'
import type { Panel, Zone } from '../state'
import type { Room } from './interior'
import {
  ARCHIVE,
  COMMS,
  achievementStands,
  certificateStands,
  doorPlans,
  doors,
  educationSites,
  experienceSites,
  projectBays,
  skillStands,
} from './layout'
import { beam, hologram, type Materials } from './materials'
import { clamp, damp, smooth } from './noise'
import { artwork, image, lit, screen, sign } from './screens'
import { MONO, SANS, drawing, wrapText } from './textures'

export interface Interactable {
  id: string
  zone: Zone
  at: Vector3
  range: number
  label: () => string
  panel?: Panel
  /** Used instead of a panel, for doors. */
  run?: () => void
}

const PI = Math.PI

export async function buildInstallations(m: Materials, rooms: Record<Room, Group>, planets: Record<'education' | 'experience', Group>) {
  const items: Interactable[] = []
  const faces: { o: Object3D; room: Group }[] = []
  const tags: { o: Mesh; at: Vector3 }[] = []
  const ticks: ((t: number, dt: number) => void)[] = []

  /** A floating name that turns to the visitor and fades in as they approach. */
  const tag = (parent: Group, text: string, x: number, y: number, z: number) => {
    const mesh = new Mesh(new PlaneGeometry(2.4, 0.3), lit(sign(text), 1.15))
    mesh.position.set(x, y, z)
    parent.add(mesh)
    faces.push({ o: mesh, room: parent })
    tags.push({ o: mesh, at: mesh.position })
  }
  const add = (id: string, zone: Zone, x: number, y: number, z: number, range: number, label: string, panel: Panel) =>
    items.push({ id, zone, at: new Vector3(x, y, z), range, label: () => label, panel })
  /** A projection that faces the visitor, standing in its own beam. */
  const project = (parent: Group, map: Texture, x: number, y: number, z: number, w: number, h: number, base: number, tint = 0x8fd0ff) => {
    const mesh = new Mesh(new PlaneGeometry(w, h), hologram(map, tint))
    mesh.position.set(x, y, z)
    const cone = new Mesh(new CylinderGeometry(w * 0.4, 0.5, y - h / 2 - base, 40, 1, true), beam(tint, 0.2))
    cone.position.set(x, base + (y - h / 2 - base) / 2, z)
    parent.add(mesh, cone)
    faces.push({ o: mesh, room: parent })
    ticks.push((t) => void (mesh.position.y = y + Math.sin(t * 0.8 + x) * 0.04))
    return mesh
  }

  for (const d of doorPlans)
    items.push({
      id: `door-${d.id}`,
      zone: 'station',
      at: new Vector3(d.x, 1.4, d.z),
      range: 3.6,
      label: () => `${doors[d.id].want ? 'Close' : 'Open'} door: ${d.label}`,
      run: () => void (doors[d.id].want = doors[d.id].want ? 0 : 1),
    })

  // ------------------------------------------------------------------ Hub
  project(rooms.hub, screen({ title: profile.name, size: 92, body: [profile.roles], text: 44, foot: profile.availability, h: 560 }), 0, 3.35, 0, 4.4, 2.4, 0.95)
  add('about', 'station', 0, 1.2, 0, 4.6, 'Open profile: About me', { kind: 'about' })
  tag(rooms.hub, 'Resume', 9.2, 2.15, -9.2)
  add('resume', 'station', 9.2, 1.2, -9.2, 3, 'Open resume', { kind: 'resume' })
  tag(rooms.hub, 'Navigation', -9.2, 2.15, -9.2)
  add('map', 'station', -9.2, 1.2, -9.2, 3, 'Open navigation map', { kind: 'map' })
  tag(rooms.hub, 'Help and controls', 9.2, 2.15, 9.2)
  add('help', 'station', 9.2, 1.2, 9.2, 3, 'Open help and controls', { kind: 'help' })
  profile.facts.forEach((f, i) => {
    const a = ((i * 6 + 1) / 24) * PI * 2
    const mesh = new Mesh(new PlaneGeometry(2.5, 1.56), lit(screen({ title: f.value, size: 170, body: [f.label], text: 78, w: 1024, h: 640, clear: false }), 0.9))
    mesh.position.set(Math.sin(a) * 14.72, 2.5, Math.cos(a) * 14.72)
    mesh.rotation.y = a + PI
    rooms.hub.add(mesh)
  })

  // --------------------------------------------------------------- Hangar
  const textures = await Promise.all(
    projectBays.map(({ project: p }) => (p.visual.kind === 'screenshot' ? image(`projects/${p.visual.file}-1200.webp`) : artwork(p.visual.art))),
  )
  const line = new LineBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.75 })
  const warm = new MeshBasicMaterial({ color: new Color(0xffb45c).multiplyScalar(1.25) })
  const cool = new MeshBasicMaterial({ color: new Color(0x6fbcff).multiplyScalar(1.1) })
  const instances = (geometry: BufferGeometry, material: Material, points: number[][]) => {
    const mesh = new InstancedMesh(geometry, material, points.length)
    points.forEach(([x, y, z], i) => mesh.setMatrixAt(i, new Matrix4().makeTranslation(x, y, z)))
    return mesh
  }

  projectBays.forEach((bay, i) => {
    const p = bay.project
    const holder = new Group()
    holder.position.set(bay.x, 0, bay.z)
    holder.rotation.y = (-bay.side * PI) / 2
    const display = new Mesh(new PlaneGeometry(6.2, 3.875), lit(textures[i], 0.86))
    display.position.set(0, 3.4, 0.52)
    const title = new Mesh(new PlaneGeometry(6.4, 0.5), lit(sign(p.title, 1638, 128, 74), 1.2))
    title.position.set(0, 6.1, 1.72)
    const note = new Mesh(new PlaneGeometry(6.2, 0.3), lit(sign(`${p.category} · ${p.date} · ${p.visual.kind === 'screenshot' ? 'Screenshot of the live site' : 'Concept artwork'}`, 2116, 102, 52), 0.85))
    note.position.set(0, 1.1, 1.12)
    holder.add(display, title, note)

    const stand = new Group()
    stand.position.set(0, 0, 5.8)
    const plinth = new Mesh(new CylinderGeometry(1.15, 1.35, 0.75, 32), m.dark)
    plinth.position.y = 0.375
    plinth.castShadow = plinth.receiveShadow = true
    const rim = new Mesh(new TorusGeometry(1.12, 0.025, 6, 48), m.lightBlue)
    rim.rotation.x = PI / 2
    rim.position.y = 0.76
    const cone = new Mesh(new CylinderGeometry(1.25, 0.9, 1.9, 40, 1, true), beam(0x8fd0ff, 0.16))
    cone.position.y = 1.7
    stand.add(plinth, rim, cone)
    const model = new Group()
    model.position.y = 1.75
    stand.add(model)
    holder.add(stand)
    rooms.hangar.add(holder)

    if (p.visual.kind === 'artwork' && p.visual.art === 'chat') {
      // Messages travel between two clients.
      for (const s of [-1, 1]) {
        const body = new Mesh(new BoxGeometry(0.46, 0.86, 0.05), m.black)
        const face = new Mesh(new PlaneGeometry(0.4, 0.78), cool)
        face.position.z = 0.027
        body.position.x = s * 0.7
        body.rotation.y = -s * 0.5
        body.add(face)
        model.add(body)
      }
      const bits = [0, 1, 2, 3].map((k) => {
        const bit = new Mesh(new BoxGeometry(0.11, 0.075, 0.02), k % 2 ? warm : cool)
        model.add(bit)
        return bit
      })
      ticks.push((t) =>
        bits.forEach((bit, k) => {
          const u = (t * 0.32 + k * 0.25) % 1
          const s = k % 2 ? 1 : -1
          bit.position.set(s * (0.55 - u * 1.1), 0.12 + Math.sin(u * PI) * 0.42 - k * 0.07, 0.06)
        }),
      )
    } else if (p.visual.kind === 'artwork' && p.visual.art === 'crystal') {
      // The cubic ZrO₂ cell: 14 metal sites and 8 oxygen sites.
      const metal: number[][] = []
      const oxygen: number[][] = []
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
        metal.push([x * 0.56, y * 0.56, z * 0.56])
        oxygen.push([x * 0.28, y * 0.28, z * 0.28])
      }
      for (const s of [-1, 1]) metal.push([s * 0.56, 0, 0], [0, s * 0.56, 0], [0, 0, s * 0.56])
      const bonds = oxygen.flatMap((o) => metal.filter((q) => Math.hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) < 0.5).flatMap((q) => [...o, ...q]))
      const g = new BufferGeometry()
      g.setAttribute('position', new Float32BufferAttribute(bonds, 3))
      model.add(instances(new SphereGeometry(0.085, 20, 14), m.steel, metal), instances(new SphereGeometry(0.06, 16, 12), m.gold, oxygen), new LineSegments(g, line))
      ticks.push((t) => void (model.rotation.y = t * 0.3))
    } else if (p.visual.kind === 'artwork') {
      // A car that serves its stops in SCAN order: up, then down.
      const g = new BufferGeometry()
      const v: number[] = []
      for (let f = 0; f <= 11; f++) {
        const y = -0.72 + f * 0.135
        for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
          v.push(a * 0.22, y, b * 0.22, c * 0.22, y, d * 0.22)
          if (f === 0) v.push(a * 0.22, y, b * 0.22, a * 0.22, y + 1.485, b * 0.22)
        }
      }
      g.setAttribute('position', new Float32BufferAttribute(v, 3))
      const car = new Mesh(new BoxGeometry(0.36, 0.12, 0.36), warm)
      model.add(new LineSegments(g, line), car)
      const stops = [0, 3, 7, 10, 6, 2, 0]
      ticks.push((t) => {
        const u = (t * 0.45) % (stops.length - 1)
        const k = Math.floor(u)
        car.position.y = -0.65 + (stops[k] + (stops[k + 1] - stops[k]) * smooth(0, 0.75, u - k)) * 0.135
        model.rotation.y = Math.sin(t * 0.2) * 0.5
      })
    } else {
      // Web projects float as a stack of browser windows.
      for (let k = 0; k < 3; k++) {
        const pane = new Mesh(new BoxGeometry(1.5, 0.94, 0.02), m.black)
        const face = new Mesh(new PlaneGeometry(1.44, 0.9), k === 0 ? lit(textures[i], 0.9) : hologram(textures[i], 0x8fd0ff, 0.3 - k * 0.08))
        face.position.z = 0.016
        if (k === 0) model.add(pane)
        else face.position.set(k * 0.13, k * 0.12, -k * 0.22)
        model.add(face)
      }
      const back = new Mesh(new PlaneGeometry(1.44, 0.9), lit(textures[i], 0.5))
      back.rotation.y = PI
      back.position.z = -0.016
      model.add(back)
      ticks.push((t) => void (model.rotation.y = Math.sin(t * 0.35 + i) * 0.45))
    }
    add(`project-${p.id}`, 'station', bay.stand.x, 1.5, bay.stand.z, 4.2, `Inspect project: ${p.title}`, { kind: 'project', id: p.id })
  })
  tag(rooms.hangar, 'Project index', 8, 2.15, -33.6)
  add('projects', 'station', 8, 1.2, -33.6, 3, 'Search all projects', { kind: 'projects' })

  // ------------------------------------------------------------------ Lab
  skillGroups.forEach((group, i) => {
    const s = skillStands[i]
    const map = screen({ kicker: 'Skills', title: group.name, size: 84, body: [group.skills.join('  ·  ')], text: 48, clear: false, w: 1024, h: 640, accent: '#6fbcff' })
    const mesh = new Mesh(new PlaneGeometry(5.6, 3.5), lit(map, 0.95))
    mesh.position.set(s.x, 3.5, s.side * 12.6)
    mesh.rotation.y = s.side > 0 ? PI : 0
    const frame = new Mesh(new BoxGeometry(5.8, 3.7, 0.12), m.black)
    frame.position.set(s.x, 3.5, s.side * 12.68)
    rooms.lab.add(frame, mesh)
    add(`skills-${i}`, 'station', s.x, 1.2, s.side * 9, 3, `Open skills: ${group.name}`, { kind: 'skills', index: i })
  })
  const core = new Group()
  core.position.set(44, 3.3, 0)
  const rings = [1.5, 1.2, 0.92].map((r, i) => {
    const o = new Group()
    o.add(new Mesh(new TorusGeometry(r, 0.055, 10, 72), m.steel))
    for (const s of [-1, 1]) {
      const node = new Mesh(new BoxGeometry(0.22, 0.16, 0.16), i % 2 ? m.paint : m.dark)
      node.position.x = s * r
      o.add(node)
    }
    core.add(o)
    return o
  })
  const heart = new Mesh(new IcosahedronGeometry(0.5, 1), new MeshBasicMaterial({ color: new Color(0x79c6ff).multiplyScalar(1.2), wireframe: true }))
  core.add(heart, new Mesh(new SphereGeometry(0.34, 24, 16), m.silver))
  rooms.lab.add(core)
  const shaft = new Mesh(new CylinderGeometry(0.7, 1.7, 5, 40, 1, true), beam(0x6fbcff, 0.14))
  shaft.position.set(44, 3.2, 0)
  rooms.lab.add(shaft)
  ticks.push((t) => {
    rings[0].rotation.set(t * 0.3, t * 0.16, 0)
    rings[1].rotation.set(0.6, t * -0.42, t * 0.2)
    rings[2].rotation.set(t * 0.5, 0.4, t * -0.36)
    heart.rotation.y = t * 0.5
  })

  // -------------------------------------------------------------- Archive
  certifications.forEach((c, i) => {
    const s = certificateStands[i]
    const map = screen({ kicker: 'Certification', title: c.name, size: 82, body: [c.issuer], text: 46, foot: c.date, w: 1024, h: 745, clear: false })
    const mesh = new Mesh(new PlaneGeometry(3.3, 2.4), lit(map, 0.95))
    mesh.position.set(s.x, 2.5, s.z + 0.42)
    rooms.archive.add(mesh)
    add(`certificate-${i}`, 'station', s.x, 1.5, s.z + 1, 3.2, `View certificate: ${c.name}`, { kind: 'certificate', index: i })
  })
  const lathe = (...p: number[]) => new LatheGeometry(Array.from({ length: p.length / 2 }, (_, i) => new Vector2(p[i * 2], p[i * 2 + 1])), 40)
  const trophies: (() => Object3D)[] = [
    () => {
      // A compass star on a ring for the national rank
      const g = new Group()
      g.add(new Mesh(new TorusGeometry(0.42, 0.05, 10, 48), m.gold))
      for (let k = 0; k < 8; k++) {
        const ray = new Mesh(new ConeGeometry(0.07, k % 2 ? 0.34 : 0.56, 4), m.gold)
        const a = (k * PI) / 4
        ray.position.set(Math.sin(a) * 0.22, Math.cos(a) * 0.22, 0)
        ray.rotation.z = -a
        g.add(ray)
      }
      return g
    },
    () => {
      const g = new Group()
      g.add(new Mesh(lathe(0.001, -0.5, 0.3, -0.5, 0.28, -0.42, 0.07, -0.34, 0.06, -0.1, 0.2, 0.02, 0.36, 0.22, 0.4, 0.52, 0.36, 0.52, 0.3, 0.24, 0.001, 0.08), m.gold))
      for (const s of [-1, 1]) {
        const handle = new Mesh(new TorusGeometry(0.16, 0.03, 8, 24), m.gold)
        handle.position.set(s * 0.42, 0.28, 0)
        g.add(handle)
      }
      return g
    },
    () => {
      // Interlocking gears for the hackathon
      const g = new Group()
      for (const [x, y, r, n] of [[-0.16, -0.08, 0.36, 12], [0.34, 0.24, 0.22, 8]]) {
        const gear = new Group()
        const wheel = new Mesh(new CylinderGeometry(r, r, 0.12, 40), m.silver)
        wheel.rotation.x = PI / 2
        gear.add(wheel)
        for (let k = 0; k < n; k++) {
          const tooth = new Mesh(new BoxGeometry(0.08, 0.12, 0.12), m.silver)
          const a = (k / n) * PI * 2
          tooth.position.set(Math.sin(a) * (r + 0.04), Math.cos(a) * (r + 0.04), 0)
          tooth.rotation.z = -a
          gear.add(tooth)
        }
        gear.position.set(x, y, 0)
        g.add(gear)
        ticks.push((t) => void (gear.rotation.z = (t * 3) / n * (n === 12 ? 1 : -1)))
      }
      return g
    },
    () => {
      // A quill for the literary club award
      const g = new Group()
      const blade = new Mesh(new SphereGeometry(0.5, 24, 16), m.gold)
      blade.scale.set(0.26, 1, 0.05)
      blade.position.y = 0.16
      const stem = new Mesh(new CylinderGeometry(0.018, 0.03, 1.2, 10), m.silver)
      stem.position.y = -0.08
      g.add(blade, stem)
      g.rotation.z = -0.35
      return g
    },
  ]
  achievements.forEach((a, i) => {
    const s = achievementStands[i]
    const plinth = new Mesh(new CylinderGeometry(0.62, 0.78, 1.15, 8), m.dark)
    plinth.position.set(s.x, 0.575, s.z)
    const rim = new Mesh(new TorusGeometry(0.6, 0.02, 6, 40), m.lightWarm)
    rim.rotation.x = PI / 2
    rim.position.set(s.x, 1.16, s.z)
    const spin = new Group()
    spin.position.set(s.x, 1.98, s.z)
    spin.add(trophies[i]())
    for (const o of [plinth, spin]) o.traverse((q) => void (q.castShadow = true))
    const glow = new Mesh(new CylinderGeometry(0.75, 0.5, 1.6, 32, 1, true), beam(0xffc987, 0.2))
    glow.position.set(s.x, 1.98, s.z)
    rooms.archive.add(plinth, rim, spin, glow)
    ticks.push((t) => void (spin.rotation.y = t * 0.4 + i))
    const map = screen({ title: a.title, size: 54, body: [a.detail], text: 40, w: 1024, h: 330 })
    const card = new Mesh(new PlaneGeometry(2.5, 0.8), hologram(map, 0xffc987))
    card.position.set(s.x, 3.25, s.z)
    rooms.archive.add(card)
    faces.push({ o: card, room: rooms.archive })
    add(`achievement-${i}`, 'station', s.x, 1.5, s.z, 3, `View achievements: ${a.title}`, { kind: 'achievements' })
  })
  const roll = drawing(2048, 1024, (c) => {
    c.fillStyle = '#0d1420'
    c.fillRect(0, 0, 2048, 1024)
    c.fillStyle = '#f3f8ff'
    c.font = `600 92px ${SANS}`
    c.fillText('Leadership', 80, 150)
    leadership.forEach((group, k) => {
      const x = k ? 1000 : 80
      c.font = `500 36px ${MONO}`
      c.fillStyle = '#ffb45c'
      c.fillText(group.heading, x, 250)
      group.roles.forEach((r, j) => {
        const y = 330 + j * 138
        c.font = `600 44px ${SANS}`
        c.fillStyle = '#f3f8ff'
        wrapText(c, `${r.role}, ${r.body}`, x, y, 960, 50, 1)
        c.font = `500 32px ${SANS}`
        c.fillStyle = '#b9cbe0'
        c.fillText(r.dates, x, y + 48)
      })
    })
  })
  const wall = new Mesh(new PlaneGeometry(11, 5.5), lit(roll, 0.95))
  wall.position.set(ARCHIVE.x1 + 0.5, 3.6, 0)
  wall.rotation.y = PI / 2
  rooms.archive.add(wall)
  add('leadership', 'station', ARCHIVE.x1 + 2, 1.5, 0, 4.5, 'Open leadership record', { kind: 'leadership' })

  // ---------------------------------------------------------------- Comms
  const globe = new Group()
  globe.position.set(0, 2.5, COMMS.z)
  const net = new Mesh(new IcosahedronGeometry(1.05, 4), new MeshBasicMaterial({ color: 0x3f95da, wireframe: true, transparent: true, opacity: 0.32 }))
  globe.add(net)
  const orbits = [0, 1, 2].map((k) => {
    const o = new Group()
    o.rotation.set(0.6 + k, k * 1.3, 0)
    const path = new Mesh(new TorusGeometry(1.32 + k * 0.12, 0.006, 4, 90), cool)
    const craft = new Mesh(new BoxGeometry(0.09, 0.05, 0.05), warm)
    craft.position.x = 1.32 + k * 0.12
    const spin = new Group()
    spin.add(craft)
    o.add(path, spin)
    globe.add(o)
    return spin
  })
  ticks.push((t) => {
    net.rotation.y = t * 0.12
    orbits.forEach((o, k) => (o.rotation.z = t * (0.5 + k * 0.17)))
  })
  rooms.comms.add(globe)
  const glow = new Mesh(new CylinderGeometry(1.2, 1, 1.4, 40, 1, true), beam(0x6fbcff, 0.2))
  glow.position.set(0, 1.5, COMMS.z)
  rooms.comms.add(glow)
  tag(rooms.comms, 'Contact', -6.4, 2.15, 44)
  add('contact', 'station', -6.4, 1.2, 44, 3.2, 'Open contact channel', { kind: 'contact' })
  tag(rooms.comms, 'Work with me', 6.4, 2.15, 44)
  add('services', 'station', 6.4, 1.2, 44, 3.2, 'Open services: Work with me', { kind: 'services' })

  // -------------------------------------------------------------- Planets
  education.forEach((e, i) => {
    const s = educationSites[i]
    const map = screen({ kicker: e.year, title: e.title, size: 66, body: [e.place], text: 42, foot: [e.score, e.note].filter(Boolean).join('  ·  '), accent: '#ffc987' })
    project(planets.education, map, s.x, 3.9, s.z - 2, 5, 3.1, 1.4, 0xffc987)
    add(`education-${i}`, 'education', s.x, 1.8, s.z + 0.6, 5.2, `Open record: ${e.title}`, { kind: 'education', index: i })
  })
  experience.forEach((e, i) => {
    const s = experienceSites[i]
    const map = screen({ kicker: e.meta, title: `${e.role}, ${e.org}`, size: 62, body: [e.note || e.points[0]], text: 40, accent: '#6fbcff' })
    project(planets.experience, map, s.x, 3.6, s.z, 5, 3.1, 1.1)
    add(`experience-${i}`, 'experience', s.x, 1.6, s.z + 1.4, 5.2, `Open record: ${e.role}, ${e.org}`, { kind: 'experience', index: i })
  })

  const q = new Quaternion()
  const flat = new Vector3()
  return {
    items,
    update(t: number, dt: number, eye: Vector3) {
      for (const tick of ticks) tick(t, dt)
      for (const f of faces) {
        if (!f.room.visible) continue
        flat.set(eye.x - f.o.position.x, 0, eye.z - f.o.position.z)
        q.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(flat.x, flat.z))
        f.o.quaternion.slerp(q, damp(6, dt))
      }
      for (const g of tags) (g.o.material as MeshBasicMaterial).opacity = clamp(1.6 - g.at.distanceTo(eye) / 11)
    },
  }
}
