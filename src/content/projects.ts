export type Category = 'Java' | 'Web' | 'Research'

export interface Project {
  id: string
  title: string
  category: Category
  date: string
  summary: string
  details: string[]
  tools: string[]
  demo?: string
  repo: string
  /** A real capture of the live site, or original artwork that is labelled as such. */
  visual:
    | { kind: 'screenshot'; file: string; alt: string }
    | { kind: 'artwork'; art: 'chat' | 'crystal' | 'elevator'; alt: string }
}

const gh = (repo: string) => `https://github.com/Karthik291005/${repo}`
const site = (path: string) => `https://karthik291005.github.io/${path}/`

export const projects: Project[] = [
  {
    id: 'chatz',
    title: 'ChatzApplication',
    category: 'Java',
    date: 'July 2026',
    summary:
      'Real-time one-to-one chat app with registration, login and instant messaging over WebSocket and STOMP.',
    details: [
      'Full-stack chat application with user registration and login.',
      'Instant one-to-one messaging over WebSocket with the STOMP protocol.',
      'Layered Spring Boot backend: Controller, Service and Repository.',
      'Three Oracle tables (USERS, MESSAGE, ONLINE_USER) mapped through Hibernate.',
    ],
    tools: ['Java', 'Spring Boot', 'Spring', 'Hibernate', 'Oracle DB', 'WebSocket', 'STOMP', 'Maven', 'HTML5', 'CSS3', 'JavaScript'],
    repo: gh('ChatzApplication'),
    visual: {
      kind: 'artwork',
      art: 'chat',
      alt: 'Diagram: two clients exchange messages through a STOMP broker above Controller, Service and Repository layers and three database tables.',
    },
  },
  {
    id: 'gnn',
    title: 'GNN Crystal Energy Prediction',
    category: 'Research',
    date: 'May to July 2026',
    summary:
      'Group project at IIT Guwahati: a message-passing network that predicts DFT energies of ZrO₂ crystal alloys from atom-bond graphs.',
    details: [
      'MPNN pipeline that predicts DFT energies of ZrO₂ crystal alloys directly from atomic structure.',
      'Geometry files parsed with regex, then turned into atom-bond graphs with atomic and RBF edge features.',
      'Final model reached R² = 0.974 against a 0.789 baseline.',
      'Millisecond predictions in place of hours-long Quantum ESPRESSO calculations.',
    ],
    tools: ['Python', 'PyTorch', 'PyTorch Geometric', 'ASE', 'scikit-learn', 'NumPy', 'Pandas', 'Matplotlib'],
    repo: gh('IITG'),
    visual: {
      kind: 'artwork',
      art: 'crystal',
      alt: 'Diagram: a cubic ZrO₂ cell becomes an atom-bond graph, which becomes a single predicted energy.',
    },
  },
  {
    id: 'elevator',
    title: 'Elevator System Simulation',
    category: 'Java',
    date: 'May to July 2025',
    summary:
      'Core Java simulation of multi-floor elevator requests using SCAN-based scheduling on a TreeSet.',
    details: [
      'Handles multi-floor requests for floors 0 to 10.',
      'SCAN-based scheduling on a TreeSet keeps requests sorted and free of duplicates.',
      'Enum-based direction states and encapsulated classes.',
      'InterruptedException handling for robust execution.',
    ],
    tools: ['Java', 'OOP', 'TreeSet', 'Exception handling'],
    repo: gh('internship'),
    visual: {
      kind: 'artwork',
      art: 'elevator',
      alt: 'Diagram: an elevator shaft with floors 0 to 10 and a SCAN path that serves requests going up, then down.',
    },
  },
  {
    id: 'albarakah',
    title: 'Al-Barakah’s Food Ordering',
    category: 'Web',
    date: 'March 2026',
    summary:
      'Ordering website for a fruit bowl startup with a persistent cart, zone-based delivery pricing and WhatsApp orders.',
    details: [
      'Responsive, frontend-only ordering website for a fruit bowl startup.',
      'Persistent cart and zone-based delivery pricing.',
      'Orders are handed over through WhatsApp.',
      'PWA with a service worker for offline browsing.',
    ],
    tools: ['HTML5', 'CSS3', 'JavaScript', 'PWA', 'localStorage'],
    demo: site('Al-Barakahs'),
    repo: gh('Al-Barakahs'),
    visual: { kind: 'screenshot', file: 'albarakah', alt: 'Home page of the Al-Barakah’s Fresh Cut Fruits website' },
  },
  {
    id: 'wisecrest',
    title: 'WiseCrest Real Estate',
    category: 'Web',
    date: 'Client project',
    summary: 'Mobile-first property showcase that generates leads through an interactive Get Quote flow.',
    details: ['Mobile-first property showcase for a real estate client.', 'Interactive Get Quote flow that generates leads.'],
    tools: ['HTML5', 'CSS3', 'JavaScript'],
    demo: site('wisecrest'),
    repo: gh('wisecrest'),
    visual: { kind: 'screenshot', file: 'wisecrest', alt: 'Home page of the WiseCrest real estate website' },
  },
  {
    id: 'prasad',
    title: 'Personal Blog Website',
    category: 'Web',
    date: 'Client project',
    summary: 'Professional, responsive blog built for a client, with fast interactive elements.',
    details: ['Professional, responsive blog built for a client.', 'Client-side scripting tuned for fast interactive elements.'],
    tools: ['HTML5', 'CSS3', 'JavaScript'],
    demo: site('prasad-s'),
    repo: gh('prasad-s'),
    visual: { kind: 'screenshot', file: 'prasad', alt: 'Home page of the Prasad’s personal website' },
  },
  {
    id: 'pamu',
    title: 'Portfolio: Dr. Pamu Dobbidi',
    category: 'Web',
    date: 'Client project',
    summary: 'Six-page responsive site for an IIT Guwahati professor, with a filterable lightbox gallery.',
    details: [
      'Six-page responsive site for an IIT Guwahati professor.',
      'Carousel and filterable lightbox gallery.',
      'Announcement ticker and mobile navigation drawer.',
    ],
    tools: ['HTML5', 'CSS3', 'JavaScript'],
    demo: site('Portfolio'),
    repo: gh('Portfolio'),
    visual: { kind: 'screenshot', file: 'pamu', alt: 'Home page of Dr. Pamu Dobbidi’s academic website' },
  },
  {
    id: 'kalyani',
    title: 'Portfolio: Dr. Kalyani Dasari',
    category: 'Web',
    date: 'Client project',
    summary: 'Six-page responsive academic website with a carousel, lightbox gallery and announcement ticker.',
    details: ['Six-page responsive academic website.', 'Carousel, lightbox gallery and announcement ticker.'],
    tools: ['HTML5', 'CSS3', 'JavaScript'],
    demo: site('aknuport'),
    repo: gh('aknuport'),
    visual: { kind: 'screenshot', file: 'kalyani', alt: 'Home page of Dr. Kalyani Dasari’s academic website' },
  },
]

export const categories: Category[] = ['Java', 'Web', 'Research']
export const projectsUsing = (skill: string) => projects.filter((p) => p.tools.includes(skill))
