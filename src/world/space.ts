import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  Color,
  CubeCamera,
  Float32BufferAttribute,
  Group,
  HalfFloatType,
  InstancedMesh,
  Matrix4,
  Mesh,
  NoToneMapping,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLCubeRenderTarget,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three'
import { SPACE, SUN } from './layout'
import { clock, type Materials } from './materials'
import { seeded } from './noise'
import { boulder } from './parts'

export const sunDirection = new Vector3(...SUN).normalize()

const NOISE = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vnoise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p, int n) { float a = 0.5, s = 0.0; for (int i = 0; i < 8; i++) { if (i >= n) break; s += a * vnoise(p); p = p * 2.03 + 4.1; a *= 0.5; } return s; }
`

/** Compiles a scene for off-screen baking without blocking the page. */
export async function warm(gl: WebGLRenderer, ...scenes: Scene[]) {
  const target = new WebGLRenderTarget(4, 4, { type: HalfFloatType })
  const { toneMapping } = gl
  const camera = new PerspectiveCamera()
  gl.toneMapping = NoToneMapping
  gl.setRenderTarget(target)
  const all = scenes.map((s) => gl.compileAsync(s, camera))
  gl.setRenderTarget(null)
  gl.toneMapping = toneMapping
  await Promise.all(all)
  target.dispose()
}

/** The Milky Way is computed once into a cube map, then costs nothing. */
export function makeSkyBake(gl: WebGLRenderer, size: number) {
  const target = new WebGLCubeRenderTarget(size, { type: HalfFloatType, generateMipmaps: false })
  const scene = new Scene()
  const dome = new Mesh(
    new SphereGeometry(10, 48, 32),
    new ShaderMaterial({
      side: BackSide,
      vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        ${NOISE}
        void main() {
          vec3 d = normalize(vDir);
          vec3 axis = normalize(vec3(0.35, 0.82, 0.45));
          float lat = dot(d, axis);
          float core = pow(max(0.0, dot(d, normalize(cross(axis, vec3(0.4, 0.1, 1.0))))), 3.0);
          float n = fbm(d * 3.0 + 2.0, 7);
          float band = exp(-pow((lat + (n - 0.5) * 0.24) * 4.6, 2.0));
          float dust = smoothstep(0.42, 0.68, fbm(d * 6.5 + 9.0, 8)) * exp(-pow(lat * 7.5, 2.0));
          vec3 c = vec3(0.0016, 0.0024, 0.0046);
          c += mix(vec3(0.030, 0.040, 0.066), vec3(0.115, 0.080, 0.052), core) * band * (0.35 + n * 1.2);
          c *= 1.0 - dust * 0.85;
          c += vec3(0.020, 0.010, 0.026) * pow(fbm(d * 2.1 + 21.0, 6), 4.0) * 3.0;
          float grain = step(0.9975, hash(floor(d * 420.0))) * (0.15 + band * 0.5);
          gl_FragColor = vec4(c + grain * 0.35, 1.0);
        }`,
    }),
  )
  scene.add(dome)
  const ready = warm(gl, scene)
  return async () => {
    await ready
    new CubeCamera(0.1, 20, target).update(gl, scene)
    dome.geometry.dispose()
    return target.texture
  }
}

/** Bright individual stars that stay sharp at any resolution. */
function stars(count: number) {
  const r = seeded(99)
  const p = new Float32Array(count * 3)
  const s = new Float32Array(count)
  const c = new Float32Array(count * 3)
  const tint = [new Color(0xbfd3ff), new Color(0xffffff), new Color(0xffe3bd), new Color(0xffc99a)]
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2
    const y = r() * 2 - 1
    const q = Math.sqrt(1 - y * y)
    p.set([Math.cos(a) * q * 7000, y * 7000, Math.sin(a) * q * 7000], i * 3)
    s[i] = 0.7 + r() ** 9 * 3.4
    tint[Math.floor(r() * 4)].toArray(c, i * 3)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p, 3))
  g.setAttribute('aSize', new Float32BufferAttribute(s, 1))
  g.setAttribute('aTint', new Float32BufferAttribute(c, 3))
  const material = new ShaderMaterial({
    uniforms: { uRatio: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `attribute float aSize; attribute vec3 aTint; uniform float uRatio; varying vec3 vTint; varying float vPower;
      void main() { vTint = aTint; vPower = min(1.0, aSize * 0.6); gl_PointSize = max(1.3, aSize) * uRatio * 1.25; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vTint; varying float vPower;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vTint * vPower * 1.4, smoothstep(1.0, 0.1, d)); }`,
  })
  const points = new Points(g, material)
  points.frustumCulled = false
  return points
}

