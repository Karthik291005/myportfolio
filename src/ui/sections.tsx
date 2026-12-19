import { Check, Copy, ExternalLink, FileText, Mail, Phone, Search } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { achievements, certifications, education, experience, leadership, services, steps } from '../content/journey'
import { profile } from '../content/profile'
import { categories, projects, projectsUsing, type Category, type Project } from '../content/projects'
import { skillGroups } from '../content/skills'
import { BrandIcon } from './BrandIcon'

/**
 * Every piece of portfolio content, once. The holographic panels and the
 * readable page both render these.
 */
/** Relative on purpose: BASE_URL becomes '/' in the pre-render build, which breaks sites in a subfolder. */
export const asset = (path: string) => `./${path}`

export function Out({ href, children, primary }: { href: string; children: ReactNode; primary?: boolean }) {
  return (
    <a className={primary ? 'btn primary' : 'btn'} href={href} target="_blank" rel="noopener">
      {children}
    </a>
  )
}

export function About() {
  return (
    <div className="about">
      <img src={asset('karthik-400.webp')} srcSet={`${asset('karthik-400.webp')} 400w, ${asset('karthik-800.webp')} 800w`} sizes="190px" alt="Portrait of Banda Karthik" loading="lazy" />
      <div>
        {profile.about.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <dl className="facts">
        {profile.facts.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function Resume() {
  return (
    <>
      <p>{profile.roles}.</p>
      <p>{profile.availability}.</p>
      <div className="row">
        <Out href={profile.resume} primary>
          <FileText size={16} aria-hidden="true" /> Open resume (PDF)
        </Out>
        <a className="btn" href={`mailto:${profile.email}`}>
          <Mail size={16} aria-hidden="true" /> Email me
        </a>
      </div>
    </>
  )
}

export function SkillGroup({ index, onProject }: { index: number; onProject: (id: string) => void }) {
  const group = skillGroups[index]
  const [picked, setPicked] = useState<string | null>(null)
  const used = picked ? projectsUsing(picked) : []
  return (
    <div>
      <div className="chips">
        {group.skills.map((s) => (
          <button key={s} type="button" className="chip" aria-pressed={picked === s} onClick={() => setPicked(picked === s ? null : s)}>
            {s}
          </button>
        ))}
      </div>
      <div role="status" className="used">
        {!picked && <p className="muted needs-js">Pick a skill to see where I used it.</p>}
        {picked && !used.length && <p className="muted">No project here lists {picked} as a tool.</p>}
        {used.length > 0 && (
          <>
            <p className="muted">Projects that use {picked}</p>
            <div className="chips">
              {used.map((p) => (
                <button key={p.id} type="button" className="chip solid" onClick={() => onProject(p.id)}>
                  {p.title}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function Visual({ project: p }: { project: Project }) {
  const { visual } = p
  const shot = visual.kind === 'screenshot'
  return (
    <figure className="visual">
      <img
        src={asset(shot ? `projects/${visual.file}-640.webp` : `projects/${p.id}-art.webp`)}
        srcSet={shot ? `${asset(`projects/${visual.file}-640.webp`)} 640w, ${asset(`projects/${visual.file}-1200.webp`)} 1200w` : undefined}
        sizes="(max-width: 760px) 94vw, 480px"
        alt={visual.alt}
        loading="lazy"
      />
      <figcaption>{shot ? 'Screenshot of the live site' : 'Concept artwork, not a screenshot'}</figcaption>
    </figure>
  )
}

export function ProjectDetail({ project: p, heading }: { project: Project; heading?: ReactNode }) {
  return (
    <article className="project">
      <Visual project={p} />
      <div>
        {heading}
        <p className="meta">
          {p.category} · {p.date}
        </p>
        <p>{p.summary}</p>
        <ul className="list">
          {p.details.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
        <h4>Built with</h4>
        <ul className="chips">
          {p.tools.map((t) => (
            <li key={t} className="chip flat">
              {t}
            </li>
          ))}
        </ul>
        <div className="row">
          {p.demo && (
            <Out href={p.demo} primary>
              <ExternalLink size={16} aria-hidden="true" /> Live site
            </Out>
          )}
          <Out href={p.repo} primary={!p.demo}>
            <BrandIcon name="github" size={16} /> Source code
          </Out>
        </div>
      </div>
    </article>
  )
}

export function ProjectIndex({ children }: { children: (p: Project) => ReactNode }) {
  const [category, setCategory] = useState<Category | 'All'>('All')
  const [query, setQuery] = useState('')
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return projects.filter((p) => {
      const text = [p.title, p.category, p.date, p.summary, ...p.details, ...p.tools].join(' ').toLowerCase()
      return (category === 'All' || p.category === category) && words.every((w) => text.includes(w))
    })
  }, [category, query])
  const clear = () => {
    setQuery('')
    setCategory('All')
  }
  return (
    <div>
      <div className="filters">
        <label className="search">
          <span className="sr">Search projects</span>
          <Search size={16} aria-hidden="true" />
          <input type="search" placeholder="Search by name or tool" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div role="group" aria-label="Filter by category" className="chips">
          {(['All', ...categories] as const).map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>
      <p role="status" className="muted">
        {shown.length === projects.length ? `Showing all ${projects.length} projects` : `Showing ${shown.length} of ${projects.length} projects`}
      </p>
      {shown.map((p) => (
        <div key={p.id}>{children(p)}</div>
      ))}
      {!shown.length && (
        <div className="empty">
          <p>No project matches that search.</p>
          <button type="button" className="btn" onClick={clear}>
            Clear search and filters
          </button>
        </div>
      )}
    </div>
  )
}

export function EducationItem({ index }: { index: number }) {
  const e = education[index]
  return (
    <div className="entry">
      <p className="meta">{e.year}</p>
      <p>{e.place}</p>
      <p className="score">
        {e.score}
        {e.note && <span>{e.note}</span>}
      </p>
    </div>
  )
}

export function ExperienceItem({ index, onProject }: { index: number; onProject: (id: string) => void }) {
  const e = experience[index]
  return (
    <div className="entry">
      <p className="meta">{e.meta}</p>
      {e.note && <p>{e.note}</p>}
      <ul className="list">
        {e.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {e.comparison && (
        <div className="compare">
          <p className="muted">{e.comparison.label}</p>
          {e.comparison.rows.map((r, i) => (
            <div key={r.name}>
              <span>{r.name}</span>
              <i style={{ width: `${r.value * 100}%` }} data-best={i === 1 || undefined} />
              <b>{r.value}</b>
            </div>
          ))}
        </div>
      )}
      <button type="button" className="btn needs-js" onClick={() => onProject(e.projectId)}>
        Open the project: {projects.find((p) => p.id === e.projectId)!.title}
      </button>
    </div>
  )
}

export function Certificate({ index }: { index: number }) {
  const c = certifications[index]
  return (
    <div className="entry">
      <p className="meta">
        {c.issuer} · {c.date}
      </p>
      <Out href={c.url}>
        <ExternalLink size={16} aria-hidden="true" /> View original certificate
        <span className="sr">: {c.name}</span>
      </Out>
    </div>
  )
}

export function Achievements() {
  return (
    <ul className="cards">
      {achievements.map((a) => (
        <li key={a.title}>
          <strong>{a.title}</strong>
          <span>{a.detail}</span>
        </li>
      ))}
    </ul>
  )
}

export function Leadership() {
  return (
    <>
      {leadership.map((g) => (
        <div key={g.heading}>
          <h3>{g.heading}</h3>
          <ul className="roles">
            {g.roles.map((r) => (
              <li key={r.body}>
                <span>
                  <strong>{r.body}</strong>, {r.role}
                </span>
                <span className="muted">{r.dates}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  )
}

export function Services() {
  return (
    <>
      {services.map((s) => (
        <div key={s.title} className="service">
          <h3>{s.title}</h3>
          <p>{s.text}</p>
          <p className="meta">{s.tools}</p>
        </div>
      ))}
      <h3>How it works</h3>
      <ol className="steps">
        {steps.map((s) => (
          <li key={s.title}>
            <strong>{s.title}</strong>
            <span>{s.text}</span>
          </li>
        ))}
      </ol>
    </>
  )
}

function CopyEmail() {
  const [state, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied('copied')
    } catch {
      setCopied('failed')
    }
    setTimeout(() => setCopied('idle'), 2500)
  }
  return (
    <button type="button" className="btn needs-js" onClick={copy} aria-live="polite">
      {state === 'copied' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
      {{ idle: 'Copy email', copied: 'Copied', failed: 'Copy failed' }[state]}
    </button>
  )
}

export function Contact() {
  const form = useRef<HTMLFormElement>(null)
  const [opened, setOpened] = useState<'email' | 'whatsapp' | null>(null)
  const compose = () => {
    const data = new FormData(form.current!)
    const get = (name: string) => String(data.get(name) ?? '').trim()
    return { subject: `${get('topic')}: ${get('name')}`, body: `${get('message')}\n\nFrom: ${get('name')} (${get('email')})` }
  }
  const sendEmail = (e: FormEvent) => {
    e.preventDefault()
    const { subject, body } = compose()
    window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setOpened('email')
  }
  const sendWhatsApp = () => {
    if (!form.current?.reportValidity()) return
    const { subject, body } = compose()
    window.open(`${profile.whatsapp}?text=${encodeURIComponent(`${subject}\n\n${body}`)}`, '_blank', 'noopener')
    setOpened('whatsapp')
  }
  return (
    <div className="contact">
      <div>
        <p>Tell me about your project or role. I reply to every message, and email is the fastest way to reach me.</p>
        <p>
          <a className="mail" href={`mailto:${profile.email}`}>
            {profile.email}
          </a>
        </p>
        <div className="row">
          <Out href={profile.whatsapp} primary>
            <BrandIcon name="whatsapp" size={16} /> Chat on WhatsApp
          </Out>
          <a className="btn" href={profile.phone.tel}>
            <Phone size={16} aria-hidden="true" /> {profile.phone.display}
          </a>
          <CopyEmail />
          <Out href={profile.linkedin}>
            <BrandIcon name="linkedin" size={15} /> LinkedIn
          </Out>
          <Out href={profile.github}>
            <BrandIcon name="github" size={16} /> GitHub
          </Out>
        </div>
      </div>
      <form ref={form} onSubmit={sendEmail} className="needs-js">
        <label>
          Your name
          <input name="name" required autoComplete="name" />
        </label>
        <label>
          Your email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          I’m looking for
          <select name="topic">
            <option>A freelance project</option>
            <option>An internship or job</option>
            <option>Something else</option>
          </select>
        </label>
        <label>
          Project details
          <textarea name="message" rows={4} required />
        </label>
        <div className="row">
          <button type="submit" className="btn primary">
            <Mail size={16} aria-hidden="true" /> Open in email
          </button>
          <button type="button" className="btn" onClick={sendWhatsApp}>
            <BrandIcon name="whatsapp" size={16} /> Open in WhatsApp
          </button>
        </div>
        <p role="status" className="muted">
          {opened === 'email' && `Your email app should open with the message ready to send. If it doesn’t, write to ${profile.email}.`}
          {opened === 'whatsapp' && 'WhatsApp should open in a new tab with the message ready to send.'}
          {!opened && 'Your message opens in your own app, ready for you to send.'}
        </p>
      </form>
    </div>
  )
}
