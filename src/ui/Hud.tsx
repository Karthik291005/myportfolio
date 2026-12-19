import { BookOpen, ChevronDown, ChevronUp, CircleHelp, Map as MapIcon, User, Video } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { profile } from '../content/profile'
import { openPanel, useStore } from '../state'
import { input } from '../systems/input'
import { commands } from './commands'

function Stick() {
  const knob = useRef<HTMLElement>(null)
  const set = (x: number, y: number) => {
    input.stickX = x
    input.stickY = -y
    knob.current!.style.transform = `translate(${x * 38}px, ${y * 38}px)`
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left - r.width / 2) / 46
    const y = (e.clientY - r.top - r.height / 2) / 46
    const l = Math.max(1, Math.hypot(x, y))
    set(x / l, y / l)
  }
  const stop = () => set(0, 0)
  useEffect(() => () => void (input.stickX = input.stickY = 0), [])
  return (
    <div
      className="stick"
      aria-hidden="true"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
    >
      <i ref={knob} />
    </div>
  )
}

function Lift() {
  const hold = (v: number) => ({
    onPointerDown: () => void (input.touchUp = v),
    onPointerUp: () => void (input.touchUp = 0),
    onPointerCancel: () => void (input.touchUp = 0),
    onPointerLeave: () => void (input.touchUp = 0),
  })
  useEffect(() => () => void (input.touchUp = 0), [])
  return (
    <div className="lift">
      <button type="button" className="btn icon" aria-label="Rise" {...hold(1)}>
        <ChevronUp size={20} />
      </button>
      <button type="button" className="btn icon" aria-label="Descend" {...hold(-1)}>
        <ChevronDown size={20} />
      </button>
    </div>
  )
}

function Intro() {
  const caption = useStore('caption')
  return (
    <div className="intro">
      <div className="caption" data-on={caption === 1 || undefined}>
        <p className="caption-title">Karthik</p>
        <p>The Space Frontier</p>
      </div>
      <div className="caption" data-on={caption === 2 || undefined}>
        <p className="caption-title">{profile.name}</p>
        <p>{profile.roles}</p>
      </div>
      <div className="caption" data-on={caption === 3 || undefined}>
        <p>{profile.intro}</p>
        <p className="amber">{profile.availability}</p>
      </div>
      <button type="button" className="btn skip" onClick={() => commands.skip?.()}>
        Skip intro
      </button>
    </div>
  )
}

export function Hud({ onRead }: { onRead: () => void }) {
  const intro = useStore('intro')
  const fade = useStore('fade')
  const place = useStore('place')
  const prompt = useStore('prompt')
  const hint = useStore('hint')
  const mode = useStore('mode')
  const view = useStore('view')
  const touch = useStore('touch')
  const locked = useStore('locked')
  // Keeps the last words while the prompt fades out.
  const [label, setLabel] = useState('')
  useEffect(() => {
    if (prompt) setLabel(prompt)
  }, [prompt])
  return (
    <div className="hud">
      {intro ? (
        <Intro />
      ) : (
        <>
          <header>
            <p className="where">
              <strong>{profile.name}</strong>
              <span role="status">{place}</span>
            </p>
            <div className="tools">
              <button type="button" className="btn" aria-label="Map" onClick={() => openPanel({ kind: 'map' })}>
                <MapIcon size={16} aria-hidden="true" /> <span>Map</span>
              </button>
              <button type="button" className="btn" aria-label={view === 'third' ? 'First person' : 'Third person'} onClick={() => commands.view?.()}>
                {view === 'third' ? <User size={16} aria-hidden="true" /> : <Video size={16} aria-hidden="true" />}
                <span>{view === 'third' ? 'First person' : 'Third person'}</span>
              </button>
              <button type="button" className="btn" aria-label="Read as a page" onClick={onRead}>
                <BookOpen size={16} aria-hidden="true" /> <span>Read as a page</span>
              </button>
              <button type="button" className="btn" aria-label="Help" onClick={() => openPanel({ kind: 'help' })}>
                <CircleHelp size={16} aria-hidden="true" /> <span>Help</span>
              </button>
            </div>
          </header>
          {(locked || view === 'first') && <i className="reticle" />}
          <div className="bottom">
            <p className="hint" role="status" data-on={hint ? true : undefined}>
              {hint}
            </p>
            <button type="button" className="prompt" data-on={prompt ? true : undefined} disabled={!prompt} onClick={() => commands.interact?.()}>
              {!touch && <kbd>E</kbd>}
              {prompt ?? label}
            </button>
          </div>
          {touch && <Stick />}
          {touch && (mode === 'float' || mode === 'ship') && <Lift />}
        </>
      )}
      <div className="fade" data-kind={fade} />
    </div>
  )
}