const PLANET_VERTEX = /* glsl */ `
  varying vec3 vNormalW, vWorld, vLocal; varying vec2 vUv;
  void main() {
    vUv = uv; vLocal = normalize(position);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`

function atmosphere(radius: number, colour: number, power: number, sun = sunDirection) {
  return new Mesh(
    new SphereGeometry(radius, 64, 48),
    new ShaderMaterial({
      uniforms: { uSun: { value: sun }, uColour: { value: new Color(colour) }, uPower: { value: power } },
      side: BackSide,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: PLANET_VERTEX,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun, uColour; uniform float uPower;
        varying vec3 vNormalW, vWorld;
        void main() {
          vec3 v = normalize(cameraPosition - vWorld);
          float rim = max(0.0, -dot(vNormalW, v));
          float day = smoothstep(-0.35, 0.5, dot(vNormalW, uSun));
          gl_FragColor = vec4(uColour * (pow(rim, 3.2) * day * uPower), 1.0);
        }`,
    }),
  )
}

export function makeEarth(day: Texture, data: Texture, radius: number) {
  const g = new Group()
  const globe = new Mesh(
    new SphereGeometry(radius, 128, 96),
    new ShaderMaterial({
      uniforms: { uDay: { value: day }, uData: { value: data }, uSun: { value: sunDirection }, uTime: clock },
      vertexShader: PLANET_VERTEX,
      fragmentShader: /* glsl */ `
        uniform sampler2D uDay, uData; uniform vec3 uSun; uniform float uTime;
        varying vec3 vNormalW, vWorld; varying vec2 vUv;
        void main() {
          vec3 n = normalize(vNormalW), v = normalize(cameraPosition - vWorld);
          vec2 drift = vec2(uTime * 0.00022, 0.0);
          vec3 data = texture2D(uData, vUv).rgb;
          float cloud = texture2D(uData, vUv + drift).b;
          float shade = texture2D(uData, vUv + drift + vec2(0.0014, -0.0011)).b;
          float light = dot(n, uSun);
          float lit = smoothstep(-0.12, 0.55, light);
          vec3 c = texture2D(uDay, vUv).rgb * 1.25 * (1.0 - shade * 0.5);
          float glint = pow(max(0.0, dot(reflect(-uSun, n), v)), 90.0) * data.r * (1.0 - cloud);
          c += vec3(1.0, 0.86, 0.62) * glint * 0.75;
          c = mix(c, vec3(0.94, 0.96, 1.0), cloud * cloud * 0.9);
          c *= mix(vec3(1.0, 0.56, 0.32), vec3(1.0), smoothstep(0.0, 0.35, light)) * lit * 1.15;
          c += vec3(1.0, 0.66, 0.30) * data.g * smoothstep(0.06, -0.14, light) * (1.0 - cloud * 0.8) * 0.9;
          float rim = pow(1.0 - max(0.0, dot(n, v)), 3.0);
          c += vec3(0.20, 0.46, 1.0) * rim * smoothstep(-0.2, 0.4, light) * 0.85;
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  )
  // Turns India towards the station.
  globe.rotation.set(0.1, 0.36, 0)
  g.add(globe, atmosphere(radius * 1.045, 0x4d8dff, 5.5))
  return g
}

/** Procedural worlds, coloured like the surfaces you land on. */
export function makePlanet(kind: 'education' | 'experience', radius: number, gain = 1) {
  const g = new Group()
  const edu = kind === 'education'
  // Lit a little from the station's side, so the destination is visible before you leave.
  const s = SPACE[kind]
  const light = sunDirection.clone().add(new Vector3(-s.x, 260, -s.z).normalize().multiplyScalar(1.15)).normalize()
  const globe = new Mesh(
    new SphereGeometry(radius, 96, 64),
    new ShaderMaterial({
      uniforms: { uSun: { value: light }, uTime: clock },
      vertexShader: PLANET_VERTEX,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun; uniform float uTime;
        varying vec3 vNormalW, vWorld, vLocal;
        ${NOISE}
        void main() {
          vec3 p = vLocal;
          float h = fbm(p * 3.0 + 3.0, 7);
          float e = fbm((p + uSun * 0.016) * 3.0 + 3.0, 7);
          vec3 n = normalize(vNormalW);
          float light = dot(n, uSun) + (h - e) * 2.4;
          ${
            edu
              ? `float sea = smoothstep(0.47, 0.455, h);
          vec3 c = mix(vec3(0.16, 0.24, 0.12), vec3(0.44, 0.39, 0.22), smoothstep(0.5, 0.64, h));
          c = mix(c, vec3(0.80, 0.82, 0.84), smoothstep(0.66, 0.74, h + abs(p.y) * 0.16));
          c = mix(c, vec3(0.018, 0.13, 0.16), sea);
          float cl = smoothstep(0.5, 0.74, fbm(p * vec3(3.4, 6.0, 3.4) + fbm(p * 2.4, 3) * 2.0 + uTime * 0.004, 6));
          c = mix(c, vec3(0.95, 0.93, 0.88), cl * 0.85);`
              : `vec3 c = mix(vec3(0.24, 0.09, 0.05), vec3(0.62, 0.30, 0.15), smoothstep(0.34, 0.62, h));
          float crater = smoothstep(0.62, 0.75, vnoise(p * 15.0));
          c *= 1.0 - crater * 0.35;
          c = mix(c, vec3(0.83, 0.66, 0.49), smoothstep(0.55, 0.75, fbm(p * vec3(2.0, 9.0, 2.0) + 5.0, 5)) * 0.6);
          c = mix(c, vec3(0.9, 0.88, 0.86), smoothstep(0.86, 0.93, abs(p.y) + (h - 0.5) * 0.2));`
          }
          float rim = pow(1.0 - max(0.0, dot(n, normalize(cameraPosition - vWorld))), 2.6);
          c *= smoothstep(-0.08, 0.7, light) * 1.5;
          c += ${edu ? 'vec3(0.35, 0.65, 0.62)' : 'vec3(0.72, 0.36, 0.2)'} * rim * smoothstep(-0.2, 0.5, dot(n, uSun)) * 0.7;
          gl_FragColor = vec4(c * ${gain.toFixed(2)}, 1.0);
        }`,
    }),
  )
  g.add(globe, atmosphere(radius * 1.06, edu ? 0x62c9c0 : 0xd8683a, (edu ? 3.4 : 2.4) * gain, light))
  return g
}

export function makeSun(size: number) {
  const mesh = new Mesh(
    new PlaneGeometry(size, size),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0; float d = length(p);
          float disc = smoothstep(0.066, 0.05, d) * 9.0;
          float halo = pow(max(0.0, 1.0 - d), 5.0) * 0.55 + 0.012 / (d + 0.02) * max(0.0, 1.0 - d);
          float ray = exp(-abs(p.y) * 46.0) * pow(max(0.0, 1.0 - abs(p.x)), 4.0) * 0.16;
          gl_FragColor = vec4(vec3(1.0, 0.93, 0.82) * (disc + halo + ray), 1.0);
        }`,
    }),
  )
  mesh.frustumCulled = false
  return mesh
}

export function buildSpace(m: Materials, day: Texture, data: Texture, rich: boolean) {
  const group = new Group()
  const sky = new Object3D()
  const points = stars(rich ? 5200 : 2600)
  const sun = makeSun(2600)
  sun.position.copy(sunDirection).multiplyScalar(6000)
  sun.lookAt(0, 0, 0)
  sky.add(points, sun)

  const earth = makeEarth(day, data, SPACE.earth.r)
  earth.position.set(SPACE.earth.x, SPACE.earth.y, SPACE.earth.z)
  const planets = (['education', 'experience'] as const).map((kind) => {
    const s = SPACE[kind]
    const p = makePlanet(kind, s.r)
    p.position.set(s.x, s.y, s.z)
    group.add(p)
    return p
  })
  group.add(earth)

  // A loose stream of asteroids gives the flight to the desert world some depth.
  const r = seeded(12)
  const rocks = [1, 2, 3].map((k) => {
    const mesh = new InstancedMesh(boulder(k + 60, 2), m.rock, rich ? 70 : 30)
    const q = new Quaternion()
    for (let i = 0; i < mesh.count; i++) {
      const t = r()
      const size = 1 + r() ** 4 * 17
      mesh.setMatrixAt(
        i,
        new Matrix4().compose(
          new Vector3(260 + t * 420 + (r() - 0.5) * 260, -40 + (r() - 0.5) * 130, -420 - t * 560 + (r() - 0.5) * 260),
          q.set(r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
          new Vector3(size, size * (0.7 + r() * 0.5), size),
        ),
      )
    }
    mesh.computeBoundingSphere()
    group.add(mesh)
    return mesh
  })

  return {
    group,
    sky,
    update(camera: Object3D, ratio: number) {
      sky.position.copy(camera.position)
      ;(points.material as ShaderMaterial).uniforms.uRatio.value = ratio
      for (const p of planets) p.rotation.y = clock.value * 0.004
      for (const mesh of rocks) mesh.rotation.y = 0
    },
  }
}
