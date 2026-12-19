import { profile } from '../content/profile'
import { useStore } from '../state'

/** CSS shows this only while the world is the chosen view. */
export function Loader({ done, onRead }: { done: boolean; onRead: () => void }) {
  const progress = useStore('progress')
  return (
    <div className="loader" data-done={done || undefined} inert={done}>
      <div>
        <p className="loader-name">{profile.name}</p>
        <p className="muted">The Space Frontier</p>
        <div className="bar" role="progressbar" aria-label="Building the station" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ transform: `scaleX(${Math.max(0.02, progress)})` }} />
        </div>
        <button type="button" className="link" onClick={onRead}>
          Read as a page instead
        </button>
      </div>
    </div>
  )
}
