import { CanvasTexture, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from 'three'
import { clamp, fbm, noise, seeded } from './noise'

/**
 * Every surface is painted here in code: a colour canvas and a height canvas.
 * Normals and roughness are derived from the height, so they always line up.
 */
export interface Surface {
  map: Texture
  normalMap: Texture
  roughnessMap: Texture
}

type Paint = (c: CanvasRenderingContext2D, h: CanvasRenderingContext2D, s: number, random: () => number) => void

const canvas = (s: number) => {
  const el = document.createElement('canvas')
  el.width = el.height = s
  return el.getContext('2d', { willReadFrequently: true })!
}
const finish = (c: CanvasRenderingContext2D, srgb: boolean) => {
  const t = new CanvasTexture(c.canvas)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
  t.minFilter = LinearMipmapLinearFilter
  t.anisotropy = 8
  return t
}

/** Wear and fine grain are shared by every surface of one size. */
const grainCache = new Map<number, { wear: Float32Array; fine: Float32Array }>()
function grain(s: number) {
  let g = grainCache.get(s)
  if (!g) {
    g = { wear: new Float32Array(s * s), fine: new Float32Array(s * s) }
    for (let y = 0, i = 0; y < s; y++)
      for (let x = 0; x < s; x++, i++) {
        g.wear[i] = fbm((x / s) * 6, (y / s) * 6, 4, 6)
        g.fine[i] = noise((x / s) * 90, (y / s) * 90, 90)
      }
    grainCache.set(s, g)
  }
  return g
}

function surface(s: number, seed: number, depth: number, rough: [number, number], grime: number, paint: Paint): Surface {
  const random = seeded(seed)
  const c = canvas(s)
  const h = canvas(s)
  h.fillStyle = '#808080'
  h.fillRect(0, 0, s, s)
  paint(c, h, s, random)
  const colour = c.getImageData(0, 0, s, s)
  const height = h.getImageData(0, 0, s, s).data
  const n = c.createImageData(s, s)
  const r = c.createImageData(s, s)
  const { wear: wears, fine: fines } = grain(s)
  const at = (x: number, y: number) => height[(((y + s) % s) * s + ((x + s) % s)) * 4]
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const i = (y * s + x) * 4
      const dx = ((at(x - 1, y) - at(x + 1, y)) / 255) * depth
      const dy = ((at(x, y + 1) - at(x, y - 1)) / 255) * depth
      const l = Math.hypot(dx, dy, 1)
      n.data[i] = (dx / l) * 127 + 128
      n.data[i + 1] = (-dy / l) * 127 + 128
      n.data[i + 2] = (1 / l) * 127 + 128
      n.data[i + 3] = r.data[i + 3] = 255
      const wear = wears[i / 4]
      const fine = fines[i / 4]
      const k = 1 - grime * clamp((wear - 0.45) * 2.4) - grime * 0.18 * fine
      for (let q = 0; q < 3; q++) colour.data[i + q] *= k
      r.data[i + 1] = 255 * clamp(rough[0] + (rough[1] - rough[0]) * (wear * 0.8 + fine * 0.2))
    }
  c.putImageData(colour, 0, 0)
  const nc = canvas(s)
  nc.putImageData(n, 0, 0)
  const rc = canvas(s)
  rc.putImageData(r, 0, 0)
  return { map: finish(c, true), normalMap: finish(nc, false), roughnessMap: finish(rc, false) }
}

const grey = (v: number) => `rgb(${v},${v},${v})`
/** A raised or sunken plate with bevelled edges. */
function plate(h: CanvasRenderingContext2D, x: number, y: number, w: number, d: number, v: number, bevel = 5) {
  for (let i = 0; i <= bevel; i++) {
    h.fillStyle = grey(60 + ((v - 60) * i) / bevel)
    h.fillRect(x + i, y + i, w - i * 2, d - i * 2)
  }
}
const bolt = (h: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  h.fillStyle = grey(190)
  h.beginPath()
  h.arc(x, y, r, 0, 7)
  h.fill()
}

