import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { certifications, education, experience } from '../content/journey'
import { profile } from '../content/profile'
import { projects } from '../content/projects'
import { skillGroups } from '../content/skills'
import { openPanel, useStore, type Panel } from '../state'
import { Help } from './Help'
import { MapPanel } from './MapPanel'
import { About, Achievements, Certificate, Contact, EducationItem, ExperienceItem, Leadership, ProjectDetail, ProjectIndex, Resume, Services, SkillGroup, asset } from './sections'

const openProject = (id: string) => openPanel({ kind: 'project', id })

function Steps<T>({ list, index, title, open }: { list: readonly T[]; index: number; title: (t: T) => string; open: (i: number) => void }) {
  const n = list.length
  return (
    <nav className="steps-nav" aria-label="Previous and next">
      {[-1, 1].map((d) => {
        const i = (index + d + n) % n
        return (
          <button key={d} type="button" className="link" onClick={() => open(i)}>
            {d < 0 && <ArrowLeft size={15} aria-hidden="true" />}
            {title(list[i])}
            {d > 0 && <ArrowRight size={15} aria-hidden="true" />}
          </button>
        )
      })}
    </nav>
  )
}

function contents(p: Panel, onRead: () => void): { title: string; lead?: string; body: ReactNode; wide?: boolean } {
  switch (p.kind) {
    case 'about':
      return { title: 'About me', lead: profile.intro, body: <About />, wide: true }
    case 'resume':
      return { title: 'Resume', body: <Resume /> }
    case 'projects':
      return {
        title: 'Projects',
        wide: true,
        body: (
          <ProjectIndex>
            {(q) => (
              <button type="button" className="result" onClick={() => openProject(q.id)}>
                <img src={asset(q.visual.kind === 'screenshot' ? `projects/${q.visual.file}-640.webp` : `projects/${q.id}-art.webp`)} alt="" />
                <span>
                  <strong>{q.title}</strong>
                  <span className="meta">
                    {q.category} · {q.date}
                  </span>
                  <span className="muted">{q.summary}</span>
                </span>
              </button>
            )}
          </ProjectIndex>
        ),
      }
    case 'project': {
      const i = projects.findIndex((q) => q.id === p.id)
      return {
        title: projects[i].title,
        wide: true,
        body: (
          <>
            <ProjectDetail project={projects[i]} />
            <Steps list={projects} index={i} title={(q) => q.title} open={(k) => openProject(projects[k].id)} />
          </>
        ),
      }
    }
    case 'skills':
      return {
        title: skillGroups[p.index].name,
        lead: 'The tools I use to build and ship.',
        body: (
          <>
            <SkillGroup key={p.index} index={p.index} onProject={openProject} />
            <Steps list={skillGroups} index={p.index} title={(g) => g.name} open={(index) => openPanel({ kind: 'skills', index })} />
          </>
        ),
      }
    case 'education':
      return {
        title: education[p.index].title,
        body: (
          <>
            <EducationItem index={p.index} />
            <Steps list={education} index={p.index} title={(e) => e.title} open={(index) => openPanel({ kind: 'education', index })} />
          </>
        ),
      }
    case 'experience':
      return { title: `${experience[p.index].role}, ${experience[p.index].org}`, body: <ExperienceItem index={p.index} onProject={openProject} /> }
    case 'certificate':
      return {
        title: certifications[p.index].name,
        body: (
          <>
            <Certificate index={p.index} />
            <Steps list={certifications} index={p.index} title={(c) => c.name} open={(index) => openPanel({ kind: 'certificate', index })} />
          </>
        ),
      }
    case 'achievements':
      return { title: 'Achievements', body: <Achievements /> }
    case 'leadership':
      return { title: 'Leadership', lead: 'Positions of responsibility at Lakireddy Bali Reddy College of Engineering (LBRCE).', body: <Leadership /> }
    case 'services':
      return { title: 'Work with me', lead: 'Three ways I help clients, each backed by projects you can open in the hangar.', body: <Services /> }
    case 'contact':
      return { title: 'Let’s work together', body: <Contact />, wide: true }
    case 'map':
      return { title: 'Navigation', body: <MapPanel />, wide: true }
    case 'help':
      return { title: 'Help and controls', body: <Help onRead={onRead} /> }
  }
}

export function PanelHost({ onRead }: { onRead: () => void }) {
  const panel = useStore('panel')
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (panel && !d.open) d.showModal()
    if (!panel && d.open) d.close()
    if (panel) {
      d.querySelector('.panel-body')!.scrollTop = 0
      d.querySelector<HTMLElement>('h2')!.focus()
    }
  }, [panel])
  const c = panel && contents(panel, onRead)
  return (
    <dialog
      ref={ref}
      className="panel"
      data-wide={c?.wide || undefined}
      aria-labelledby="panel-title"
      onClose={() => openPanel(null)}
      onClick={(e) => e.target === ref.current && openPanel(null)}
    >
      {c && (
        <div className="panel-body">
          <div className="panel-head">
            <h2 id="panel-title" tabIndex={-1}>
              {c.title}
            </h2>
            <button type="button" className="btn icon" onClick={() => openPanel(null)} aria-label="Close">
              <X size={18} />
            </button>
          </div>
          {c.lead && <p className="muted">{c.lead}</p>}
          {c.body}
        </div>
      )}
    </dialog>
  )
}
