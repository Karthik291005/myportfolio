export const education = [
  { title: 'B.Tech, AI and Data Science', place: 'Lakireddy Bali Reddy College of Engineering', score: '85.5%', note: 'CGPA 9.05', year: 'Pursuing, 2027' },
  { title: 'Intermediate (MPC)', place: 'Sarada Educational Institutions', score: '93.9%', note: '', year: '2023' },
  { title: 'S.S.C', place: 'Sri Vijnana Vihara EM High School', score: '100%', note: '', year: '2021' },
]

export const experience = [
  {
    role: 'Research Intern',
    org: 'IIT Guwahati',
    meta: '15 May 2026 to 10 July 2026 · Guwahati, Assam',
    note: 'Completed under Prof. Dr. Pamu Dobbidi',
    points: [
      'Trained an MPNN-based graph neural network that predicts DFT energies of ZrO₂ crystal alloys.',
      'Parsed geometry files with regex and built atom-bond graphs with atomic and RBF edge features using PyTorch Geometric and ASE.',
      'Supported evaluation with R², MAE and RMSE.',
      'Helped enable millisecond predictions in place of hours-long Quantum ESPRESSO calculations.',
    ],
    comparison: {
      label: 'R² on crystal energies',
      rows: [
        { name: 'Baseline', value: 0.789 },
        { name: 'Final model', value: 0.974 },
      ],
    },
    projectId: 'gnn',
  },
  {
    role: 'Java Intern',
    org: 'Mindenious Edutech',
    meta: 'May 2025 to July 2025 · Remote',
    note: '',
    points: [
      'Developed a Core Java elevator simulation that handles multi-floor requests (floors 0 to 10).',
      'Implemented SCAN-based scheduling with a TreeSet for sorted, duplicate-free requests.',
      'Applied encapsulation, enum-based direction states and InterruptedException handling.',
    ],
    comparison: null,
    projectId: 'elevator',
  },
]

const drive = (id: string) => `https://drive.google.com/file/d/${id}/view`
export const certifications = [
  { name: 'Generative AI Fundamentals', issuer: 'AWS Academy', date: 'Jun 2026', url: drive('1ZpnA8Yxc0T5cOjfTJw6YLtg-Qk-I6Snt') },
  { name: 'Cyber Security Essentials', issuer: 'Cisco', date: 'Aug 2025', url: drive('1Dn6Ug_7vUUJk3OjsdiC5Vil6eSxomKy3') },
  { name: 'HTML', issuer: 'Infosys Springboard', date: 'Apr 2025', url: drive('1n9jc9cZbFBaPhjLfKytbXnY7Foa9JjUo') },
  { name: 'Python Fundamentals', issuer: 'Infosys Springboard', date: 'Nov 2024', url: drive('1b2YZcubP_NWFRN7DG72XCQ3VeJadVU9Q') },
  { name: 'Java Basic', issuer: 'HackerRank', date: 'Oct 2024', url: 'https://www.hackerrank.com/certificates/cd7541f24d34' },
]

export const achievements = [
  { title: 'All India Rank 7275, GATE 2026', detail: 'Conducted by IIT Guwahati' },
  { title: 'First Prize, Paper Presentation', detail: 'Lakshya 2K25, LBRCE' },
  { title: 'Second Prize, Hackathon', detail: 'LBRCE' },
  { title: 'Best Performer Award', detail: 'Spoorthi Literary Club, LBRCE' },
]

export const leadership = [
  {
    heading: 'Current roles',
    roles: [
      { role: 'Coordinator', body: 'Alumni Club', dates: 'Feb 2025 to present' },
      { role: 'Coordinator', body: 'Grievance Cell', dates: 'Feb 2025 to present' },
      { role: 'Class Representative', body: 'AI & DS-B', dates: 'Sep 2023 to present' },
    ],
  },
  {
    heading: 'Past roles',
    roles: [
      { role: 'Convenor', body: 'Spoorthi Literary Club', dates: 'Aug 2025 to Aug 2026' },
      { role: 'Student Incharge', body: 'Spandana Magazine', dates: 'Sep 2025 to Aug 2026' },
      { role: 'Central Coordinator', body: 'Annual Day 2K26', dates: 'Feb 2026' },
      { role: 'Central Coordinator', body: 'Lakshya 2K26', dates: 'Dec 2025 to Jan 2026' },
      { role: 'Coordinator', body: 'Student Council', dates: 'Sep 2023 to May 2025' },
    ],
  },
]

export const services = [
  {
    title: 'Websites for people and small businesses',
    text: 'Fast, mobile-first sites with the features a business needs: ordering, quote forms, galleries and WhatsApp links. Offline-capable when it helps.',
    tools: 'HTML, CSS, JavaScript, PWA',
  },
  {
    title: 'Full-stack Java applications',
    text: 'Layered Spring Boot backends with a database, REST or WebSocket APIs and a clean front end, built so the next developer can read them.',
    tools: 'Spring Boot, Hibernate, MySQL, Oracle',
  },
  {
    title: 'Data and machine learning prototypes',
    text: 'Turn a dataset and a question into a working, evaluated model with clear metrics, then into something you can demo.',
    tools: 'Python, PyTorch, scikit-learn, Pandas',
  },
]

export const steps = [
  { title: 'Share your brief', text: 'Tell me the goal, audience and deadline.' },
  { title: 'Agree scope and price', text: 'A written plan before any work starts.' },
  { title: 'Review working previews', text: 'You see live progress and give feedback.' },
  { title: 'Launch and hand over', text: 'Deployed, documented and yours to keep.' },
]
