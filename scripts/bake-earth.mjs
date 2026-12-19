// Bakes public/earth-day.webp and public/earth-data.webp (R ocean, G city glow,
// B cloud) from Natural Earth coastlines, which are in the public domain.
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { feature } from 'topojson-client'

const W = 3072
const H = 1536
const topo = JSON.parse(await readFile('node_modules/world-atlas/land-50m.json', 'utf8'))
const land = feature(topo, topo.objects.land)
let d = ''
for (const f of land.features ?? [land])
  for (const polygon of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)
    for (const ring of polygon)
    {
      // Follow the coast across the date line, then draw it on both edges of the map.
      let turn = 0
      const line = ring.map(([x, y], i) => {
        if (i && x - ring[i - 1][0] > 180) turn -= 360
        if (i && x - ring[i - 1][0] < -180) turn += 360
        return [x + turn, y]
      })
      // Antarctica circles the pole, so close it underneath.
      if (turn) line.push([line.at(-1)[0], -91], [line[0][0], -91])
      for (const shift of [-360, 0, 360])
        d += 'M' + line.map(([x, y]) => `${(((x + shift + 180) / 360) * W).toFixed(1)} ${(((90 - y) / 180) * H).toFixed(1)}`).join('L') + 'Z'
    }
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/><path fill="#fff" fill-rule="nonzero" d="${d}"/></svg>`
const mask = await sharp(Buffer.from(svg)).removeAlpha().extractChannel(0).raw().toBuffer()
const near = await sharp(Buffer.from(svg)).removeAlpha().extractChannel(0).blur(9).raw().toBuffer()

const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1640531526)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
const noise = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  const s = (t) => t * t * (3 - 2 * t)
  const u = s(x - i), v = s(y - j), w = s(z - k)
  const l = (a, b, t) => a + (b - a) * t
  const p = (a, b, c) => hash(i + a, j + b, k + c)
  return l(l(l(p(0, 0, 0), p(1, 0, 0), u), l(p(0, 1, 0), p(1, 1, 0), u), v), l(l(p(0, 0, 1), p(1, 0, 1), u), l(p(0, 1, 1), p(1, 1, 1), u), v), w)
}
const fbm = (x, y, z, n) => {
  let a = 0.5, s = 0
  for (let i = 0; i < n; i++) { s += a * noise(x, y, z); x = x * 2.03 + 7; y = y * 2.03 + 3; z = z * 2.03 + 5; a /= 2 }
  return s
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t)
const day = Buffer.alloc(W * H * 3)
const data = Buffer.alloc(W * H * 3)
for (let y = 0; y < H; y++) {
  const lat = 90 - ((y + 0.5) / H) * 180
  const c = Math.cos((lat * Math.PI) / 180), sy = Math.sin((lat * Math.PI) / 180)
  for (let x = 0; x < W; x++) {
    const i = y * W + x
    const lon = ((x + 0.5) / W) * Math.PI * 2
    const px = Math.cos(lon) * c, pz = Math.sin(lon) * c
    const isLand = mask[i] / 255
    const coast = near[i] / 255
    const n = fbm(px * 6 + 9, sy * 6 + 9, pz * 6 + 9, 6)
    const a = Math.abs(lat)
    const dry = smooth(0.3, 0.62, Math.exp(-(((a - 23) / 11) ** 2)) * 0.66 + (n - 0.5) * 2.2)
    let col = mix([40, 62, 34], [74, 86, 50], smooth(0.35, 0.65, n))
    col = mix(col, [178, 148, 98], dry)
    col = mix(col, [84, 88, 66], smooth(46, 62, a + (n - 0.5) * 22))
    col = mix(col, [118, 100, 80], smooth(0.58, 0.72, n) * 0.6)
    col = mix(col, [236, 241, 246], smooth(64, 72, a + (n - 0.5) * 18))
    let sea = mix([5, 18, 46], [16, 62, 92], smooth(0.02, 0.5, coast))
    sea = mix(sea, [225, 233, 240], smooth(74, 80, a + (n - 0.5) * 14))
    const out = mix(sea, col, isLand)
    const shade = 0.82 + n * 0.36
    for (let k = 0; k < 3; k++) day[i * 3 + k] = Math.min(255, out[k] * shade)
    data[i * 3] = 255 - mask[i]
    const town = fbm(px * 60 + 4, sy * 60 + 4, pz * 60 + 4, 3)
    data[i * 3 + 1] = 255 * isLand * smooth(0.5, 0.66, town) * smooth(60, 48, a) * (1 - dry * 0.8) * smooth(0.44, 0.56, fbm(px * 5 + 30, sy * 5, pz * 5, 4))
    const wx = fbm(px * 2.2, sy * 4, pz * 2.2, 3) * 1.6
    const cl = fbm(px * 3.2 + wx, sy * 5.4 + wx, pz * 3.2 - wx, 7)
    data[i * 3 + 2] = 255 * smooth(0.47, 0.72, cl + 0.05 * Math.cos((a / 90) * 9))
  }
}
const raw = { raw: { width: W, height: H, channels: 3 } }
await sharp(day, raw).webp({ quality: 80 }).toFile('public/earth-day.webp')
await sharp(data, raw).webp({ quality: 78 }).toFile('public/earth-data.webp')
console.log('Baked Earth textures')
