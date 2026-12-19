import { projects } from '../content/projects'
import { circle, rect, type Area, type Blocker } from './collision'

/**
 * The station plan, in metres. The hub is at the origin and each wing leaves
 * along an axis: hangar to -z, lab to +x, archive to -x, comms to +z.
 */
export const HUB_R = 15
export const HANGAR = { x: 24, z0: -30, z1: -92, h: 18, bayW: 17, bayH: 13 }
export const LAB = { x0: 30, x1: 58, z: 13, h: 7 }
export const ARCHIVE = { x0: -30, x1: -60, z: 11, h: 8 }
export const COMMS = { z: 41, r: 12, h: 8 }

export const stationAreas: Area[] = [
  circle(0, 0, HUB_R),
  rect(-2, 2, -33, -12),
  rect(-HANGAR.x, HANGAR.x, HANGAR.z1 - 3, HANGAR.z0),
  rect(12, 33, -2, 2),
  rect(LAB.x0, LAB.x1, -LAB.z, LAB.z),
  rect(-33, -12, -2, 2),
  rect(ARCHIVE.x1, ARCHIVE.x0, -ARCHIVE.z, ARCHIVE.z),
  rect(-2, 2, 12, 32),
  circle(0, COMMS.z, COMMS.r),
]

export interface DoorPlan {
  id: 'hangar' | 'lab' | 'archive' | 'comms'
  label: string
  x: number
  z: number
  /** True when the door leaf spans the x axis. */
  alongX: boolean
}
export const doorPlans: DoorPlan[] = [
  { id: 'hangar', label: 'Project Hangar', x: 0, z: -21, alongX: true },
  { id: 'lab', label: 'Skills Lab', x: 21, z: 0, alongX: false },
  { id: 'archive', label: 'Achievement Archive', x: -21, z: 0, alongX: false },
  { id: 'comms', label: 'Communication Station', x: 0, z: 21, alongX: true },
]
/** 0 closed to 1 open, animated; `want` is the target. */
export const doors = Object.fromEntries(doorPlans.map((d) => [d.id, { open: 0, want: 0 }])) as Record<DoorPlan['id'], { open: number; want: number }>

/** Project bays: four along each hangar wall. */
export const projectBays = projects.map((project, i) => {
  const side = i < 4 ? -1 : 1
  const z = -39.5 - (i % 4) * 12
  return { project, side, x: side * HANGAR.x, z, stand: { x: side * 18.2, z } }
})
export const skillStands = Array.from({ length: 6 }, (_, i) => ({ x: 35.5 + (i % 3) * 8.5, z: i < 3 ? -LAB.z : LAB.z, side: i < 3 ? -1 : 1 }))
export const certificateStands = Array.from({ length: 5 }, (_, i) => ({ x: -34.5 - i * 5.2, z: -ARCHIVE.z }))
export const achievementStands = Array.from({ length: 4 }, (_, i) => ({ x: -35.5 - i * 6, z: 5.2 }))

export const SHIP_DOCK = { x: 0, y: 1.55, z: -66 }
export const stationBlockers: Blocker[] = [
  { x: 0, z: 0, r: 2.3 },
  { x: 9.2, z: -9.2, r: 0.75 },
  { x: -9.2, z: -9.2, r: 0.75 },
  { x: 9.2, z: 9.2, r: 0.75 },
  ...doorPlans.map((d) => ({ x: d.x, z: d.z, w: d.alongX ? 2.2 : 0.3, d: d.alongX ? 0.3 : 2.2, on: () => doors[d.id].open < 0.7 })),
  ...projectBays.map((b) => ({ x: b.stand.x, z: b.stand.z, r: 1.35 })),
  ...skillStands.map((s) => ({ x: s.x, z: s.side * 9.2, w: 1.5, d: 0.55 })),
  { x: 44, z: 0, r: 2.2 },
  ...achievementStands.map((s) => ({ x: s.x, z: s.z, r: 0.95 })),
  { x: -6.4, z: 44, r: 0.75 },
  { x: 6.4, z: 44, r: 0.75 },
  { x: 8, z: -33.6, r: 0.75 },
  { x: -17, z: -33, w: 3.5, d: 1.1 },
  { x: 18.5, z: -33, w: 2.2, d: 1.1 },
  { x: 0, z: 41, r: 1.6 },
]

/** Solid hulls for flight and spacewalks: min and max corners. */
export const hulls: [number, number, number, number, number, number][] = [
  [-27, -3, -91, 27, 20.5, -28],
  [-17, -3, -17, 17, 46, 17],
  [28, -2, -15, 61, 9.5, 15],
  [-63, -2, -13, -28, 10.5, 13],
  [-14, -2, 27, 14, 10.5, 55],
]
export const SPACE = {
  earth: { x: 500, y: -900, z: 2700, r: 1400 },
  education: { x: -760, y: 150, z: -1500, r: 270 },
  experience: { x: 980, y: -90, z: -1600, r: 220 },
}
export const SUN = [-0.78, 0.42, -0.46] as const

/** Landing pad at the origin; the sites follow the order things happened. */
export const educationSites = [
  { x: 95, z: -150, turn: 0 },
  { x: -34, z: -92, turn: 0 },
  { x: 40, z: -52, turn: 0 },
]
export const experienceSites = [
  { x: -46, z: -78, turn: 0 },
  { x: 64, z: -128, turn: 0 },
]
export const ROVER_START = { x: 15, z: 2 }
