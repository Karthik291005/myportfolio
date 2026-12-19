import { Component, lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
import { detectQuality } from './quality'
import { openPanel, setState, useStore } from './state'
import { Dossier } from './ui/Dossier'
import { Hud } from './ui/Hud'
import { Loader } from './ui/Loader'
import { PanelHost } from './ui/PanelHost'

const World = lazy(() => import('./World'))

/** If the world cannot start or load, the page takes over instead of a blank screen. */
class Guard extends Component<{ onFail: (e: unknown) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  componentDidCatch(e: unknown) {
    this.props.onFail(e)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export function App() {
  // The server and the first client render agree: the page is there, the world is not.
  const [view, setView] = useState<'idle' | 'world' | 'text'>('idle')
  const [started, setStarted] = useState(false)
  const [broken, setBroken] = useState(false)
  const phase = useStore('phase')

  const read = useCallback(() => {
    openPanel(null)
    document.documentElement.removeAttribute('data-view')
    history.replaceState(null, '', '#read')
    setView('text')
    window.scrollTo(0, 0)
  }, [])
  const enter = useCallback(() => {
    document.documentElement.dataset.view = 'world'
    setState({ quality: detectQuality(), touch: matchMedia('(pointer: coarse)').matches })
    setStarted(true)
    setView('world')
  }, [])
  const explore = useCallback(() => {
    history.replaceState(null, '', location.pathname + location.search)
    enter()
  }, [enter])
  const fail = useCallback(
    (e: unknown) => {
      console.error(e)
      setBroken(true)
      read()
    },
    [read],
  )
  useEffect(() => {
    if (document.documentElement.dataset.view === 'world') enter()
    else setView('text')
  }, [enter])

  return (
    <>
      <Loader done={phase === 'ready'} onRead={read} />
      {started && !broken && (
        <section className="world" aria-label="Space station" inert={view !== 'world'}>
          <Guard onFail={fail}>
            <Suspense fallback={null}>
              <World paused={view !== 'world'} onFail={fail} />
            </Suspense>
          </Guard>
          {phase === 'ready' && <Hud onRead={read} />}
        </section>
      )}
      <PanelHost onRead={read} />
      <Dossier onExplore={broken ? null : explore} broken={broken} />
    </>
  )
}
