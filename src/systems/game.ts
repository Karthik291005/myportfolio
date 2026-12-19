import gsap from 'gsap'
import {
  Group,
  HalfFloatType,
  Matrix4,
  NoToneMapping,
  Object3D,
  Quaternion,
  ShaderMaterial,
  Vector3,
  WebGLRenderTarget,
  type Mesh,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three'
import { loadExplorer } from '../explorer/character'
import { getState, openPanel, reducedMotion, say, setState, type Mode, type Zone } from '../state'
import { buildRover, buildShip } from '../vehicles/models'
import { confine, inside, pushOut, type Blocker } from '../world/collision'
import { RING, buildExterior } from '../world/exterior'
import { buildInstallations, type Interactable } from '../world/installations'
import { buildInterior } from '../world/interior'
import { COMMS, HANGAR, LAB, ROVER_START, SHIP_DOCK, SPACE, doorPlans, doors, hulls, stationAreas, stationBlockers } from '../world/layout'
import { clock, makeMaterials } from '../world/materials'
import { clamp, damp, mix, smooth } from '../world/noise'
import { WATER_LEVEL, buildPlanet, groundHeight } from '../world/planets'
import { image } from '../world/screens'
import { buildSpace, makeSkyBake } from '../world/space'
import { attachInput, endFrame, input, readInput, releaseKeys } from './input'
import { INTRO_LENGTH, introPose } from './intro'
import { createLighting, makeReflections, groundSun, type Place } from './lighting'
import { createProps } from './props'

export type Destination = 'hub' | 'hangar' | 'lab' | 'archive' | 'comms' | 'ship' | 'education' | 'experience' | `project-${string}`
type Planet = 'education' | 'experience'

const UP = new Vector3(0, 1, 0)
const PAD_HEIGHT = 0.56 + 1.55
const BAY = new Vector3(0, 6, -108)
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const isPlanet = (z: Zone): z is Planet => z !== 'station'
const wait = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000))

const spots: Record<'hub' | 'hangar' | 'lab' | 'archive' | 'comms', { x: number; z: number; heading: number }> = {
  hub: { x: 0, z: -6.6, heading: Math.PI },
  hangar: { x: 0, z: -35, heading: 0 },
  lab: { x: 32.5, z: 0, heading: -Math.PI / 2 },
  archive: { x: -32.5, z: 0, heading: Math.PI / 2 },
  comms: { x: 0, z: COMMS.z - 8, heading: Math.PI },
}

export interface Game {
  update(dt: number): void
  interact(): void
  toggleView(): void
  jump(): void
  travel(to: Destination): void
  /** Boards the ship and flies there by itself. */
  flyTo(to: Zone): void
  startIntro(): void
  skipIntro(): void
  dispose(): void
  debug: Record<string, unknown>
}

