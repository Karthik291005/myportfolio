import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three'
import { Batch } from './batch'
import type { Blocker } from './collision'
import { educationSites, experienceSites } from './layout'
import { clock, type Materials } from './materials'
import { clamp, fbm, mix, seeded, smooth } from './noise'
import { boulder, desk, greebles, metricDisc, scaleUv } from './parts'
import { makePlanet } from './space'

type Kind = 'education' | 'experience'
interface Site {
  x: number
  z: number
}

/** Distance from a point to the trail that links the pad with every site. */
function trailDistance(trail: Site[], x: number, z: number) {
  let best = Infinity
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1]
    const b = trail[i]
    const dx = b.x - a.x
    const dz = b.z - a.z
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t))
  }
  return best
}

const edTrail: Site[] = [{ x: 0, z: 0 }, educationSites[2], educationSites[1], educationSites[0]]
const exTrail: Site[] = [{ x: 0, z: 0 }, experienceSites[1], experienceSites[0], { x: 0, z: 0 }]
export const WATER_LEVEL = -2.4

function raw(kind: Kind, x: number, z: number) {
  const far = Math.hypot(x, z)
  if (kind === 'education') {
    const d = trailDistance(edTrail, x, z)
    const hills = (fbm(x / 70 + 40, z / 70 + 40, 4) - 0.45) * 12 * smooth(8, 70, d)
    const ridge = 1 - Math.abs(fbm(x / 260 + 9, z / 260 + 9, 5) * 2 - 1)
    const peaks = ridge ** 2.2 * 210 * smooth(260, 900, far) * smooth(150, 420, d)
    const lake = -11 * smooth(105, 35, Math.hypot(x + 122, z + 22))
    return hills + peaks + lake + 0.6
  }
  const d = trailDistance(exTrail, x, z)
  const n = fbm(x / 170 + 70, z / 170 + 20, 4)
  const keep = smooth(16, 62, d)
  const mesa = (smooth(0.47, 0.515, n) * 24 + smooth(0.55, 0.585, n) * 26 + smooth(0.62, 0.7, n) * 18) * keep
  const dunes = (Math.sin(x * 0.05 + fbm(x / 40, z / 40, 2) * 5) * 0.8 + (fbm(x / 24, z / 24, 3) - 0.5) * 2) * smooth(4, 30, d)
  return mesa + dunes + smooth(500, 1000, far) * 60
}

/** Ground height, used by the mesh, the explorer, the rover and the camera. */
export function groundHeight(kind: Kind, x: number, z: number) {
  let h = raw(kind, x, z)
  const flats = kind === 'education' ? [{ x: 0, z: 0 }, ...educationSites] : [{ x: 0, z: 0 }, ...experienceSites]
  for (const s of flats) h = mix(0.4, h, smooth(15, 38, Math.hypot(x - s.x, z - s.z)))
  return h
}

/** A grid that is dense around the pad and stretches out to the mountains. */
function terrain(kind: Kind, m: Materials, n: number) {
  const size = 1150
  const p = new Float32Array((n + 1) ** 2 * 3)
  const uv = new Float32Array((n + 1) ** 2 * 2)
  const colour = new Float32Array((n + 1) ** 2 * 3)
  const index: number[] = []
  const warp = (i: number) => {
    const u = (i / n) * 2 - 1
    return Math.sign(u) * Math.abs(u) ** 1.55 * size
  }
  for (let j = 0, k = 0; j <= n; j++)
    for (let i = 0; i <= n; i++, k++) {
      const x = warp(i)
      const z = warp(j) - 60
      p.set([x, groundHeight(kind, x, z), z], k * 3)
      uv.set([x / 9, z / 9], k * 2)
      if (i < n && j < n) index.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2)
    }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  const normal = g.attributes.normal
  const c = new Color()
  const set = kind === 'education'
      ? { low: new Color(0x9c9a62), mid: new Color(0x7f9c55), steep: new Color(0x8a8278), high: new Color(0xf2f5f8) }
      : { low: new Color(0xb5683c), mid: new Color(0xa04f2c), steep: new Color(0x6d3322), high: new Color(0xc98a5c) }
  for (let k = 0; k < normal.count; k++) {
    const [x, y, z] = [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]
    const tint = fbm(x / 22 + 5, z / 22 + 5, 3)
    const slope = 1 - normal.getY(k)
    c.copy(set.low).lerp(set.mid, smooth(0.35, 0.6, tint))
    const trail = trailDistance(kind === 'education' ? edTrail : exTrail, x, z)
    c.multiplyScalar(0.82 + 0.4 * smooth(6, 1.5, trail + (tint - 0.5) * 4))
    c.lerp(set.steep, smooth(0.12, 0.34, slope))
    if (kind === 'education') {
      c.lerp(set.high, smooth(95, 150, y + (tint - 0.5) * 50) * smooth(0.6, 0.3, slope))
      c.lerp(new Color(0xb3a27a), smooth(0.6, -1.6, y) * 0.8)
    } else c.lerp(set.high, 0.4 * smooth(0.3, 0.7, 0.5 + 0.5 * Math.sin(y * 0.9 + tint * 3)) * smooth(0.15, 0.5, slope))
    c.toArray(colour, k * 3)
  }
  g.setAttribute('color', new Float32BufferAttribute(colour, 3))
  const material = new MeshStandardMaterial({ ...m.surfaces.ground, vertexColors: true, metalness: 0, normalScale: new Vector2(0.65, 0.65) })
  const mesh = new Mesh(g, material)
  mesh.receiveShadow = true
  return mesh
}

