import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from 'three'
import { Batch } from '../world/batch'
import type { Materials } from '../world/materials'
import { seeded } from '../world/noise'
import { scaleUv } from '../world/parts'

const PI = Math.PI

/** Lofted hull through elliptical sections: [z, half width, half height, y]. */
function loft(sections: [number, number, number, number][], around = 28) {
  const pos: number[] = []
  const uv: number[] = []
  const index: number[] = []
  sections.forEach(([z, w, h, y], i) => {
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * PI * 2
      // A squarer ellipse reads as engineered plating rather than a balloon.
      const p = (v: number) => Math.sign(v) * Math.abs(v) ** 0.72
      pos.push(p(Math.sin(a)) * w, p(Math.cos(a)) * h + y, z)
      uv.push((k / around) * 2, z / 8)
      if (i && k < around) {
        const n = around + 1
        const a0 = (i - 1) * n + k
        index.push(a0, a0 + 1, a0 + n, a0 + 1, a0 + n + 1, a0 + n)
      }
    }
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** The explorer's spacecraft. Nose points to local -z, origin at its centre. */
export function buildShip(m: Materials) {
  const group = new Group()
  const b = new Batch(m.tiles)
  b.add(m.hull, loft([[-7.6, 0.05, 0.05, -0.28], [-7, 0.5, 0.26, -0.25], [-5.4, 1.1, 0.62, -0.1], [-3, 1.55, 0.98, 0.05], [0, 1.85, 1.15, 0.1], [3.2, 1.8, 1.12, 0.15], [5.4, 1.45, 0.95, 0.2], [5.9, 1.2, 0.8, 0.2]]))
  b.add(m.hullDark, loft([[-6.4, 0.35, 0.12, -0.6], [-3, 1.15, 0.3, -0.95], [2, 1.5, 0.35, -1.02], [5.2, 1.1, 0.3, -0.75]]))
  b.box(m.paint, 0.3, 0.06, 8, 0, 1.235, 1.6)
  // Wings
  const wing = new Shape([new Vector2(0, -2.6), new Vector2(5.4, 1.7), new Vector2(5.6, 3.6), new Vector2(0, 3.4)])
  for (const s of [-1, 1]) {
    const g = new ExtrudeGeometry(wing, { depth: 0.07, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.06, bevelSegments: 2 })
    g.rotateX(PI / 2)
    if (s < 0) g.rotateZ(PI).translate(0, -0.07, 0)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 8, uv.getY(i) / 8)
    b.at(s * 1.4, 0.06, 1, 0, () => b.add(m.hull, g), 0, s * -0.07)
    b.box(m.paint, 1.4, 0.05, 0.5, s * 5.5, -0.02, 3.5, 0, s * -0.25)
    b.add(s > 0 ? m.lightBlue : m.lightRed, new SphereGeometry(0.1, 8, 6), s * 7, -0.18, 4.2)
    // Engine nacelles
    b.add(m.hull, loft([[0.6, 0.5, 0.5, 0], [1.4, 0.82, 0.82, 0], [4.6, 0.86, 0.86, 0], [6.1, 0.66, 0.66, 0]]).translate(s * 2.75, 0.35, 0))
    b.add(m.black, new CylinderGeometry(0.46, 0.46, 0.2, 24), s * 2.75, 0.35, 0.72, PI / 2)
    b.add(m.steel, new TorusGeometry(0.52, 0.08, 8, 28), s * 2.75, 0.35, 0.62)
    const bell = [[0.36, 0], [0.44, 0.3], [0.6, 0.75], [0.56, 0.75], [0.38, 0.3], [0.3, 0]].map(([r, y]) => new Vector2(r, y))
    b.add(m.steel, new LatheGeometry(bell, 28), s * 2.75, 0.35, 6, PI / 2)
    b.box(m.hullDark, 0.5, 0.3, 2.6, s * 2.75, 1.14, 3)
    // Fins
    const fin = new ExtrudeGeometry(new Shape([new Vector2(3.2, 0), new Vector2(5.9, 0), new Vector2(6.6, 2), new Vector2(5.6, 2)]), { depth: 0.06, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 1 })
    fin.rotateY(-PI / 2)
    b.at(s * 2.8, 1.1, 0, 0, () => {
      b.add(m.hullDark, scaleUv(fin, 0.12, 0.12))
      b.box(m.paint, 0.18, 0.26, 1.08, -0.03, 1.72, 5.94)
    }, 0, s * -0.32)
    // Landing legs
    for (const z of [-2.8, 3.6]) {
      const x = z < 0 ? s * 0.9 : s * 2.2
      b.add(m.steel, new CylinderGeometry(0.07, 0.09, 1, 10), x, -1, z)
      b.add(m.dark, new CylinderGeometry(0.34, 0.4, 0.12, 14), x, -1.49, z)
    }
  }
  // Panel detail
  const r = seeded(6)
  for (let i = 0; i < 26; i++) {
    const s = r() < 0.5 ? -1 : 1
    const z = -1 + r() * 6
    b.box(r() < 0.5 ? m.hullDark : m.dark, 0.2 + r() * 0.5, 0.07, 0.2 + r() * 0.8, s * (0.35 + r() * 0.7), 1.18 - r() * 0.05, z)
  }
  b.box(m.lightWarm, 0.9, 0.06, 0.04, 0, -0.35, -6.75)
  // Cockpit
  b.add(m.black, loft([[-4.5, 0.5, 0.1, 0.5], [-3.2, 0.82, 0.16, 0.72], [-1.2, 0.86, 0.16, 0.86]]))
  b.box(m.fabricGrey, 0.62, 0.14, 0.6, 0, 0.72, -1.9)
  b.box(m.fabricGrey, 0.62, 0.9, 0.14, 0, 1.12, -1.55, -0.16)
  b.box(m.dark, 1.3, 0.22, 0.34, 0, 0.84, -3.12, 0.4)
  for (const s of [-0.38, 0, 0.38]) {
    b.box(m.black, 0.34, 0.18, 0.02, s, 0.95, -2.96, -0.7)
    for (let i = 0; i < 3; i++) b.box(i ? m.lightBlue : m.lightWarm, 0.07 + ((i * 7 + Math.abs(s) * 10) % 3) * 0.06, 0.007, 0.006, s - 0.04, 0.99 - i * 0.035, -2.965 + i * 0.03, -0.7)
  }
  b.add(m.steel, new TorusGeometry(0.98, 0.05, 6, 24, PI), 0, 0.78, -1.3)
  group.add(b.build({ cast: true }))

  const canopy = new Mesh(loft([[-5, 0.2, 0.1, 0.5], [-4, 0.74, 0.6, 0.52], [-2.6, 0.94, 1.02, 0.6], [-1.3, 0.98, 1.02, 0.72], [-0.2, 0.7, 0.6, 0.72]]), m.canopy)
  group.add(canopy)

  const flame = new MeshBasicMaterial({ color: new Color(0x7fc4ff).multiplyScalar(2), transparent: true, opacity: 0.9, depthWrite: false, blending: 2 })
  const jets = [-1, 1].map((s) => {
    const jet = new Mesh(new CylinderGeometry(0.42, 0.02, 1, 18, 1, true), flame)
    jet.geometry.translate(0, -0.5, 0)
    jet.rotation.x = -PI / 2
    jet.position.set(s * 2.75, 0.35, 6.5)
    group.add(jet)
    return jet
  })
  return {
    group,
    /** Where the pilot sits and looks from. */
    seat: { x: 0, y: 0.82, z: -1.95 },
    eye: { x: 0, y: 1.5, z: -2.05 },
    thrust(level: number, t: number) {
      const l = level * (1 + Math.sin(t * 47) * 0.06)
      jets.forEach((j) => {
        j.scale.set(0.5 + l * 0.5, 0.05 + l * 5, 0.5 + l * 0.5)
        j.visible = level > 0.02
      })
    },
  }
}
export type Ship = ReturnType<typeof buildShip>

/** Six-wheeled open rover. Forward is local -z, origin on the ground. */
export function buildRover(m: Materials) {
  const group = new Group()
  const body = new Group()
  group.add(body)
  const b = new Batch(m.tiles)
  b.box(m.dark, 1.5, 0.24, 3.9, 0, 0.82, 0)
  b.box(m.hull, 1.7, 0.16, 3, 0, 1, 0.3)
  b.box(m.hull, 1.5, 0.4, 0.9, 0, 1.12, -1.6, 0.25)
  b.box(m.paint, 1.52, 0.1, 0.5, 0, 1.3, -1.8, 0.25)
  for (const s of [-1, 1]) {
    b.box(m.fabricGrey, 0.6, 0.14, 0.6, s * 0.42, 1.2, -0.1)
    b.box(m.fabricGrey, 0.6, 0.8, 0.14, s * 0.42, 1.58, 0.24, 0.18)
    b.box(m.lightWarm, 0.3, 0.16, 0.06, s * 0.5, 1.14, -2.07)
    b.box(m.lightRed, 0.24, 0.1, 0.05, s * 0.62, 1, 1.82)
    b.add(m.steel, new CylinderGeometry(0.035, 0.035, 2.9, 8), s * 0.82, 2.2, 0.1, PI / 2)
    for (const z of [-1.3, 1.5]) b.add(m.steel, new CylinderGeometry(0.035, 0.035, 1.3, 8), s * 0.82, 1.6, z)
    b.box(m.hullDark, 0.26, 0.3, 3.4, s * 0.94, 0.9, 0)
  }
  for (const z of [-1.3, 1.5]) b.add(m.steel, new CylinderGeometry(0.035, 0.035, 1.64, 8), 0, 2.2, z, 0, 0, PI / 2)
  b.box(m.solar, 1.6, 0.05, 1.5, 0, 2.25, 0.75)
  b.box(m.dark, 1.1, 0.1, 0.3, 0, 1.5, -1.05, 0.6)
  b.box(m.black, 0.8, 0.02, 0.22, 0, 1.56, -1.03, 0.6)
  for (let i = 0; i < 3; i++) b.box(i ? m.lightBlue : m.lightWarm, 0.16 + i * 0.07, 0.006, 0.01, -0.24 + i * 0.1, 1.6 - i * 0.03, -1.07 + i * 0.045, 0.6)
  b.box(m.foil, 1.2, 0.5, 0.8, 0, 1.3, 1.3)
  b.add(m.steel, new CylinderGeometry(0.02, 0.03, 1.4, 6), 0.6, 2.9, 1.4)
  b.add(m.hull, new SphereGeometry(0.32, 20, 8, 0, PI * 2, 0, 1), -0.5, 2.3, 1.35, 0.7)
  body.add(b.build({ cast: true }))

  const wheelParts = () => {
    const w = new Batch(m.tiles)
    w.add(m.rubber, new CylinderGeometry(0.5, 0.5, 0.42, 28), 0, 0, 0, 0, 0, PI / 2)
    for (let i = 0; i < 16; i++) w.at(0, 0, 0, 0, () => w.box(m.rubber, 0.44, 0.06, 0.1, 0, 0.51, 0), (i / 16) * PI * 2)
    for (const s of [-1, 1]) {
      w.add(m.steel, new CylinderGeometry(0.28, 0.28, 0.03, 20), s * 0.21, 0, 0, 0, 0, PI / 2)
      for (let i = 0; i < 5; i++) w.at(0, 0, 0, 0, () => w.box(m.dark, 0.05, 0.24, 0.08, s * 0.22, 0.14, 0), (i / 5) * PI * 2)
    }
    return w.build({ cast: true })
  }
  const wheels = [-1.45, 0, 1.45].flatMap((z) =>
    [-1, 1].map((s) => {
      const steer = new Group()
      steer.position.set(s * 1.2, 0.5, z)
      const spin = wheelParts()
      spin.matrixAutoUpdate = true
      steer.add(spin)
      group.add(steer)
      return { steer, spin, front: z < 0 }
    }),
  )
  return {
    group,
    body,
    seat: { x: -0.42, y: 1.26, z: -0.08 },
    eye: { x: -0.42, y: 1.98, z: -0.3 },
    roll(distance: number, steer: number) {
      for (const w of wheels) {
        w.spin.rotation.x -= distance / 0.5
        if (w.front) w.steer.rotation.y = steer
      }
    },
  }
}
export type Rover = ReturnType<typeof buildRover>
