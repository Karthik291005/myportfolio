import { MeshBasicMaterial, SRGBColorSpace, TextureLoader, type Texture } from 'three'
import { MONO, SANS, drawing, wrapText } from './textures'

interface Screen {
  w?: number
  h?: number
  kicker?: string
  title: string
  size?: number
  body?: string[]
  text?: number
  foot?: string
  accent?: string
  clear?: boolean
}
/** Text for a hologram or wall display. Everything passed in comes from src/content. */
export function screen({ w = 1024, h = 640, kicker, title, size = 64, body = [], text = 32, foot, accent = '#ffb45c', clear = true }: Screen) {
  return drawing(w, h, (c) => {
    if (!clear) {
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#0c1726')
      g.addColorStop(1, '#070d17')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
    }
    const m = 56
    if (clear) {
      c.fillStyle = 'rgba(8,24,42,.72)'
      c.fillRect(18, 18, w - 36, h - 36)
    }
    c.strokeStyle = 'rgba(143,208,255,.55)'
    c.lineWidth = 2
    c.strokeRect(18, 18, w - 36, h - 36)
    c.fillStyle = accent
    c.fillRect(18, 18, 90, 5)
    c.textBaseline = 'alphabetic'
    let y = m + 34
    if (kicker) {
      c.font = `500 26px ${MONO}`
      c.fillText(kicker, m, y)
      y += size + 14
    } else y += size * 0.6
    c.fillStyle = '#f3f8ff'
    c.font = `600 ${size}px ${SANS}`
    y = wrapText(c, title, m, y, w - m * 2, size * 1.14, 3) + 10
    c.font = `500 ${text}px ${SANS}`
    c.fillStyle = '#c3d4e8'
    for (const p of body) y = wrapText(c, p, m, y, w - m * 2, text * 1.35, 4) + 12
    if (foot) {
      c.font = `500 26px ${MONO}`
      c.fillStyle = '#8fd0ff'
      c.fillText(foot, m, h - m)
    }
  })
}

/** A slim sign above a door or a display. */
export const sign = (text: string, w = 1024, h = 128, size = 62) =>
  drawing(w, h, (c) => {
    c.font = `600 ${size}px ${SANS}`
    c.fillStyle = '#eef5ff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, w / 2, h / 2 + 4)
  })

export const lit = (map: Texture, level = 1) => {
  const m = new MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  m.color.setScalar(level)
  return m
}
const loader = new TextureLoader()
export const image = (path: string) =>
  loader.loadAsync(import.meta.env.BASE_URL + path).then((t) => {
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 8
    return t
  })

/** Original diagrams for the three projects that have no public demo. */
export const artwork = (kind: 'chat' | 'crystal' | 'elevator') =>
  drawing(1024, 640, (c) => {
    c.fillStyle = '#0a1422'
    c.fillRect(0, 0, 1024, 640)
    c.strokeStyle = 'rgba(120,170,220,.12)'
    for (let x = 0; x < 1024; x += 32) c.strokeRect(x, -1, 32, 642)
    c.lineWidth = 3
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const box = (t: string, x: number, y: number, w: number, h: number, hot = false) => {
      c.fillStyle = hot ? '#3b2a12' : '#13263d'
      c.strokeStyle = hot ? '#ffb45c' : '#6fb4ea'
      c.beginPath()
      c.roundRect(x - w / 2, y - h / 2, w, h, 10)
      c.fill()
      c.stroke()
      c.fillStyle = '#eef5ff'
      c.font = `500 24px ${MONO}`
      c.fillText(t, x, y)
    }
    const line = (...p: number[]) => {
      c.beginPath()
      c.moveTo(p[0], p[1])
      for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
      c.stroke()
    }
    const dot = (x: number, y: number, r: number, hot: boolean) => {
      c.fillStyle = hot ? '#ffb45c' : '#6fb4ea'
      c.beginPath()
      c.arc(x, y, r, 0, 7)
      c.fill()
    }
    c.strokeStyle = '#6fb4ea'
    if (kind === 'chat') {
      line(170, 110, 854, 110)
      line(512, 110, 512, 520)
      line(230, 540, 794, 540)
      box('Client A', 170, 110, 180, 76)
      box('STOMP', 512, 110, 180, 84, true)
      box('Client B', 854, 110, 180, 76)
      box('Controller', 512, 230, 380, 60)
      box('Service', 512, 320, 340, 60)
      box('Repository', 512, 410, 300, 60)
      box('USERS', 230, 540, 220, 74)
      box('MESSAGE', 512, 540, 220, 74)
      box('ONLINE_USER', 794, 540, 220, 74)
    } else if (kind === 'crystal') {
      const p: [number, number, boolean][] = []
      for (const [ox, oy] of [[0, 0], [70, -55]])
        for (const [x, y] of [[0, 0], [190, 0], [190, 190], [0, 190]]) p.push([110 + ox + x, 250 + oy + y, false])
      for (const [x, y] of [[0, 0], [95, -12], [12, 95], [100, 92]]) p.push([185 + x, 285 + y, true])
      c.strokeStyle = 'rgba(111,180,234,.6)'
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        line(p[i][0], p[i][1], p[j][0], p[j][1])
        line(p[i + 4][0], p[i + 4][1], p[j + 4][0], p[j + 4][1])
        line(p[i][0], p[i][1], p[i + 4][0], p[i + 4][1])
      }
      const ring = Array.from({ length: 7 }, (_, i) => [580 + Math.cos(i * 0.9) * 110, 320 + Math.sin(i * 0.9) * 110])
      ring.forEach(([x, y]) => line(580, 320, x, y))
      line(410, 320, 450, 320)
      line(710, 320, 760, 320)
      p.forEach(([x, y, o]) => dot(x, y, o ? 13 : 18, o))
      ring.forEach(([x, y], i) => dot(x, y, 15, i % 2 === 0))
      dot(580, 320, 26, true)
      box('Energy', 860, 320, 180, 90, true)
      c.fillStyle = '#c3d4e8'
      c.fillText('ZrO₂ crystal', 235, 540)
      c.fillText('Atom-bond graph', 580, 540)
      c.fillText('Predicted DFT energy', 845, 580)
    } else {
      c.font = `500 22px ${MONO}`
      for (let f = 0; f <= 10; f++) {
        const y = 586 - f * 52
        c.strokeStyle = 'rgba(111,180,234,.45)'
        line(150, y + 22, 420, y + 22)
        c.fillStyle = '#c3d4e8'
        c.fillText(String(f), 120, y)
      }
      c.strokeStyle = '#6fb4ea'
      c.strokeRect(230, 40, 110, 570)
      box('', 285, 378, 90, 44, true)
      const path = [[560, 560], [640, 420], [720, 270], [800, 118], [860, 222], [930, 470]]
      c.strokeStyle = '#ffb45c'
      line(...path.flat())
      path.forEach(([x, y]) => dot(x, y, 10, true))
      c.fillStyle = '#eef5ff'
      c.fillText('SCAN: up, then down', 750, 606)
    }
  })