/** Sky, haze and cloud for a landing zone. Also used to light it. */
export function skyDome(kind: Kind, sun: Vector3) {
  const edu = kind === 'education'
  const mesh = new Mesh(
    new SphereGeometry(5200, 48, 32),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uSun: { value: sun },
        uTime: clock,
        uTop: { value: new Color(edu ? 0x1f5a86 : 0x3b2430) },
        uLow: { value: new Color(edu ? 0xe6b98f : 0xc9835a) },
        uGlow: { value: new Color(edu ? 0xffd6a1 : 0xffc594) },
      },
      vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun, uTop, uLow, uGlow; uniform float uTime; varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.1 + 3.0; a *= 0.5; } return s; }
        void main() {
          vec3 d = normalize(vDir);
          float up = max(0.0, d.y);
          float near = max(0.0, dot(d, uSun));
          vec3 c = mix(uLow, uTop, pow(smoothstep(0.0, 0.62, up), 0.55));
          c += uGlow * (pow(near, 7.0) * 0.42 + pow(near, 60.0) * 0.5 + smoothstep(0.9993, 0.9997, near) * 8.0);
          float star = step(0.9986, hash(floor(d.xz / (d.y + 0.35) * 260.0))) * smoothstep(0.25, 0.8, up);
          c += star * ${edu ? '0.35' : '0.55'};
          vec2 q = d.xz / (up + 0.16);
          float cloud = smoothstep(${edu ? '0.46, 0.78' : '0.58, 0.9'}, fbm(q * vec2(1.1, 1.9) + uTime * 0.004)) * smoothstep(0.02, 0.2, up);
          c = mix(c, mix(uLow * 1.12, uGlow * 1.25, pow(near, 3.0)), cloud * ${edu ? '0.62' : '0.4'});
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return mesh
}

/** Three blades that bend in the wind. */
function grass(kind: Kind, count: number) {
  const pos: number[] = []
  const tip: number[] = []
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const lean = 0.2 + k * 0.07
    const h = 0.5 + (k % 2) * 0.22
    pos.push(-0.035 * c, 0, -0.035 * s, 0.035 * c, 0, 0.035 * s, lean * s, h, lean * c)
    tip.push(0, 0, 1)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setAttribute('aTip', new Float32BufferAttribute(tip, 1))
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: 2 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = clock
    shader.vertexShader = `attribute float aTip; uniform float uTime; varying float vTip;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vTip = aTip;
       vec4 root = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
       float gust = sin(uTime * 1.5 + root.x * 0.16 + root.z * 0.11) * 0.5 + sin(uTime * 3.1 + root.x * 0.7) * 0.2;
       transformed.x += aTip * gust * 0.16; transformed.z += aTip * gust * 0.1;`,
    )
    shader.fragmentShader = `varying float vTip;\n${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      `#include <color_fragment>\n diffuseColor.rgb *= 0.42 + vTip * 0.85;`,
    )
  }
  const mesh = new InstancedMesh(g, material, count)
  const r = seeded(303)
  const m4 = new Matrix4()
  const q = new Quaternion()
  const c = new Color()
  let i = 0
  for (let guard = 0; i < count && guard < count * 12; guard++) {
    const leg = Math.floor(r() * (edTrail.length - 1))
    const t = r()
    const spread = 2.4 + r() ** 1.6 * 75
    const a = r() * Math.PI * 2
    const x = mix(edTrail[leg].x, edTrail[leg + 1].x, t) + Math.cos(a) * spread
    const z = mix(edTrail[leg].z, edTrail[leg + 1].z, t) + Math.sin(a) * spread
    const y = groundHeight(kind, x, z)
    if (y < WATER_LEVEL + 1.2 || trailDistance(edTrail, x, z) < 2.6 || fbm(x / 13, z / 13, 3) < 0.4) continue
    if ([{ x: 0, z: 0 }, ...educationSites].some((s) => Math.hypot(x - s.x, z - s.z) < 11)) continue
    const s = 0.42 + r() * 0.62
    mesh.setMatrixAt(i, m4.compose(new Vector3(x, y - 0.03, z), q.setFromAxisAngle(new Vector3(0, 1, 0), r() * 6.3), new Vector3(s, s * (0.7 + r() * 0.7), s)))
    mesh.setColorAt(i, c.setHSL(0.16 + r() * 0.09, 0.34 + r() * 0.15, 0.3 + r() * 0.14))
    i++
  }
  mesh.count = i
  mesh.receiveShadow = true
  mesh.computeBoundingSphere()
  return mesh
}

