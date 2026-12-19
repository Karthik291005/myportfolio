import {
  AdditiveBlending,
  Color,
  DoubleSide,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  ShaderMaterial,
  Vector2,
  type Material,
  type Texture,
} from 'three'
import { makeSurfaces, type Surface } from './textures'

const std = (s: Surface | null, o: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial({ ...(s ?? {}), ...o })
const glow = (hex: number, power: number) => new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(power) })

export function makeMaterials(textureSize: number) {
  const surfaces = makeSurfaces(textureSize)
  // The lake borrows the ground's bumps as slow ripples.
  const water = surfaces.ground.normalMap.clone()
  water.repeat.set(24, 24)
  const s = { ...surfaces, water }
  const mats = {
    wall: std(s.wall, { metalness: 0.25, color: 0xc4ccd6 }),
    wallIn: std(s.wall, { metalness: 0.25, color: 0xb4bcc8, side: DoubleSide }),
    dark: std(s.dark, { metalness: 0.75, color: 0xb0b8c4 }),
    floor: std(s.floor, { metalness: 0.65, color: 0xc0c8d2 }),
    hull: std(s.hull, { metalness: 0.28, color: 0xe2e5ea }),
    hullDark: std(s.hull, { metalness: 0.7, color: 0x59616d }),
    solar: std(s.solar, { metalness: 0.6, color: 0xffffff }),
    foil: std(s.ground, { metalness: 1, color: 0xc8923a, roughness: 0.34, normalScale: new Vector2(0.5, 0.5) }),
    fabric: std(s.fabric, { metalness: 0, color: 0xe9ebee, roughness: 1 }),
    fabricGrey: std(s.fabric, { metalness: 0, color: 0x6a7380, roughness: 1 }),
    rubber: std(null, { color: 0x1a1d22, roughness: 0.78, metalness: 0.1 }),
    steel: std(null, { color: 0xb6bec8, roughness: 0.28, metalness: 1 }),
    paint: std(s.dark, { color: 0xd98a2b, metalness: 0.35 }),
    black: std(null, { color: 0x090b10, roughness: 0.25, metalness: 0.5 }),
    gold: std(null, { color: 0xe0ac4d, roughness: 0.22, metalness: 1 }),
    silver: std(null, { color: 0xd5dbe3, roughness: 0.2, metalness: 1 }),
    visor: new MeshPhysicalMaterial({ color: 0xb8801f, metalness: 1, roughness: 0.07, clearcoat: 1, envMapIntensity: 1.5 }),
    glass: new MeshPhysicalMaterial({ color: 0x9fc4dd, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.13, envMapIntensity: 1.4, depthWrite: false }),
    canopy: new MeshPhysicalMaterial({ color: 0x18222e, metalness: 0.4, roughness: 0.05, transparent: true, opacity: 0.5, envMapIntensity: 1.6, depthWrite: false, side: DoubleSide }),
    light: glow(0xf2f7ff, 1.7),
    lightDim: glow(0xb9d4f2, 0.75),
    lightWarm: glow(0xffc987, 1.5),
    lightBlue: glow(0x4fb4ff, 1.5),
    lightRed: glow(0xff4a30, 1.6),
    window: glow(0xffe2b0, 0.85),
    rock: std(s.ground, { metalness: 0, color: 0xd8d2c8, flatShading: false }),
    stone: std(s.ground, { metalness: 0.05, color: 0xb9b1a2, roughness: 0.8 }),
    water: std(null, { color: 0x1b6672, normalMap: s.water, normalScale: new Vector2(0.22, 0.22), metalness: 0, roughness: 0.05, transparent: true, opacity: 0.9 }),
  }
  const tiles = new Map<Material, number>([
    [mats.wall, 4],
    [mats.wallIn, 4],
    [mats.dark, 2],
    [mats.floor, 4],
    [mats.hull, 12],
    [mats.hullDark, 12],
    [mats.solar, 6],
    [mats.paint, 2],
    [mats.fabric, 0.4],
    [mats.fabricGrey, 0.5],
    [mats.foil, 2],
    [mats.stone, 3],
  ])
  return { ...mats, surfaces: s, tiles }
}
export type Materials = ReturnType<typeof makeMaterials>

export const clock = { value: 0 }

/** A readable projection: dark backing, fine scan lines, soft edges. */
export function hologram(map: Texture, tint = 0x8fd0ff, strength = 1) {
  return new ShaderMaterial({
    uniforms: { uMap: { value: map }, uTint: { value: new Color(tint) }, uTime: clock, uOn: { value: strength } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uTint; uniform float uTime, uOn;
      varying vec2 vUv;
      void main() {
        vec2 uv = gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y);
        vec4 t = texture2D(uMap, uv);
        float line = 0.94 + 0.06 * sin(vUv.y * 620.0);
        float sweep = smoothstep(0.06, 0.0, abs(fract(vUv.y - uTime * 0.07) - 0.5)) * 0.06;
        vec2 e = min(vUv, 1.0 - vUv);
        float edge = smoothstep(0.0, 0.012, min(e.x, e.y));
        vec3 c = mix(vec3(0.012, 0.03, 0.06), t.rgb * 1.25, t.a) * line + uTint * sweep;
        gl_FragColor = vec4(c, (0.62 + 0.36 * t.a) * edge * uOn);
        #include <colorspace_fragment>
      }`,
  })
}

/** The cone of light under a projection. */
export const beam = (hex: number, strength: number) =>
  new ShaderMaterial({
    uniforms: { uTint: { value: new Color(hex) }, uPower: { value: strength } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying float vFace;
      void main() {
        vUv = uv;
        vec3 n = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vFace = abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint; uniform float uPower;
      varying vec2 vUv; varying float vFace;
      void main() { gl_FragColor = vec4(uTint, pow(1.0 - vUv.y, 1.6) * vFace * uPower); }`,
  })

/** The pressure curtain across the hangar mouth. */
export const curtain = () =>
  new ShaderMaterial({
    uniforms: { uTime: clock },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec2 vUv;
      void main() {
        vec2 e = min(vUv * vec2(2.6, 2.0), (1.0 - vUv) * vec2(2.6, 2.0));
        float edge = exp(-min(e.x, e.y) * 9.0);
        float wave = 0.5 + 0.5 * sin(vUv.y * 60.0 + sin(vUv.x * 18.0 + uTime) * 2.0 - uTime * 1.6);
        gl_FragColor = vec4(vec3(0.25, 0.6, 1.0), edge * 0.5 + wave * 0.008);
      }`,
  })