export const makeSurfaces = (s: number) => ({
  /** Interior wall: large moulded panels with service hatches. One tile is 4 m. */
  wall: surface(s, 3, 4, [0.34, 0.62], 0.16, (c, h, s, random) => {
    const u = s / 8
    c.fillStyle = '#aab2bd'
    c.fillRect(0, 0, s, s)
    const cells = [[0, 0, 4, 3], [4, 0, 4, 3], [0, 3, 3, 3], [3, 3, 5, 3], [0, 6, 8, 2]]
    for (const [x, y, w, d] of cells) {
      const v = 160 + random() * 22
      c.fillStyle = `rgb(${v},${v + 5},${v + 12})`
      c.fillRect(x * u + 2, y * u + 2, w * u - 4, d * u - 4)
      plate(h, x * u, y * u, w * u, d * u, 128, 6)
      for (const bx of [x * u + 16, (x + w) * u - 16]) for (const by of [y * u + 16, (y + d) * u - 16]) bolt(h, bx, by, 3)
    }
    plate(h, 3.6 * u, 3.6 * u, 1.8 * u, 1.8 * u, 170, 5)
    c.fillStyle = '#59616d'
    for (let i = 0; i < 7; i++) {
      c.fillRect(5.9 * u, (3.6 + i * 0.26) * u, 1.6 * u, 0.12 * u)
      h.fillStyle = grey(50)
      h.fillRect(5.9 * u, (3.6 + i * 0.26) * u, 1.6 * u, 0.12 * u)
    }
    c.fillStyle = '#444b56'
    c.fillRect(0, 6.15 * u, s, 0.16 * u)
  }),
  /** Dark machined metal for frames, ribs and machinery. One tile is 2 m. */
  dark: surface(s / 2, 5, 3.4, [0.3, 0.55], 0.2, (c, h, s, random) => {
    c.fillStyle = '#3a414c'
    c.fillRect(0, 0, s, s)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        const v = 52 + random() * 16
        c.fillStyle = `rgb(${v},${v + 5},${v + 13})`
        c.fillRect((i * s) / 4 + 2, (j * s) / 2 + 2, s / 4 - 4, s / 2 - 4)
        plate(h, (i * s) / 4, (j * s) / 2, s / 4, s / 2, 130, 4)
        bolt(h, (i * s) / 4 + 12, (j * s) / 2 + 12, 3)
        bolt(h, ((i + 1) * s) / 4 - 12, ((j + 1) * s) / 2 - 12, 3)
      }
  }),
  /** Deck plates. One tile is 4 m. */
  floor: surface(s, 9, 3, [0.16, 0.46], 0.26, (c, h, s, random) => {
    const u = s / 4
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const v = 66 + random() * 16
        c.fillStyle = `rgb(${v},${v + 5},${v + 12})`
        c.fillRect(i * u, j * u, u, u)
        plate(h, i * u, j * u, u, u, 128, 3)
        if ((i + j) % 4 === 0) {
          h.fillStyle = grey(168)
          for (let a = 0; a < 9; a++)
            for (let b = 0; b < 9; b++) {
              h.save()
              h.translate(i * u + (a + 1) * (u / 10), j * u + (b + 1) * (u / 10))
              h.rotate((a + b) % 2 ? 0.785 : -0.785)
              h.fillRect(-u / 34, -u / 110, u / 17, u / 55)
              h.restore()
            }
        }
      }
  }),
  /** Exterior hull with irregular thermal tiles. One tile is 12 m. */
  hull: surface(s, 17, 3.2, [0.36, 0.62], 0.22, (c, h, s, random) => {
    c.fillStyle = '#9299a4'
    c.fillRect(0, 0, s, s)
    const split = (x: number, y: number, w: number, d: number, n: number) => {
      if (n === 0 || (n < 4 && random() < 0.22)) {
        const v = 164 + random() * 20
        c.fillStyle = random() < 0.035 ? '#868e9a' : `rgb(${v},${v + 3},${v + 9})`
        c.fillRect(x + 1, y + 1, w - 2, d - 2)
        plate(h, x, y, w, d, 108 + random() * 60, 2)
        return
      }
      const k = 0.3 + random() * 0.4
      if (w > d) {
        split(x, y, w * k, d, n - 1)
        split(x + w * k, y, w * (1 - k), d, n - 1)
      } else {
        split(x, y, w, d * k, n - 1)
        split(x, y + d * k, w, d * (1 - k), n - 1)
      }
    }
    split(0, 0, s, s, 8)
  }),
  /** Woven pressure-suit fabric. */
  fabric: surface(s / 2, 23, 1.6, [0.72, 0.92], 0.14, (c, h, s) => {
    c.fillStyle = '#e3e5e8'
    c.fillRect(0, 0, s, s)
    for (let y = 0; y < s; y += 4)
      for (let x = 0; x < s; x += 4) {
        h.fillStyle = grey((x / 4 + y / 4) % 2 ? 150 : 104)
        h.fillRect(x, y, 3, 3)
      }
  }),
  /** Solar cells. */
  solar: surface(s / 2, 31, 2, [0.16, 0.3], 0.1, (c, h, s, random) => {
    const u = s / 8
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        const v = random() * 14
        c.fillStyle = `rgb(${14 + v},${26 + v},${66 + v * 2})`
        c.fillRect(i * u, j * u, u, u)
        c.strokeStyle = '#8d97ab'
        c.lineWidth = 2
        c.strokeRect(i * u, j * u, u, u)
        plate(h, i * u, j * u, u, u, 128, 2)
      }
  }),
  /** Loose ground, tinted by the terrain's own colours. One tile is 5 m. */
  ground: surface(s, 41, 5, [0.82, 1], 0.1, (c, h, s, random) => {
    const a = c.createImageData(s, s)
    const b = h.createImageData(s, s)
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const i = (y * s + x) * 4
        const n = fbm((x / s) * 8, (y / s) * 8, 6, 8)
        const v = 196 + n * 48
        a.data[i] = a.data[i + 1] = a.data[i + 2] = v
        b.data[i] = b.data[i + 1] = b.data[i + 2] = 40 + n * 150
        a.data[i + 3] = b.data[i + 3] = 255
      }
    c.putImageData(a, 0, 0)
    h.putImageData(b, 0, 0)
    for (let i = 0; i < 260; i++) {
      const x = random() * s
      const y = random() * s
      const r = 1 + random() ** 3 * 9
      const v = 150 + random() * 70
      h.fillStyle = grey(v)
      c.fillStyle = `rgba(${v},${v},${v},.55)`
      for (const q of [c, h]) {
        q.beginPath()
        q.ellipse(x, y, r, r * 0.8, random() * 3, 0, 7)
        q.fill()
      }
    }
  }),
})
export type Surfaces = ReturnType<typeof makeSurfaces>

/** A texture drawn once with the page's own fonts. */
export function drawing(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  paint(el.getContext('2d')!)
  const t = new CanvasTexture(el)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}
export const SANS = '"Plus Jakarta Sans Variable", system-ui, sans-serif'
export const MONO = '"JetBrains Mono Variable", ui-monospace, monospace'

/** Word-wraps text and returns the y of the next line. */
export function wrapText(c: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, line: number, limit = 99) {
  let row = ''
  let used = 0
  for (const word of text.split(' ')) {
    const next = row ? `${row} ${word}` : word
    if (row && c.measureText(next).width > width) {
      if (++used === limit) {
        c.fillText(`${row}…`, x, y)
        return y + line
      }
      c.fillText(row, x, y)
      y += line
      row = word
    } else row = next
  }
  c.fillText(row, x, y)
  return y + line
}