function scatterRocks(kind: Kind, m: Materials, count: number, blockers: Blocker[]) {
  const group = new Group()
  const r = seeded(kind === 'education' ? 51 : 52)
  const trail = kind === 'education' ? edTrail : exTrail
  const tint = new Color(kind === 'education' ? 0xcfc8bc : 0xd98a63)
  for (let k = 0; k < 4; k++) {
    const mesh = new InstancedMesh(boulder(k + (kind === 'education' ? 10 : 20), count > 300 ? 5 : 3), m.rock, count / 4)
    const m4 = new Matrix4()
    const q = new Quaternion()
    for (let i = 0; i < mesh.count; i++) {
      let x = 0
      let z = 0
      do {
        const a = r() * Math.PI * 2
        const d = 18 + r() ** 1.4 * 260
        x = Math.cos(a) * d + 10
        z = Math.sin(a) * d - 70
      } while (trailDistance(trail, x, z) < 6 || trail.some((s) => Math.hypot(x - s.x, z - s.z) < 17))
      const s = 0.2 + r() ** 5 * 3.4
      mesh.setMatrixAt(i, m4.compose(new Vector3(x, groundHeight(kind, x, z) - s * 0.1, z), q.setFromAxisAngle(new Vector3(0, 1, 0), r() * 6), new Vector3(s * (0.8 + r() * 0.6), s, s)))
      mesh.setColorAt(i, tint.clone().multiplyScalar(0.75 + r() * 0.5))
      if (s > 0.7) blockers.push({ x, z, r: s * 0.95 })
    }
    mesh.castShadow = mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    group.add(mesh)
  }
  return group
}

