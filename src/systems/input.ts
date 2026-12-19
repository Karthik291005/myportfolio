import { getState, setState } from '../state'

/** One place for keyboard, mouse, trackpad and touch. Read once per frame. */
export const input = {
  /** -1 to 1. y is forward. */
  x: 0,
  y: 0,
  /** Pixels of look movement since the last frame. */
  lookX: 0,
  lookY: 0,
  run: false,
  up: 0,
  /** Set by the on-screen stick. */
  stickX: 0,
  stickY: 0,
  touchUp: 0,
}

type Action = 'interact' | 'view' | 'map' | 'jump'
type Handlers = { action: (a: Action) => void; tap: (x: number, y: number) => boolean }

const held = new Set<string>()
const key = (...codes: string[]) => (codes.some((c) => held.has(c)) ? 1 : 0)

export function readInput(dt: number) {
  const busy = getState().panel !== null
  const x = key('KeyD') - key('KeyA') + input.stickX
  const y = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') + input.stickY
  const length = Math.max(1, Math.hypot(x, y))
  input.x = busy ? 0 : x / length
  input.y = busy ? 0 : y / length
  input.run = !busy && (held.has('ShiftLeft') || held.has('ShiftRight') || Math.hypot(input.stickX, input.stickY) > 0.92)
  input.up = busy ? 0 : key('Space') - key('KeyC', 'ControlLeft') + input.touchUp
  // Arrow keys turn, so the world can be explored without a mouse.
  if (!busy) input.lookX += (key('ArrowRight') - key('ArrowLeft')) * 620 * dt
}
export function endFrame() {
  input.lookX = input.lookY = 0
}

export function attachInput(canvas: HTMLElement, on: Handlers) {
  const typing = (e: Event) => (e.target as HTMLElement | null)?.closest?.('input, textarea, select, dialog, [data-page]')
  const keydown = (e: KeyboardEvent) => {
    if (typing(e) || getState().panel || e.metaKey || e.altKey || (e.ctrlKey && e.code !== 'ControlLeft')) return
    // Let Enter and Space work normally on a focused button.
    if ((e.target as HTMLElement).closest?.('button, a') && ['Space', 'Enter'].includes(e.code)) return
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
    held.add(e.code)
    if (e.repeat) return
    if (e.code === 'KeyE' || e.code === 'Enter') on.action('interact')
    if (e.code === 'KeyV') on.action('view')
    if (e.code === 'KeyM') on.action('map')
    if (e.code === 'Space') on.action('jump')
  }
  const keyup = (e: KeyboardEvent) => held.delete(e.code)
  const clear = () => held.clear()

  const drags = new Map<number, { x: number; y: number; moved: number }>()
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'touch') setState({ touch: true })
    drags.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 })
    if (!document.pointerLockElement) canvas.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    if (document.pointerLockElement === canvas) {
      input.lookX += e.movementX
      input.lookY += e.movementY
      return
    }
    const d = drags.get(e.pointerId)
    if (!d) return
    const gain = e.pointerType === 'touch' ? 1.7 : 1.3
    input.lookX += (e.clientX - d.x) * gain
    input.lookY += (e.clientY - d.y) * gain
    d.moved += Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y)
    d.x = e.clientX
    d.y = e.clientY
  }
  const up = (e: PointerEvent) => {
    const d = drags.get(e.pointerId)
    drags.delete(e.pointerId)
    if (!d || d.moved > 7 || e.type === 'pointercancel') return
    if (document.pointerLockElement === canvas) return on.action('interact')
    if (on.tap(e.clientX, e.clientY) || e.pointerType !== 'mouse' || getState().panel) return
    // Some browsers and embedded views refuse pointer lock; dragging still works.
    try {
      const asked = canvas.requestPointerLock() as unknown as Promise<void> | undefined
      asked?.catch?.(() => {})
    } catch {
      /* dragging still works */
    }
  }
  const lock = () => setState({ locked: document.pointerLockElement === canvas })
  const hidden = () => document.hidden && clear()

  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', keyup)
  window.addEventListener('blur', clear)
  document.addEventListener('visibilitychange', hidden)
  document.addEventListener('pointerlockchange', lock)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  return () => {
    window.removeEventListener('keydown', keydown)
    window.removeEventListener('keyup', keyup)
    window.removeEventListener('blur', clear)
    document.removeEventListener('visibilitychange', hidden)
    document.removeEventListener('pointerlockchange', lock)
    canvas.removeEventListener('pointerdown', down)
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerup', up)
    canvas.removeEventListener('pointercancel', up)
    clear()
  }
}
export const releaseKeys = () => held.clear()
