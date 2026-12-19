import { Rocket } from 'lucide-react'
import { certifications, education, experience } from '../content/journey'
import { profile } from '../content/profile'
import { skillGroups } from '../content/skills'
import { About, Achievements, Certificate, Contact, EducationItem, ExperienceItem, Leadership, Out, ProjectDetail, ProjectIndex, Services, SkillGroup } from './sections'

const nav = ['About', 'Projects', 'Skills', 'Education', 'Experience', 'Certifications', 'Achievements', 'Leadership', 'Services', 'Contact']
const go = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'start' })

/** The whole portfolio as one readable page: for search engines, screen readers, and anyone in a hurry. */
export function Dossier({ onExplore, broken }: { onExplore: (() => void) | null; broken: boolean }) {
  return (
    <div className="page" data-page>
      <header>
        <nav aria-label="Sections">
          {nav.map((n) => (
            <button key={n} type="button" className="link" onClick={() => go(`page-${n.toLowerCase()}`)}>
              {n}
            </button>
          ))}
        </nav>
        <h1>{profile.name}</h1>
        <p className="roles-line">{profile.roles}</p>
        <p>{profile.intro}</p>
        <p className="muted">{profile.availability}</p>
        <div className="row">
          {onExplore && (
            <button type="button" className="btn primary needs-js" onClick={onExplore}>
              <Rocket size={16} aria-hidden="true" /> Explore the station in 3D
            </button>
          )}
          <Out href={profile.resume}>Resume (PDF)</Out>
        </div>
        {broken && <p role="alert">The 3D station could not run on this device, so here is everything as a page.</p>}
      </header>
      <main>
        <section id="page-about">
          <h2>About me</h2>
          <About />
        </section>
        <section id="page-projects">
          <h2>Projects</h2>
          <ProjectIndex>
            {(p) => (
              <div id={`page-project-${p.id}`}>
                <ProjectDetail project={p} heading={<h3>{p.title}</h3>} />
              </div>
            )}
          </ProjectIndex>
        </section>
        <section id="page-skills">
          <h2>Skills</h2>
          <p className="muted">The tools I use to build and ship.</p>
          <div className="pairs">
            {skillGroups.map((g, i) => (
              <div key={g.name}>
                <h3>{g.name}</h3>
                <SkillGroup index={i} onProject={(id) => go(`page-project-${id}`)} />
              </div>
            ))}
          </div>
        </section>
        <section id="page-education">
          <h2>Education</h2>
          <div className="pairs">
            {education.map((e, i) => (
              <div key={e.title}>
                <h3>{e.title}</h3>
                <EducationItem index={i} />
              </div>
            ))}
          </div>
        </section>
        <section id="page-experience">
          <h2>Experience</h2>
          <p className="muted">Two completed internships, one in research and one in Java development.</p>
          {experience.map((e, i) => (
            <div key={e.org}>
              <h3>
                {e.role}, {e.org}
              </h3>
              <ExperienceItem index={i} onProject={(id) => go(`page-project-${id}`)} />
            </div>
          ))}
        </section>
        <section id="page-certifications">
          <h2>Certifications</h2>
          <p className="muted">Each entry opens the original certificate.</p>
          <div className="pairs">
            {certifications.map((c, i) => (
              <div key={c.name}>
                <h3>{c.name}</h3>
                <Certificate index={i} />
              </div>
            ))}
          </div>
        </section>
        <section id="page-achievements">
          <h2>Achievements</h2>
          <Achievements />
        </section>
        <section id="page-leadership">
          <h2>Leadership</h2>
          <p className="muted">Positions of responsibility at Lakireddy Bali Reddy College of Engineering (LBRCE).</p>
          <Leadership />
        </section>
        <section id="page-services">
          <h2>Work with me</h2>
          <p className="muted">Three ways I help clients, each backed by projects you can open above.</p>
          <Services />
        </section>
        <section id="page-contact">
          <h2>Let’s work together</h2>
          <Contact />
        </section>
      </main>
      <footer>
        <p>AI and Data Science, LBRCE. Vijayawada, India.</p>
        <p className="muted">© 2026 {profile.name}</p>
      </footer>
    </div>
  )
}
