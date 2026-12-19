/** Deterministic noise shared by terrain, textures and scatter. */
export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const hash = (x: number, y: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
/** Value noise, 0 to 1. With `wrap` the result tiles every `wrap` cells. */
export function noise(x: number, y: number, wrap = 0) {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const fx = x - i
  const fy = y - j
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const w = (n: number) => (wrap ? ((n % wrap) + wrap) % wrap : n)
  const a = hash(w(i), w(j))
  const b = hash(w(i + 1), w(j))
  const c = hash(w(i), w(j + 1))
  const d = hash(w(i + 1), w(j + 1))
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
export function fbm(x: number, y: number, octaves: number, wrap = 0) {
  let sum = 0
  let amp = 0.5
  let w = wrap
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(x, y, w)
    x *= 2
    y *= 2
    w *= 2
    amp /= 2
  }
  return sum / (1 - 2 ** -octaves)
}
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
/** Frame-rate independent easing factor. */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)
