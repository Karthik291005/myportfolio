import type { Quality } from './state'

const KEY = 'frontier-quality'
export const savedQuality = () => {
  try {
    const q = localStorage.getItem(KEY)
    return q === 'high' || q === 'medium' || q === 'low' ? q : null
  } catch {
    return null
  }
}
export function saveQuality(q: Quality | null) {
  try {
    if (q) localStorage.setItem(KEY, q)
    else localStorage.removeItem(KEY)
  } catch {
    /* private browsing: nothing to remember */
  }
}

/** A first guess. Resolution then adapts to the measured frame rate. */
export function detectQuality(): Quality {
  const saved = savedQuality()
  if (saved) return saved
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8
  if (matchMedia('(pointer: coarse)').matches || memory <= 4 || navigator.hardwareConcurrency <= 4) return 'low'
  const gl = document.createElement('canvas').getContext('webgl2')
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  const gpu = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  if (/swiftshader|llvmpipe|basic render/i.test(gpu)) return 'low'
  return /nvidia|geforce|rtx|radeon (rx|pro)|apple m/i.test(gpu) ? 'high' : 'medium'
}
