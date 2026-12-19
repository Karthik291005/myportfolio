import { education, experience } from '../content/journey'
import { projects } from '../content/projects'
import { useStore } from '../state'
import type { Destination } from '../systems/game'
import { flyTo, travelTo } from './commands'

const rooms: { to: Destination; name: string; what: string; x: number; y: number; w: number; h: number; round?: boolean }[] = [
  { to: 'hangar', name: 'Project Hangar', what: '8 projects, spacecraft', x: 50, y: 21, w: 27, h: 32 },
  { to: 'archive', name: 'Achievement Archive', what: 'Certifications, awards, leadership', x: 16, y: 58, w: 29, h: 26 },
  { to: 'hub', name: 'Central Station', what: 'About, resume, help', x: 50, y: 58, w: 23, h: 26, round: true },
  { to: 'lab', name: 'Skills Lab', what: '6 skill groups', x: 84, y: 58, w: 29, h: 26 },
  { to: 'comms', name: 'Communication Station', what: 'Contact, work with me', x: 50, y: 88, w: 27, h: 20, round: true },
]
const worlds = [
  { to: 'education' as const, name: 'Education world', what: `${education.length} records beside a quiet lake` },
  { to: 'experience' as const, name: 'Research outpost', what: `${experience.length} internships in the desert` },
]

export function MapPanel() {
  const place = useStore('place')
  const zone = useStore('zone')
  return (
    <>
      <p className="muted">
        {place && `You are here: ${place}. `}Pick a place to go there.
      </p>
      <div className="map">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M50 30V88M16 58H84" />
        </svg>
        {rooms.map((r) => (
          <button
            key={r.to}
            type="button"
            className="room"
            data-round={r.round || undefined}
            aria-current={place === r.name || undefined}
            style={{ left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%` }}
            onClick={() => travelTo(r.to)}
          >
            <strong>{r.name}</strong>
            <span>{r.what}</span>
          </button>
        ))}
      </div>
      <h3>Other worlds</h3>
      <div className="pairs">
        {worlds.map((w) => (
          <div key={w.to} className={`planet ${w.to}`}>
            <strong>{w.name}</strong>
            <span className="muted">{w.what}</span>
            <div className="row">
              {zone !== w.to && (
                <button type="button" className="btn primary" onClick={() => flyTo(w.to)} aria-label={`Fly to the ${w.name}`}>
                  Fly there
                </button>
              )}
              <button type="button" className="btn" onClick={() => travelTo(w.to)} aria-label={`Go straight to the ${w.name}`}>
                Go straight there
              </button>
            </div>
          </div>
        ))}
      </div>
      {zone !== 'station' && (
        <div className="row">
          <button type="button" className="btn primary" onClick={() => flyTo('station')}>
            Fly back to the station
          </button>
        </div>
      )}
      <h3>Projects</h3>
      <div className="chips">
        {projects.map((p) => (
          <button key={p.id} type="button" className="chip" onClick={() => travelTo(`project-${p.id}`)}>
            {p.title}
          </button>
        ))}
      </div>
      <h3>Vehicles</h3>
      <div className="chips">
        <button type="button" className="chip" onClick={() => travelTo('ship')}>
          Spacecraft
        </button>
      </div>
    </>
  )
}
