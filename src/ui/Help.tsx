import { saveQuality, savedQuality } from '../quality'
import { openPanel, useStore, type Quality } from '../state'
import { replayIntro, travelTo } from './commands'

const keys = [
  ['Walk', 'W A S D'],
  ['Look', 'Drag, or click the view and move the mouse'],
  ['Turn without a mouse', 'Left and right arrows'],
  ['Run', 'Shift'],
  ['Jump, or rise in space', 'Space'],
  ['Descend in space', 'C'],
  ['Interact, board, land', 'E'],
  ['First or third person', 'V'],
  ['Map', 'M'],
]
const touch = [
  ['Walk, fly or drive', 'Left stick. Push it to the edge to go faster'],
  ['Look', 'Drag anywhere else'],
  ['Interact', 'Tap an object, or the button at the bottom'],
  ['Travel', 'Open the map'],
]

export function Help({ onRead }: { onRead: () => void }) {
  const quality = useStore('quality')
  const isTouch = useStore('touch')
  const auto = savedQuality() === null
  const pick = (q: Quality | null) => {
    saveQuality(q)
    location.reload()
  }
  return (
    <>
      <table className="keys">
        <tbody>
          {(isTouch ? touch : keys).map(([what, how]) => (
            <tr key={what}>
              <th scope="row">{what}</th>
              <td>{how}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>Graphics</h3>
      <p className="muted">Changing this restarts the station. {auto ? `Automatic chose ${quality}.` : ''}</p>
      <div className="chips" role="group" aria-label="Graphics quality">
        <button type="button" className="chip" aria-pressed={auto} onClick={() => pick(null)}>
          Automatic
        </button>
        {(['low', 'medium', 'high'] as const).map((q) => (
          <button key={q} type="button" className="chip" aria-pressed={!auto && quality === q} onClick={() => pick(q)}>
            {q[0].toUpperCase() + q.slice(1)}
          </button>
        ))}
      </div>
      <h3>Shortcuts</h3>
      <div className="row">
        <button type="button" className="btn" onClick={replayIntro}>
          Replay intro
        </button>
        <button type="button" className="btn" onClick={() => travelTo('hub')}>
          Return to the Central Station
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            openPanel(null)
            onRead()
          }}
        >
          Read as a page
        </button>
      </div>
    </>
  )
}
