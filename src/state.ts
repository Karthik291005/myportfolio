import { useSyncExternalStore } from 'react'

export type Zone = 'station' | 'education' | 'experience'
export type Mode = 'walk' | 'float' | 'ship' | 'rover' | 'cinematic'
export type View = 'third' | 'first'
export type Quality = 'high' | 'medium' | 'low'
export type Panel =
  | { kind: 'about' | 'resume' | 'projects' | 'achievements' | 'leadership' | 'contact' | 'services' | 'map' | 'help' }
  | { kind: 'skills' | 'education' | 'experience'; index: number }
  | { kind: 'project'; id: string }
  | { kind: 'certificate'; index: number }

export interface AppState {
  /** text: the readable page, loading: building the world, ready: the world is running */
  phase: 'loading' | 'ready' | 'text'
  progress: number
  intro: boolean
  caption: number
  panel: Panel | null
  prompt: string | null
  hint: string | null
  place: string
  zone: Zone
  mode: Mode
  view: View
  quality: Quality
  locked: boolean
  fade: 'none' | 'black' | 'entry'
  touch: boolean
}

let state: AppState = {
  phase: 'loading',
  progress: 0,
  intro: false,
  caption: 0,
  panel: null,
  prompt: null,
  hint: null,
  place: '',
  zone: 'station',
  mode: 'cinematic',
  view: 'third',
  quality: 'medium',
  locked: false,
  fade: 'none',
  touch: false,
}
const initial = state
const listeners = new Set<() => void>()
export const getState = () => state
export function setState(patch: Partial<AppState>) {
  if ((Object.keys(patch) as (keyof AppState)[]).every((k) => state[k] === patch[k])) return
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const useStore = <K extends keyof AppState>(key: K): AppState[K] =>
  useSyncExternalStore(
    subscribe,
    () => state[key],
    () => initial[key],
  )

export const openPanel = (panel: Panel | null) => {
  if (panel && document.pointerLockElement) document.exitPointerLock()
  setState({ panel })
}
/** Shows a short message for a few seconds. */
let hintTimer = 0
export function say(hint: string, seconds = 5) {
  clearTimeout(hintTimer)
  setState({ hint })
  hintTimer = window.setTimeout(() => setState({ hint: null }), seconds * 1000)
}
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
