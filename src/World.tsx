import { PerformanceMonitor } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { useEffect, useRef, useState, type RefObject } from 'react'
import type { PerspectiveCamera } from 'three'
import { getState, reducedMotion, setState, useStore } from './state'
import { createGame, type Game } from './systems/game'
import { commands } from './ui/commands'

function Engine({ onFail }: { onFail: (e: unknown) => void }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const own = useRef<Game | null>(null)
  useEffect(() => {
    let gone = false
    createGame(gl, scene, camera, (progress) => setState({ progress }))
      .then((g) => {
        if (gone) return g.dispose()
        own.current = g
        Object.assign(commands, { travel: g.travel, fly: g.flyTo, intro: g.startIntro, skip: g.skipIntro, interact: g.interact, view: g.toggleView })
        if (location.hash === '#debug') Object.assign(window, { game: g })
        setState({ phase: 'ready' })
        g.startIntro()
        if (reducedMotion()) g.skipIntro()
      })
      .catch(onFail)
    return () => {
      gone = true
      own.current?.dispose()
      own.current = null
    }
  }, [gl, scene, camera, onFail])
  useFrame((_, dt) => own.current?.update(dt))
  return null
}

/** Ambient occlusion suits the rooms; across kilometres of terrain it only adds noise. */
function ContactShade({ pass }: { pass: RefObject<{ enabled: boolean } | null> }) {
  useFrame(() => {
    if (pass.current) pass.current.enabled = getState().zone === 'station' && getState().mode !== 'ship'
  })
  return null
}

export default function World({ paused, onFail }: { paused: boolean; onFail: (e: unknown) => void }) {
  const quality = useStore('quality')
  const ready = useStore('phase') === 'ready'
  const most = Math.min(window.devicePixelRatio, quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1.35)
  const ao = useRef<{ enabled: boolean } | null>(null)
  const [dpr, setDpr] = useState(quality === 'high' ? most : Math.min(most, 1.25))
  return (
    <Canvas
      className="stage"
      // Drawing starts only when every shader is compiled; a frame before that would block on them.
      frameloop={paused || !ready ? 'never' : 'always'}
      dpr={dpr}
      shadows={quality === 'low' ? false : 'percentage'}
      gl={{ antialias: quality === 'low', powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: 58, near: 0.12, far: 14000 }}
      onCreated={({ gl }) => {
        gl.debug.checkShaderErrors = import.meta.env.DEV
        gl.domElement.setAttribute('role', 'img')
        gl.domElement.setAttribute('aria-label', 'A space station you can walk through. Everything in it is also available with the button Read as a page.')
        gl.domElement.addEventListener('webglcontextlost', () => onFail(new Error('The graphics context was lost')))
      }}
    >
      <Engine onFail={onFail} />
      {ready && (
        <PerformanceMonitor
          bounds={() => [27, 57]}
          flipflops={3}
          onDecline={() => setDpr((d) => Math.max(0.7, d * 0.82))}
          onIncline={() => setDpr((d) => Math.min(most, d * 1.1))}
        />
      )}
      {quality === 'high' && <ContactShade pass={ao} />}
      {quality !== 'low' && (
        <EffectComposer multisampling={0} enableNormalPass={false}>
          {quality === 'high' ? <N8AO ref={ao} aoRadius={0.9} intensity={2} distanceFalloff={0.8} halfRes quality="performance" /> : <></>}
          <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.3} intensity={0.45} radius={0.7} />
          <Vignette offset={0.28} darkness={0.42} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <SMAA />
        </EffectComposer>
      )}
    </Canvas>
  )
}