/** Wind-blown dust around the visitor, desert world only. */
function dust(count: number) {
  const r = seeded(8)
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(Array.from({ length: count * 3 }, () => r()), 3))
  const points = new Points(
    g,
    new ShaderMaterial({
      uniforms: { uTime: clock, uEye: { value: new Vector3() } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float uTime; uniform vec3 uEye; varying float vA;
        void main() {
          vec3 box = vec3(70.0, 16.0, 70.0);
          vec3 p = position * box + vec3(uTime * 5.0, sin(uTime * 0.6 + position.x * 40.0) * 0.8, uTime * 2.0);
          p = mod(p - uEye + box * 0.5, box) - box * 0.5 + uEye;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          vA = smoothstep(35.0, 10.0, -mv.z) * smoothstep(0.6, 3.0, -mv.z) * 0.34;
          gl_PointSize = clamp(46.0 / -mv.z, 1.0, 9.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(0.86, 0.6, 0.42, smoothstep(1.0, 0.0, d) * vA); }`,
    }),
  )
  points.frustumCulled = false
  return points
}

function pad(b: Batch, m: Materials) {
  b.add(m.dark, new CylinderGeometry(11.4, 12.4, 0.7, 12), 0, 0.2, 0)
  b.add(m.floor, metricDisc(11.2, 4, 12), 0, 0.556, 0, -Math.PI / 2)
  b.add(m.paint, new TorusGeometry(8, 0.1, 4, 48), 0, 0.56, 0, Math.PI / 2)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    b.box(m.lightWarm, 0.35, 0.1, 0.35, Math.sin(a) * 10.6, 0.6, Math.cos(a) * 10.6, 0, a)
  }
}

/** Open-air pavilion: a stone ring, four leaning fins, and room for a projection. */
function pavilion(b: Batch, m: Materials) {
  b.add(m.stone, scaleUv(new CylinderGeometry(7.6, 8.2, 0.5, 48), 12, 0.2), 0, 0.4, 0)
  b.add(m.floor, metricDisc(7.2, 4), 0, 0.66, 0, -Math.PI / 2)
  b.add(m.lightWarm, new TorusGeometry(6.9, 0.04, 4, 80), 0, 0.68, 0, Math.PI / 2)
  for (let i = 0; i < 4; i++)
    b.at(0, 0, 0, Math.PI * (0.625 + i * 0.25), () => {
      b.box(m.stone, 1.5, 8.6, 0.6, 0, 4.2, 6.4, -0.2)
      b.box(m.dark, 0.5, 8.2, 0.7, 0, 4.3, 6.38, -0.2)
      b.box(m.lightWarm, 0.06, 6.4, 0.06, 0, 4, 5.98, -0.2)
    })
  b.add(m.dark, new TorusGeometry(5.1, 0.24, 8, 64, Math.PI), 0, 8.1, 0, Math.PI / 2, 0, Math.PI)
  b.add(m.dark, new CylinderGeometry(1.5, 1.9, 0.7, 32), 0, 1, -2)
  b.add(m.lightWarm, new TorusGeometry(1.45, 0.03, 4, 48), 0, 1.37, -2, Math.PI / 2)
  b.at(2.6, 0.66, 1.6, 0.3, () => desk(b, m))
}

/** A field base: domes, habitats, solar panels, masts and lit windows. */
function base(b: Batch, m: Materials, large: boolean) {
  const dome = (x: number, z: number, r: number) =>
    b.at(x, 0.2, z, 0, () => {
      b.add(m.hull, scaleUv(new SphereGeometry(r, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), r, r / 3))
      b.add(m.hullDark, new CylinderGeometry(r + 0.25, r + 0.5, 1, 32), 0, 0.4, 0)
      for (let i = 0; i < 8; i++)
        b.at(0, 0, 0, (i * Math.PI) / 4, () => b.add(m.hullDark, new TorusGeometry(r + 0.04, 0.12, 5, 20, Math.PI / 2), 0, 0, 0, 0, Math.PI / 2))
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.3
        b.box(m.window, 1, 0.5, 0.3, Math.sin(a) * r * 0.94, r * 0.3, Math.cos(a) * r * 0.94, -0.3, a)
      }
    })
  const tube = (x: number, z: number, turn: number, len: number) =>
    b.at(x, 1.9, z, turn, () => {
      b.add(m.hull, scaleUv(new CylinderGeometry(2, 2, len, 24), 1, len / 12), 0, 0, 0, 0, 0, Math.PI / 2)
      for (let k = -1; k <= 1; k++) b.add(m.hullDark, new CylinderGeometry(2.14, 2.14, 0.4, 24), k * len * 0.36, 0, 0, 0, 0, Math.PI / 2)
      for (let k = 0; k < 4; k++) b.box(m.window, 0.8, 0.5, 0.2, -len * 0.3 + k * len * 0.2, 0.5, 1.95)
      for (const k of [-0.36, 0.36]) b.box(m.dark, 0.4, 1.6, 3.4, k * len, -1.6, 0)
    })
  dome(0, -12, large ? 7 : 5)
  tube(-11, -9, 0.35, 11)
  tube(11.5, -10, -0.3, 11)
  if (large) {
    dome(-21, -15, 4.4)
    dome(21, -17, 5)
    tube(0, -24, 0, 14)
  }
  b.box(m.dark, 3.4, 3.6, 1.2, 0, 1.9, large ? -5.2 : -7.2)
  b.box(m.lightBlue, 2.2, 0.08, 0.1, 0, 3.3, large ? -4.56 : -6.56)
  b.box(m.hullDark, 2.2, 2.6, 0.2, 0, 1.6, large ? -4.6 : -6.6)
  for (let i = 0; i < (large ? 5 : 3); i++)
    b.at(-26 - i * 0.5, 0, 4 - i * 6, 0.5, () => {
      b.add(m.steel, new CylinderGeometry(0.12, 0.12, 2.4, 8), 0, 1.4, 0)
      b.box(m.solar, 7, 0.1, 3.6, 0, 2.7, 0, 0.6)
    })
  b.at(17, 0, -2, 0, () => {
    b.add(m.steel, new CylinderGeometry(0.1, 0.28, 13, 8), 0, 6.5, 0)
    for (let i = 0; i < 3; i++) b.box(m.steel, 2.4 - i * 0.6, 0.06, 0.06, 0, 8 + i * 1.6, 0, 0, i)
    b.add(m.lightRed, new SphereGeometry(0.16, 8, 6), 0, 13.1, 0)
  })
  b.at(9, 0.4, 3, 0, () => greebles(b, m, 5, 4, 8, large ? 5 : 6))
  b.add(m.dark, new CylinderGeometry(1.5, 1.9, 0.7, 32), 0, 0.7, 0)
  b.add(m.lightBlue, new TorusGeometry(1.45, 0.03, 4, 48), 0, 1.07, 0, Math.PI / 2)
  b.at(2.7, 0.35, 2.4, 0.3, () => desk(b, m))
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    b.add(m.dark, new CylinderGeometry(0.07, 0.1, 1, 8), s * 4.6, 0.8, 4 + i * 5)
    b.box(m.lightWarm, 0.22, 0.12, 0.22, s * 4.6, 1.34, 4 + i * 5)
  }
}

/** Small lamps along the trail, so the route is always readable. */
function trailLamps(b: Batch, m: Materials, kind: Kind) {
  const trail = kind === 'education' ? edTrail : exTrail
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1]
    const c = trail[i]
    const len = Math.hypot(c.x - a.x, c.z - a.z)
    for (let d = 20; d < len - 14; d += 13) {
      const t = d / len
      const side = Math.round(d / 13) % 2 ? 3.4 : -3.4
      const x = mix(a.x, c.x, t) + ((c.z - a.z) / len) * side
      const z = mix(a.z, c.z, t) - ((c.x - a.x) / len) * side
      const y = groundHeight(kind, x, z)
      b.add(m.dark, new CylinderGeometry(0.05, 0.08, 1.1, 6), x, y + 0.5, z)
      b.box(kind === 'education' ? m.lightWarm : m.lightBlue, 0.16, 0.16, 0.16, x, y + 1.1, z)
    }
  }
}

export function buildPlanet(kind: Kind, m: Materials, sun: Vector3, quality: { grid: number; grass: number; rocks: number; dust: number }) {
  const group = new Group()
  const blockers: Blocker[] = []
  const edu = kind === 'education'
  const ground = terrain(kind, m, quality.grid)
  const sky = skyDome(kind, sun)
  group.add(ground, sky, scatterRocks(kind, m, quality.rocks, blockers))

  const b = new Batch(m.tiles)
  pad(b, m)
  trailLamps(b, m, kind)
  const sites = edu ? educationSites : experienceSites
  sites.forEach((s, i) =>
    b.at(s.x, 0, s.z, s.turn, () => {
      if (edu) pavilion(b, m)
      else base(b, m, i === 0)
    }),
  )
  for (const s of sites) {
    if (edu) {
      blockers.push({ x: s.x, z: s.z - 2, r: 1.9 }, { x: s.x + 2.6, z: s.z + 1.6, r: 0.7 })
      for (let i = 0; i < 4; i++) {
        const a = Math.PI * (0.625 + i * 0.25)
        blockers.push({ x: s.x + Math.sin(a) * 7, z: s.z + Math.cos(a) * 7, r: 0.9 })
      }
    } else {
      blockers.push({ x: s.x, z: s.z, r: 1.9 }, { x: s.x + 2.7, z: s.z + 2.4, r: 0.7 }, { x: s.x, z: s.z - 14, w: 19, d: 8.5 })
      blockers.push({ x: s.x + 9, z: s.z + 3, w: 2.6, d: 2.2 }, { x: s.x + 17, z: s.z - 2, r: 0.4 }, { x: s.x - 27, z: s.z - 4, w: 4, d: 13 })
    }
  }
  group.add(b.build({ cast: true }))

  // The neighbouring world hangs in the sky.
  const moon = makePlanet(edu ? 'experience' : 'education', edu ? 330 : 460, 0.42)
  // Daylight washes out the dark side, as it does with our own Moon.
  moon.traverse((o) => {
    const material = (o as Mesh).material as ShaderMaterial | undefined
    if (material) Object.assign(material, { blending: AdditiveBlending, transparent: true, depthWrite: false })
  })
  moon.position.set(edu ? 1500 : -1900, edu ? 1500 : 1250, edu ? -3600 : -3400)
  group.add(moon)

  let haze: Points | null = null
  if (edu) {
    const water = new Mesh(new PlaneGeometry(420, 420, 1, 1), m.water)
    water.rotation.x = -Math.PI / 2
    water.position.set(-150, WATER_LEVEL, -20)
    water.receiveShadow = true
    group.add(water, grass(kind, quality.grass))
  } else group.add((haze = dust(quality.dust)))

  return {
    group,
    blockers,
    sky,
    update(eye: Vector3) {
      sky.position.copy(eye)
      if (haze) ((haze.material as ShaderMaterial).uniforms.uEye.value as Vector3).copy(eye)
      m.surfaces.water.offset.set(clock.value * 0.008, clock.value * 0.005)
    },
  }
}
export type PlanetZone = ReturnType<typeof buildPlanet>