export async function createGame(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, report: (p: number) => void): Promise<Game> {
  const { quality } = getState()
  const rich = quality === 'high'
  const low = quality === 'low'
  const breath = async (p: number) => {
    report(p)
    await new Promise((r) => setTimeout(r, 16))
  }

  // ----------------------------------------------------------- Building
  await document.fonts.ready
  await Promise.all(['600 60px "Plus Jakarta Sans Variable"', '500 26px "JetBrains Mono Variable"'].map((f) => document.fonts.load(f).catch(() => [])))
  await breath(0.05)
  // The graphics driver compiles these while the textures are painted.
  const bakeSky = makeSkyBake(gl, low ? 512 : 1024)
  const bakeReflections = makeReflections(gl)
  const m = makeMaterials(low ? 512 : 1024)
  await breath(0.22)
  const interior = buildInterior(m)
  await breath(0.34)
  const exterior = buildExterior(m)
  await breath(0.42)
  const [day, data] = await Promise.all([image('earth-day.webp'), image('earth-data.webp')])
  data.colorSpace = ''
  scene.background = await bakeSky()
  scene.backgroundIntensity = 1
  const space = buildSpace(m, day, data, !low)
  await breath(0.52)
  const detail = rich ? { grid: 260, grass: 26000, rocks: 480, dust: 900 } : low ? { grid: 130, grass: 5000, rocks: 160, dust: 220 } : { grid: 200, grass: 14000, rocks: 320, dust: 600 }
  const worlds = {
    education: buildPlanet('education', m, groundSun.education, detail),
    experience: buildPlanet('experience', m, groundSun.experience, detail),
  }
  await breath(0.7)
  const things = await buildInstallations(m, interior.rooms, { education: worlds.education.group, experience: worlds.experience.group })
  const lighting = createLighting(scene, quality, await bakeReflections())
  const ship = buildShip(m)
  const explorer = await loadExplorer(m)
  const rovers = { education: buildRover(m), experience: buildRover(m) }
  const props = createProps(m)
  await breath(0.82)

  const station = new Group()
  station.add(interior.group, exterior.group, space.group, props.group)
  scene.add(station, space.sky, ship.group, explorer.root, worlds.education.group, worlds.experience.group)
  for (const z of ['education', 'experience'] as const) worlds[z].group.add(rovers[z].group)

  // Custom shaders follow the same output path as the built-in materials.
  scene.traverse((o) => {
    const material = (o as Mesh).material
    if (material instanceof ShaderMaterial && !material.fragmentShader.includes('tonemapping_fragment')) {
      const at = material.fragmentShader.lastIndexOf('}')
      const body = material.fragmentShader.slice(0, at).replace('#include <colorspace_fragment>', '')
      material.fragmentShader = `${body}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`
    }
  })

  // --------------------------------------------------------------- State
  const pos = new Vector3(spots.hub.x, 0, spots.hub.z)
  const velocity = new Vector3()
  let heading = spots.hub.heading
  let yaw = heading
  let pitch = -0.08
  let vy = 0
  let reach = 0
  let speed = 0
  let mode: Mode = 'cinematic'
  let zone: Zone = 'station'
  let busy = false
  const craft = { pos: new Vector3(SHIP_DOCK.x, SHIP_DOCK.y, SHIP_DOCK.z), yaw: 0, pitch: 0, roll: 0, speed: 0, strafe: 0, lift: 0, parked: true, zone: 'station' as Zone, thrust: 0 }
  const drive = {
    education: { x: ROVER_START.x, z: ROVER_START.z, heading: 0.3, speed: 0, steer: 0 },
    experience: { x: ROVER_START.x, z: ROVER_START.z, heading: 0.1, speed: 0, steer: 0 },
  }
  let autopilot: { to: Zone; left: boolean } | null = null
  let introTime = -1
  let near: Interactable | { label: () => string; run: () => void } | null = null
  const eye = new Vector3()
  const blend = { t: 1, length: 1, pos: new Vector3(), quat: new Quaternion() }
  const cam = { distance: 3.6, pos: new Vector3(), quat: new Quaternion() }
  const v = new Vector3()
  const w = new Vector3()
  const q = new Quaternion()
  const look = new Matrix4()
  const dummy = new Object3D()

  const ground = (x: number, z: number) => {
    if (!isPlanet(zone)) return 0
    // The pad and the site floors are raised.
    const d = Math.hypot(x, z)
    if (d < 11.2) return 0.56
    for (const s of zone === 'education' ? things.items.filter((i) => i.zone === 'education') : [])
      if (Math.hypot(x - s.at.x, z - (s.at.z - 0.6)) < 7.3) return 0.66
    return groundHeight(zone, x, z)
  }
  const ceiling = (x: number, z: number) => {
    if (inside([stationAreas[2]], x, z, 0)) return HANGAR.h - 1.4
    if (Math.hypot(x, z) < 13) return 6.2
    if (Math.hypot(x, z - COMMS.z) < 11) return 7.4
    if (x > LAB.x0) return 6
    if (x < -30) return 6.6
    return 3.3
  }
  const setMode = (next: Mode, seconds = 1.1) => {
    if (mode === next) return
    mode = next
    blend.pos.copy(camera.position)
    blend.quat.copy(camera.quaternion)
    blend.t = 0
    blend.length = seconds
    setState({ mode: next })
  }
  const setZone = (next: Zone) => {
    zone = next
    station.visible = space.sky.visible = !isPlanet(next)
    worlds.education.group.visible = next === 'education'
    worlds.experience.group.visible = next === 'experience'
    ship.group.visible = craft.zone === next
    setState({ zone: next })
  }

  // ----------------------------------------------------------- Transitions
  const cover = async (kind: 'black' | 'entry', swap: () => void) => {
    busy = true
    setState({ fade: kind })
    await wait(kind === 'entry' ? 0.95 : 0.42)
    swap()
    blend.t = 1
    await wait(0.12)
    setState({ fade: 'none' })
    busy = false
  }
  const placeShip = (at: Zone) => {
    craft.zone = at
    craft.parked = true
    craft.speed = craft.strafe = craft.lift = craft.pitch = craft.roll = craft.yaw = 0
    if (isPlanet(at)) craft.pos.set(0, PAD_HEIGHT, 0)
    else craft.pos.set(SHIP_DOCK.x, SHIP_DOCK.y, SHIP_DOCK.z)
  }
  const stand = (x: number, z: number, h: number) => {
    pos.set(x, 0, z)
    pos.y = ground(x, z)
    velocity.set(0, 0, 0)
    vy = 0
    heading = yaw = h
    pitch = -0.08
  }

  function board() {
    craft.parked = false
    setMode('ship', 1.4)
    gsap.to(craft.pos, { y: craft.pos.y + (isPlanet(craft.zone) ? 7 : 2.4), duration: 1.8, ease: 'power2.inOut' })
    say(getState().touch ? 'Stick forward to fly. Drag to steer.' : 'W to fly, mouse to steer, Shift to boost, Space and C for height.', 7)
  }
  function settle(x: number, y: number, z: number, then: () => void) {
    busy = true
    autopilot = null
    craft.speed = craft.strafe = craft.lift = 0
    craft.yaw = angle(craft.yaw)
    const distance = craft.pos.distanceTo(v.set(x, y, z))
    const t = clamp(distance / 22, 1.6, 4.2)
    const line = gsap.timeline({
      onComplete: () => {
        busy = false
        craft.parked = true
        then()
      },
    })
    line.to(craft.pos, { x, z, duration: t, ease: 'power2.inOut' }, 0)
    line.to(craft.pos, { y: y + 3, duration: t * 0.8, ease: 'power2.inOut' }, 0)
    line.to(craft, { yaw: 0, pitch: 0, roll: 0, duration: t * 0.9, ease: 'power2.inOut' }, 0)
    line.to(craft.pos, { y, duration: 1.3, ease: 'power1.inOut' }, t)
  }
  const disembark = () => {
    const planet = isPlanet(zone)
    stand(craft.pos.x + 4.8, craft.pos.z - 4.4, planet ? -0.12 : 2.6)
    setMode('walk', 1.4)
  }
  const dock = () => settle(SHIP_DOCK.x, SHIP_DOCK.y, SHIP_DOCK.z, disembark)
  const land = () => settle(0, PAD_HEIGHT, 0, disembark)

  const enterPlanet = (to: Planet) => {
    if (busy) return
    const auto = autopilot
    void cover('entry', () => {
      craft.zone = to
      setZone(to)
      craft.pos.set(12, 125, 260)
      craft.yaw = 0.04
      craft.pitch = -0.2
      craft.speed = 46
      autopilot = auto
    })
  }
  const leavePlanet = () => {
    if (busy || !isPlanet(zone)) return
    const from = SPACE[zone]
    const auto = autopilot
    void cover('entry', () => {
      craft.zone = 'station'
      setZone('station')
      v.set(-from.x, 20 - from.y, -160 - from.z).normalize()
      craft.pos.set(from.x, from.y, from.z).addScaledVector(v, from.r * 1.7)
      craft.yaw = Math.atan2(-v.x, -v.z)
      craft.pitch = Math.asin(v.y)
      craft.speed = 60
      autopilot = auto
    })
  }

  // ------------------------------------------------------------- Movement
  const forward = (a: number, out: Vector3) => out.set(-Math.sin(a), 0, -Math.cos(a))

  function walk(dt: number) {
    const planet = isPlanet(zone)
    const top = input.run ? 7 : 3.1
    const strength = Math.min(1, Math.hypot(input.x, input.y))
    w.set(input.x, 0, -input.y).applyAxisAngle(UP, yaw).multiplyScalar(top)
    velocity.x += (w.x - velocity.x) * damp(strength ? 9 : 12, dt)
    velocity.z += (w.z - velocity.z) * damp(strength ? 9 : 12, dt)
    const before = { x: pos.x, z: pos.z }
    pos.x += velocity.x * dt
    pos.z += velocity.z * dt

    if (planet) {
      pushOut(worlds[zone as Planet].blockers, pos, 0.34)
      pushOut([{ x: drive[zone as Planet].x, z: drive[zone as Planet].z, r: 1.7 }, ...shipBlockers()], pos, 0.34)
      const far = Math.hypot(pos.x, pos.z + 60)
      if (far > 330) {
        pos.x *= 330 / far
        pos.z = (pos.z + 60) * (330 / far) - 60
      }
      if (zone === 'education' && groundHeight('education', pos.x, pos.z) < WATER_LEVEL - 0.75) Object.assign(pos, before)
    } else {
      pushOut(stationBlockers, pos, 0.34)
      pushOut(shipBlockers(), pos, 0.34)
      props.push(pos, velocity)
      confine(stationAreas, pos, 0.42)
      if (pos.z < HANGAR.z1 - 1.2) {
        if (Math.abs(pos.x) < HANGAR.bayW - 0.5) {
          velocity.multiplyScalar(0.9)
          pos.y = Math.max(pos.y, 0.9)
          setMode('float', 0.5)
          say(getState().touch ? 'Zero gravity. Look where you want to drift.' : 'Zero gravity. W follows your view, Space and C move up and down.', 7)
          return
        }
        pos.z = HANGAR.z1 - 1.2
      }
    }
    const floor = ground(pos.x, pos.z)
    vy -= (planet ? 7 : 12) * dt
    pos.y += vy * dt
    if (pos.y <= floor || (vy <= 0 && pos.y - floor < 0.4 && Math.abs(vy) < 2.2)) {
      pos.y = pos.y < floor ? mix(pos.y, floor, damp(26, dt)) : floor
      if (floor - pos.y < 0.02) pos.y = floor
      vy = 0
    }
    speed = Math.hypot(pos.x - before.x, pos.z - before.z) / Math.max(dt, 1e-4)
    if (getState().view === 'first') heading = yaw
    else if (strength > 0.1) heading += angle(Math.atan2(-velocity.x, -velocity.z) - heading) * damp(11, dt)
  }
  const shipBlockers = (): Blocker[] =>
    craft.zone === zone && craft.parked ? [{ x: craft.pos.x, z: craft.pos.z, w: 1.7, d: 6.8 }, { x: craft.pos.x, z: craft.pos.z + 2.9, w: 6.9, d: 2.6 }] : []

  /** Keeps a sphere out of the station, leaving the hangar mouth open. */
  function keepOut(p: Vector3, r: number) {
    const inBay = Math.abs(p.x) < HANGAR.bayW - r * 0.6 && p.y > -1 && p.y < HANGAR.bayH - r * 0.4
    for (const [x0, y0, z0, x1, y1, z1] of hulls) {
      if (inBay && z0 === HANGAR.z1 + 1 && p.z < -40) continue
      const gaps = [p.x - (x0 - r), x1 + r - p.x, p.y - (y0 - r), y1 + r - p.y, p.z - (z0 - r), z1 + r - p.z]
      const least = Math.min(...gaps)
      if (least <= 0) continue
      const k = gaps.indexOf(least)
      if (k === 0) p.x -= least
      if (k === 1) p.x += least
      if (k === 2) p.y -= least
      if (k === 3) p.y += least
      if (k === 4) p.z -= least
      if (k === 5) p.z += least
    }
    const flat = Math.hypot(p.x, p.z) || 1
    const tube = Math.hypot(flat - RING.r, p.y - RING.y)
    if (tube < RING.tube + r) {
      const push = (RING.tube + r - tube) / Math.max(tube, 0.1)
      p.y += (p.y - RING.y) * push
      const out = (flat - RING.r) * push
      p.x += (p.x / flat) * out
      p.z += (p.z / flat) * out
    }
  }

  function float(dt: number) {
    w.set(input.x, 0, -input.y).applyEuler(dummy.rotation.set(pitch, yaw, 0, 'YXZ'))
    w.y += input.up
    velocity.addScaledVector(w, (input.run ? 15 : 7) * dt)
    velocity.multiplyScalar(Math.exp(-0.75 * dt)).clampLength(0, input.run ? 16 : 8)
    pos.addScaledVector(velocity, dt)
    // Guides the explorer over the sill when they head back inside.
    if (pos.z > -99 && velocity.z > 0.2 && Math.abs(pos.x) < HANGAR.bayW + 3 && pos.y > -5 && pos.y < HANGAR.bayH + 3) {
      pos.x += (clamp(pos.x, -HANGAR.bayW + 1.4, HANGAR.bayW - 1.4) - pos.x) * damp(5, dt)
      pos.y += (clamp(pos.y, 0.6, HANGAR.bayH - 2) - pos.y) * damp(5, dt)
    }
    keepOut(pos, 0.8)
    props.push(pos, velocity)
    v.copy(pos).sub(BAY)
    if (v.length() > 190) {
      pos.copy(BAY).addScaledVector(v, 190 / v.length())
      velocity.multiplyScalar(0.5)
      if (!getState().hint) say('That is the edge of the spacewalk zone. Take the ship to go further.')
    }
    speed = velocity.length()
    heading += angle(yaw - heading) * damp(4, dt)
    if (pos.z > HANGAR.z1 + 0.4 && Math.abs(pos.x) < HANGAR.bayW && pos.y < HANGAR.bayH) {
      setMode('walk', 0.5)
      pos.y = Math.max(0, pos.y)
      vy = 0
    }
  }

  function steerTo(target: Vector3, dt: number, rate = 1.1) {
    v.copy(target).sub(craft.pos)
    const flat = Math.hypot(v.x, v.z)
    const dy = angle(Math.atan2(-v.x, -v.z) - craft.yaw)
    craft.yaw += clamp(dy, -rate * dt, rate * dt)
    craft.pitch += clamp(Math.atan2(v.y, flat) - craft.pitch, -rate * 0.7 * dt, rate * 0.7 * dt)
    craft.roll += (clamp(dy * 0.9, -0.7, 0.7) - craft.roll) * damp(2.5, dt)
    return { distance: v.length(), off: Math.abs(dy) }
  }

  function flyAuto(dt: number) {
    const to = autopilot!.to
    let goal = 40
    if (zone === to) {
      if (isPlanet(to)) {
        const s = steerTo(w.set(0, 16, 24), dt, 0.8)
        goal = clamp(s.distance * 0.5, 14, 50)
        if (s.distance < 26) return land()
      } else {
        const s = steerTo(w.set(0, 6, -150), dt)
        goal = clamp(s.distance * 0.6, 14, 270) * smooth(1.4, 0.3, s.off)
        if (s.distance < 24) return dock()
      }
    } else if (isPlanet(zone)) {
      craft.pitch += (0.75 - craft.pitch) * damp(0.9, dt)
      goal = 90
    } else {
      if (!autopilot!.left && craft.pos.z > -125) {
        const s = steerTo(w.set(0, 6, -170), dt, 0.9)
        goal = craft.pos.z > -90 ? 13 : 40
        if (s.off > 0.5) goal = 4
      } else {
        autopilot!.left = true
        const p = SPACE[to as Planet]
        const s = steerTo(w.set(p.x, p.y, p.z), dt, 0.9)
        goal = mix(34, 270, smooth(0.7, 0.1, s.off))
      }
    }
    craft.speed += (goal - craft.speed) * damp(1.3, dt)
  }

  function fly(dt: number) {
    if (busy) return
    const planet = isPlanet(zone)
    const touched = Math.abs(input.x) + Math.abs(input.y) + Math.abs(input.up) > 0.2
    if (autopilot && touched) {
      autopilot = null
      say('Autopilot off. You have control.')
    }
    if (autopilot) flyAuto(dt)
    else {
      const turn = -input.lookX * 0.0021 - input.x * dt * 0.95
      craft.yaw += turn
      craft.pitch = clamp(craft.pitch - input.lookY * 0.0019, -1.2, 1.2)
      craft.roll += (clamp((turn / Math.max(dt, 1e-3)) * 0.5, -0.85, 0.85) - craft.roll) * damp(4, dt)
      const cruise = planet ? (input.run ? 85 : 34) : input.run ? 270 : 46
      const goal = input.y > 0 ? cruise * input.y : input.y * 14
      craft.speed += (goal - craft.speed) * damp(input.y ? 1.4 : 0.9, dt)
      craft.lift += (input.up * 15 - craft.lift) * damp(3, dt)
    }
    if (busy) return
    dummy.rotation.set(craft.pitch, craft.yaw, 0, 'YXZ')
    v.set(0, 0, -1).applyEuler(dummy.rotation)
    craft.pos.addScaledVector(v, craft.speed * dt)
    craft.pos.y += craft.lift * dt
    craft.thrust += (clamp(Math.abs(craft.speed) / 120 + (input.y > 0 || autopilot ? 0.35 : 0.1)) - craft.thrust) * damp(5, dt)

    if (planet) {
      const floor = Math.max(groundHeight(zone as Planet, craft.pos.x, craft.pos.z), zone === 'education' ? WATER_LEVEL : -99) + 4
      if (craft.pos.y < floor) {
        craft.pos.y = floor
        craft.pitch = Math.max(craft.pitch, 0)
      }
      const far = Math.hypot(craft.pos.x, craft.pos.z)
      if (far > 620) {
        craft.pos.x *= 620 / far
        craft.pos.z *= 620 / far
        if (!getState().hint) say('Turn back towards the landing pad, or climb to leave the planet.')
      }
      if (craft.pos.y > 210) leavePlanet()
      return
    }
    const p = craft.pos
    if (p.z > HANGAR.z1 && Math.abs(p.x) < 18 && p.y < 14 && p.y > -1) {
      p.x = clamp(p.x, -8, 8)
      p.y = clamp(p.y, 2.6, 8.6)
      if (p.z > -60) {
        p.z = -60
        craft.speed = Math.min(craft.speed, 0)
      }
      craft.speed = clamp(craft.speed, -14, 16)
    } else keepOut(p, 5)
    const e = SPACE.earth
    v.set(p.x - e.x, p.y - e.y, p.z - e.z)
    if (v.length() < e.r * 1.1) p.set(e.x, e.y, e.z).addScaledVector(v.normalize(), e.r * 1.1)
    if (p.length() > 3600) {
      p.setLength(3600)
      if (!getState().hint) say('Deep space ends here. Open the map to set a course.')
    }
    for (const k of ['education', 'experience'] as const) if (p.distanceTo(v.set(SPACE[k].x, SPACE[k].y, SPACE[k].z)) < SPACE[k].r * 1.16) enterPlanet(k)
    props.push(p, v.set(0, 0, 0), 4)
  }

  function driveRover(dt: number) {
    const z = zone as Planet
    const r = drive[z]
    const top = input.run ? 21 : 12
    r.speed += ((input.y > 0 ? top : 5) * input.y - r.speed) * damp(input.y ? 1.5 : 1.9, dt)
    r.steer += (-input.x * 0.5 - r.steer) * damp(5, dt)
    r.heading += ((r.speed * Math.tan(r.steer)) / 3.4) * dt * clamp(1.25 - Math.abs(r.speed) / 30, 0.35)
    const before = { x: r.x, z: r.z }
    r.x -= Math.sin(r.heading) * r.speed * dt
    r.z -= Math.cos(r.heading) * r.speed * dt
    const wanted = { x: r.x, z: r.z }
    pushOut(worlds[z].blockers, r, 1.6)
    pushOut(shipBlockers(), r, 1.6)
    const wet = z === 'education' && groundHeight(z, r.x, r.z) < WATER_LEVEL - 0.3
    const steep = groundHeight(z, r.x, r.z) - groundHeight(z, before.x, before.z) > Math.hypot(r.x - before.x, r.z - before.z) * 1.5 + 0.02
    if (wet || steep || Math.hypot(r.x, r.z + 60) > 420) {
      Object.assign(r, before)
      r.speed *= -0.2
    } else if (Math.hypot(wanted.x - r.x, wanted.z - r.z) > 0.01) r.speed *= Math.exp(-4 * dt)
    rovers[z].roll(r.speed * dt, r.steer)
    yaw += r.heading - (r as { last?: number }).last! || 0
    speed = Math.abs(r.speed)
  }
  function poseRovers(dt: number) {
    for (const z of ['education', 'experience'] as const) {
      if (zone !== z) continue
      const r = drive[z] as (typeof drive)[Planet] & { last?: number }
      r.last = r.heading
      const f = forward(r.heading, v)
      const [fx, fz] = [f.x, f.z]
      const h = (a: number, b: number) => ground(r.x + fx * a - fz * b, r.z + fz * a + fx * b)
      const [front, back, left, right] = [h(1.5, 0), h(-1.5, 0), h(0, -1.2), h(0, 1.2)]
      const g = rovers[z].group
      g.position.set(r.x, mix(g.position.y, (front + back + left + right) / 4, damp(14, dt)), r.z)
      q.setFromEuler(dummy.rotation.set(Math.atan2(front - back, 3), r.heading, Math.atan2(left - right, 2.4) * -1, 'YXZ'))
      g.quaternion.slerp(q, damp(9, dt))
      rovers[z].body.position.y = mode === 'rover' ? Math.sin(clock.value * 11) * 0.006 * Math.min(1, speed) : 0
    }
  }

  // ---------------------------------------------------------- Interaction
  const toScreen = new Vector3()
  function findNear(): typeof near {
    if (busy || mode === 'cinematic') return null
    if (mode === 'ship') {
      if (craft.parked) return null
      if (isPlanet(zone)) return Math.hypot(craft.pos.x, craft.pos.z) < 130 ? { label: () => 'Land on the pad', run: land } : null
      if (craft.pos.z > HANGAR.z1 ? craft.speed <= 0.5 : craft.pos.distanceTo(BAY) < 75) return { label: () => 'Dock in the hangar', run: dock }
      for (const k of ['education', 'experience'] as const)
        if (craft.pos.distanceTo(v.set(SPACE[k].x, SPACE[k].y, SPACE[k].z)) < SPACE[k].r * 2.2)
          return { label: () => `Enter atmosphere: ${k === 'education' ? 'Education world' : 'Research outpost'}`, run: () => enterPlanet(k) }
      return null
    }
    if (mode === 'rover') return { label: () => 'Leave the rover', run: leaveRover }
    if (mode !== 'walk') return null
    let best: typeof near = null
    let score = 1
    const consider = (item: NonNullable<typeof near>, x: number, z: number, range: number) => {
      const d = Math.hypot(x - pos.x, z - pos.z)
      if (d > range) return
      const ahead = angle(Math.atan2(-(x - pos.x), -(z - pos.z)) - yaw)
      const s = (d / range) * 0.6 + (Math.abs(ahead) / Math.PI) * 0.6
      if (s < score) {
        score = s
        best = item
      }
    }
    for (const i of things.items) if (i.zone === zone) consider(i, i.at.x, i.at.z, i.range)
    if (craft.zone === zone && craft.parked) consider(shipItem, craft.pos.x, craft.pos.z, 8.2)
    if (isPlanet(zone)) consider(roverItem, drive[zone].x, drive[zone].z, 4)
    return best
  }
  const shipItem = { label: () => 'Board the spacecraft', run: board }
  const enterRover = () => {
    const r = drive[zone as Planet] as (typeof drive)[Planet] & { last?: number }
    r.last = r.heading
    yaw = r.heading
    pitch = -0.2
    setMode('rover', 0.9)
    say(getState().touch ? 'Use the stick to drive.' : 'W and S to drive, A and D to steer, Shift for more speed.', 5)
  }
  const roverItem = { label: () => 'Drive the rover', run: enterRover }
  const leaveRover = () => {
    const r = drive[zone as Planet]
    r.speed = r.steer = 0
    stand(r.x - Math.cos(r.heading) * 2.3, r.z + Math.sin(r.heading) * 2.3, r.heading)
    setMode('walk', 0.8)
  }
  let reachTimer = 0
  function use(item: NonNullable<typeof near>) {
    if (busy || getState().panel) return
    if (mode !== 'walk' || !('at' in item)) return 'run' in item && item.run ? item.run() : undefined
    // Face it, reach out, then the panel opens.
    heading = Math.atan2(-(item.at.x - pos.x), -(item.at.z - pos.z))
    reach = 1
    clearTimeout(reachTimer)
    reachTimer = window.setTimeout(
      () => {
        if (item.run) {
          item.run()
          reach = 0
        } else if (item.panel) {
          releaseKeys()
          openPanel(item.panel)
        }
      },
      reducedMotion() ? 0 : 380,
    )
  }
  const tap = (x: number, y: number) => {
    if (mode !== 'walk' || busy) return false
    let best: Interactable | null = null
    let score = 70
    for (const i of things.items) {
      if (i.zone !== zone || i.at.distanceTo(pos) > 11) continue
      toScreen.copy(i.at).setY(i.at.y + 0.6).project(camera)
      if (toScreen.z > 1) continue
      const d = Math.hypot((toScreen.x * 0.5 + 0.5) * window.innerWidth - x, (0.5 - toScreen.y * 0.5) * window.innerHeight - y)
      if (d < score) {
        score = d
        best = i
      }
    }
    if (best) use(best)
    return !!best
  }

  // --------------------------------------------------------------- Camera
  function blocked(x: number, y: number, z: number) {
    if (isPlanet(zone)) return y < groundHeight(zone, x, z) + 0.3
    if (mode !== 'walk') return false
    if (!inside(stationAreas, x, z, 0.28) || y > ceiling(x, z) || y < 0.15) return true
    return doorPlans.some((d) => doors[d.id].open < 0.7 && (d.alongX ? Math.abs(x) < 3 && (z - d.z) * (pos.z - d.z) < 0 && Math.abs(pos.z - d.z) < 9 : Math.abs(z) < 3 && (x - d.x) * (pos.x - d.x) < 0 && Math.abs(pos.x - d.x) < 9))
  }
  function aim(dt: number) {
    const first = getState().view === 'first'
    if (mode === 'ship') {
      q.setFromEuler(dummy.rotation.set(craft.pitch, craft.yaw, craft.roll * (first ? 0.7 : 0.35), 'YXZ'))
      cam.quat.slerp(q, first ? 1 : damp(5, dt))
      if (first) cam.pos.set(ship.eye.x, ship.eye.y, ship.eye.z).applyQuaternion(q).add(craft.pos)
      else {
        cam.pos.set(0, 4.4, 17 + clamp(craft.speed / 40, 0, 6)).applyQuaternion(cam.quat).add(craft.pos)
        if (isPlanet(zone)) cam.pos.y = Math.max(cam.pos.y, groundHeight(zone, cam.pos.x, cam.pos.z) + 1)
        else if (craft.pos.z > -84 && craft.pos.y < 14 && Math.abs(craft.pos.x) < 18) cam.pos.set(clamp(cam.pos.x, -12, 12), clamp(cam.pos.y, 1.5, 12), Math.min(cam.pos.z, -38))
      }
      return
    }
    const sensitivity = 0.0024
    if (mode !== 'cinematic' && !getState().panel) {
      yaw -= input.lookX * sensitivity
      pitch = clamp(pitch - input.lookY * sensitivity, mode === 'float' ? -1.45 : -1.1, mode === 'float' ? 1.45 : 1.15)
    }
    cam.quat.setFromEuler(dummy.rotation.set(pitch, yaw, 0, 'YXZ'))
    if (mode === 'rover') {
      const r = rovers[zone as Planet].group
      if (first) cam.pos.set(-0.42, 1.98, -0.3).applyQuaternion(r.quaternion).add(r.position)
      else orbit(v.copy(r.position).setY(r.position.y + 1.7), 7.2, 0, dt)
      return
    }
    const height = mode === 'float' ? 0.75 : 1.56
    if (first) {
      const bob = reducedMotion() || mode !== 'walk' ? 0 : Math.sin(clock.value * (input.run ? 12 : 8)) * 0.022 * Math.min(1, speed / 3)
      cam.pos.set(pos.x, pos.y + (mode === 'float' ? 0.75 : 1.64) + bob, pos.z).addScaledVector(forward(yaw, v), 0.12)
    } else orbit(v.copy(pos).setY(pos.y + height), mode === 'float' ? 5 : 3.5, 0.42, dt)
  }
  /** Follows behind a point, and comes closer instead of passing through walls. */
  function orbit(centre: Vector3, distance: number, shoulder: number, dt: number) {
    w.set(shoulder, 0, 0).applyQuaternion(cam.quat)
    if (!blocked(centre.x + w.x, centre.y, centre.z + w.z)) centre.add(w)
    w.set(0, 0, 1).applyQuaternion(cam.quat)
    let free = distance
    for (let d = 0.3; d <= distance; d += 0.2)
      if (blocked(centre.x + w.x * d, centre.y + w.y * d, centre.z + w.z * d)) {
        free = Math.max(0.45, d - 0.3)
        break
      }
    cam.distance += (free - cam.distance) * (free < cam.distance ? damp(22, dt) : damp(4, dt))
    cam.pos.copy(centre).addScaledVector(w, cam.distance)
  }

  // ------------------------------------------------------- Where are we?
  const names: Record<Place, string> = {
    hub: 'Central Station',
    hangar: 'Project Hangar',
    lab: 'Skills Lab',
    archive: 'Achievement Archive',
    comms: 'Communication Station',
    space: 'Open space',
    education: 'Education world',
    experience: 'Research outpost',
  }
  function locate(p: Vector3): Place {
    if (isPlanet(zone)) return zone
    if (p.y < -2 || p.y > 19 || p.z < HANGAR.z1 - 0.5) return 'space'
    if (Math.abs(p.x) < HANGAR.x + 1 && p.z < HANGAR.z0 + 0.5) return 'hangar'
    if (Math.hypot(p.x, p.z - COMMS.z) < COMMS.r + 1) return 'comms'
    if (p.x > LAB.x0 - 1 && p.x < LAB.x1 + 1 && Math.abs(p.z) < LAB.z + 1 && p.y < 8) return 'lab'
    if (p.x < -29 && p.x > -61 && Math.abs(p.z) < 12 && p.y < 9) return 'archive'
    if (Math.hypot(p.x, p.z) < 16.5 || inside(stationAreas, p.x, p.z, -0.5)) return 'hub'
    return 'space'
  }

  // ------------------------------------------------------------ The frame
  const keys = attachInput(gl.domElement, {
    action: (a) => {
      if (mode === 'cinematic') {
        if (introTime >= 0) game.skipIntro()
        return
      }
      if (a === 'interact') game.interact()
      if (a === 'view') game.toggleView()
      if (a === 'jump') game.jump()
      if (a === 'map') openPanel({ kind: 'map' })
    },
    tap,
  })

  const game: Game = {
    update: () => {},
    interact() {
      if (near) use(near as NonNullable<typeof near>)
    },
    toggleView: () => setState({ view: getState().view === 'third' ? 'first' : 'third' }),
    jump() {
      if (mode === 'walk' && vy === 0 && pos.y - ground(pos.x, pos.z) < 0.1) vy = isPlanet(zone) ? 3.6 : 3.9
    },
    travel(to) {
      openPanel(null)
      if (busy) return
      autopilot = null
      void cover('black', () => {
        introTime = -1
        setState({ intro: false, caption: 0 })
        if (to === 'education' || to === 'experience') {
          placeShip(to)
          setZone(to)
          stand(5, -5, to === 'education' ? 0.12 : 0.22)
        } else {
          placeShip('station')
          setZone('station')
          if (to === 'ship') {
            doors.hangar.want = 1
            stand(7, -73.5, 2.3)
          } else if (to.startsWith('project-')) {
            doors.hangar.want = 1
            const item = things.items.find((i) => i.id === to)!
            const side = Math.sign(item.at.x)
            stand(item.at.x - side * 4.1, item.at.z, side > 0 ? -Math.PI / 2 : Math.PI / 2)
          } else {
            const s = spots[to as keyof typeof spots]
            if (to !== 'hub') doors[to as keyof typeof doors].want = 1
            stand(s.x, s.z, s.heading)
          }
        }
        setMode('walk')
      })
    },
    flyTo(to) {
      openPanel(null)
      if (busy) return
      if (mode === 'ship') {
        autopilot = { to, left: craft.pos.z < -125 }
        say('Autopilot on. Use any flight control to take over.', 6)
        return
      }
      const here = zone
      if (here === to) return game.travel(isPlanet(to) ? to : 'ship')
      void cover('black', () => {
        introTime = -1
        setState({ intro: false, caption: 0 })
        placeShip(here)
        setMode('ship')
        craft.parked = false
        craft.pos.y += isPlanet(here) ? 7 : 2.4
        cam.quat.identity()
      }).then(() => {
        autopilot = { to, left: false }
        say('Autopilot on. Use any flight control to take over.', 6)
      })
    },
    startIntro() {
      if (busy) return
      openPanel(null)
      placeShip('station')
      setZone('station')
      stand(spots.hub.x, spots.hub.z, spots.hub.heading)
      doors.hangar.want = doors.hangar.open = 1
      mode = 'cinematic'
      introTime = 0
      setState({ intro: true, mode, view: 'third' })
    },
    skipIntro() {
      if (introTime < 0) return
      introTime = -1
      doors.hangar.want = doors.hangar.open = 1
      setState({ intro: false, caption: 0 })
      void cover('black', () => setMode('walk'))
      welcome()
    },
    dispose() {
      keys()
      gsap.killTweensOf([craft, craft.pos])
      clearTimeout(reachTimer)
    },
    debug: {
      intro: (t: number) => void (introTime = t),
      state: () => ({ cam: camera.position.toArray(), dir: camera.getWorldDirection(new Vector3()).toArray(), dist: cam.distance, zone, mode, pos: pos.toArray(), yaw, craft: { ...craft, pos: craft.pos.toArray() }, rover: isPlanet(zone) ? { ...drive[zone] } : null, near: near?.label() ?? null, calls: gl.info.render.calls, triangles: gl.info.render.triangles }),
      stand: (x: number, z: number, h: number) => stand(x, z, h),
      face: (y: number, p: number) => {
        yaw = y
        pitch = p
      },
      ship: (x: number, y: number, z: number, h: number) => {
        craft.pos.set(x, y, z)
        craft.yaw = h
        craft.speed = 0
      },
    },
  }
  const welcome = () =>
    say(getState().touch ? 'Left stick to walk, drag to look around. The map takes you anywhere.' : 'W A S D to walk, drag or click to look, E to interact, M for the map.', 9)

  let wasPanel = false
  game.update = (raw: number) => {
    const dt = Math.min(raw, 1 / 20)
    clock.value += dt
    readInput(dt)
    const { panel } = getState()
    if (wasPanel && !panel) reach = 0
    wasPanel = !!panel

    speed = 0
    if (mode === 'walk') walk(dt)
    else if (mode === 'float') float(dt)
    else if (mode === 'ship') fly(dt)
    else if (mode === 'rover') driveRover(dt)
    poseRovers(dt)

    interior.update(dt)
    exterior.update(dt)
    props.update(dt)

    // Vehicles and explorer
    ship.group.visible = craft.zone === zone
    ship.group.position.copy(craft.pos)
    if (mode === 'ship' && !craft.parked) ship.group.position.y += Math.sin(clock.value * 1.3) * 0.06
    ship.group.rotation.set(craft.pitch, craft.yaw, craft.roll, 'YXZ')
    ship.thrust(mode === 'ship' && !craft.parked ? craft.thrust : 0, clock.value)
    const body = explorer.root
    const seated = mode === 'ship' || mode === 'rover'
    if (mode === 'ship') {
      body.quaternion.copy(ship.group.quaternion)
      body.position.set(ship.seat.x, ship.seat.y - 0.88, ship.seat.z).applyQuaternion(body.quaternion).add(ship.group.position)
    } else if (mode === 'rover') {
      const r = rovers[zone as Planet].group
      const seat = rovers[zone as Planet].seat
      body.quaternion.copy(r.quaternion)
      body.position.set(seat.x, seat.y - 0.88, seat.z).applyQuaternion(r.quaternion).add(r.position)
    } else {
      body.position.copy(pos)
      if (mode === 'float') body.position.y += Math.sin(clock.value * 0.9) * 0.08 - 0.3
      body.rotation.set(mode === 'float' ? pitch * 0.5 : 0, heading, mode === 'float' ? Math.sin(clock.value * 0.5) * 0.08 : 0, 'YXZ')
    }
    const turned = clamp(angle(yaw - heading), -1.1, 1.1)
    explorer.update(dt, {
      speed: mode === 'walk' ? speed : 0,
      pose: seated ? 'sit' : mode === 'float' ? 'float' : 'ground',
      reach: panel && mode === 'walk' ? 1 : reach,
      lookYaw: mode === 'walk' && getState().view === 'third' ? turned * 0.55 : 0,
      lookPitch: clamp(pitch * 0.5, -0.4, 0.4),
    })

    // Camera
    if (introTime >= 0) {
      introTime += dt
      const { position, target } = introPose(introTime)
      cam.pos.copy(position)
      cam.quat.setFromRotationMatrix(look.lookAt(position, target, UP))
      setState({ caption: introTime > 1 && introTime < 3.8 ? 1 : introTime > 4.6 && introTime < 8.6 ? 2 : introTime > 12.6 ? 3 : 0 })
      if (introTime >= INTRO_LENGTH) {
        introTime = -1
        setState({ intro: false, caption: 0 })
        setMode('walk', 1.6)
        welcome()
      }
    } else aim(dt)
    explorer.setHeadVisible(!(getState().view === 'first' && blend.t > 0.8 && mode !== 'cinematic') && !(mode === 'walk' && cam.distance < 0.9 && getState().view === 'third'))
    explorer.root.visible = !(getState().view === 'first' && mode === 'ship') && !(mode === 'walk' && cam.distance < 0.75 && getState().view === 'third')
    if (blend.t < 1) {
      blend.t = Math.min(1, blend.t + dt / blend.length)
      const e = smooth(0, 1, blend.t)
      camera.position.lerpVectors(blend.pos, cam.pos, e)
      camera.quaternion.slerpQuaternions(blend.quat, cam.quat, e)
    } else {
      camera.position.copy(cam.pos)
      camera.quaternion.copy(cam.quat)
    }
    const fov = (window.innerWidth < window.innerHeight ? 74 : 58) + (mode === 'ship' ? clamp(craft.speed / 22, 0, 12) : 0)
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * damp(4, dt)
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    camera.getWorldPosition(eye)

    // Only what can be seen is drawn.
    const place = locate(eye)
    if (!isPlanet(zone)) {
      const r = interior.rooms
      const outside = place === 'space'
      const close = eye.length() < 420
      r.hub.visible = outside ? close : place === 'hub' || doorPlans.some((d) => d.id === place && doors[d.id].open > 0.01)
      for (const d of doorPlans) r[d.id].visible = outside ? (d.id === 'hangar' ? eye.length() < 900 : close && d.id !== 'archive') : place === d.id || (doors[d.id].open > 0.01 && r.hub.visible)
      if (!outside && place !== 'hub') r.hub.visible = r.hub.visible || doors[place as 'lab'].open > 0.01
      space.update(camera, gl.getPixelRatio())
    } else worlds[zone].update(eye)
    lighting.update(place, mode === 'ship' ? craft.pos : mode === 'rover' ? rovers[zone as Planet].group.position : mode === 'cinematic' && introTime >= 0 ? eye : pos, dt)
    things.update(clock.value, dt, eye)

    near = panel ? null : findNear()
    setState({ prompt: near?.label() ?? null, place: mode === 'cinematic' ? '' : names[locate(mode === 'ship' ? craft.pos : mode === 'walk' || mode === 'float' ? v.copy(pos).setY(pos.y + 0.5) : eye)] })
    endFrame()
  }

  // Compile shaders before they are needed. Post-processing draws into a linear
  // target, which needs its own variants. The planets follow during the intro.
  const target = low ? null : new WebGLRenderTarget(4, 4, { type: HalfFloatType })
  const compile = (parts: Object3D[]) => {
    const { toneMapping } = gl
    if (target) gl.toneMapping = NoToneMapping
    gl.setRenderTarget(target)
    const all = parts.map((o) => gl.compileAsync(o, camera, scene))
    gl.setRenderTarget(null)
    gl.toneMapping = toneMapping
    return Promise.all(all)
  }
  placeShip('station')
  setZone('station')
  lighting.update('hub', pos, 1)
  await compile([station, space.sky, ship.group, explorer.root])
  void compile([worlds.education.group, worlds.experience.group]).then(() => target?.dispose())
  report(1)
  return game
}
