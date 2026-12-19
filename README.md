# Karthik: The Space Frontier

A 3D space station you can explore, built as the portfolio of Banda Karthik. React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei and GSAP.

## Run it

Needs Node 22 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Type-check, build, and pre-render the text page into `dist/` |
| `npm run preview` | Serve the production build |
| `npm run earth` | Re-bake the Earth textures from Natural Earth map data |

## Edit the content

All personal information is in `src/content/`. The holograms, panels, map and text page all read from it, so a change there appears everywhere.

| File | Content |
| --- | --- |
| `profile.ts` | Name, roles, introduction, contact links, resume link, facts |
| `projects.ts` | The projects |
| `skills.ts` | Skill groups |
| `journey.ts` | Education, internships, certificates, achievements, leadership, services |

The hangar has eight bays, the lab six stations, the archive five frames and four plinths. Adding more items than that also needs a new stand in `src/world/layout.ts`. The same applies to education and experience sites.

## Where things are

```
src/
  content/     Personal information (the single source)
  world/       Station, planets, space, materials, textures, collisions
    layout.ts        Station plan: rooms, doors, bays, sites, distances
    installations.ts Everything you can interact with
  explorer/    Character slot (character.ts) and the stand-in suit
  vehicles/    Spacecraft and rover models
  systems/     game.ts (movement, flight, camera, interaction, travel),
               input, lighting, intro, loose cargo
  ui/          HUD, panels, map, help, loader, text page
  World.tsx    Canvas, post-processing, adaptive resolution
  App.tsx      Switches between the world and the text page
scripts/       Earth baking and pre-rendering
```

Open the site with `#read` to go straight to the text page. With `#debug`, the running game is available in the console as `game`.

## Character: permission needed

The brief asks for Astro Stardust from LionHeart Storyz. Their terms (https://lionheartstoryz.com/terms) allow personal use only and forbid copying or derivative works without written consent, and no official 3D model was found. The site therefore uses an original, plain astronaut as a stand-in. It is not Astro Stardust.

To use the real character:

1. Get written permission from LionHeart Storyz to show the character on a public portfolio.
2. Get, or have made with their approval, a rigged `.glb` model with clips named `Idle`, `Walk`, `Run`, `Float`, `Sit` and `Operate`.
3. Put it in `public/models/` and set `url` in `src/explorer/character.ts`.

No other code has to change.

## Deploy

The build uses relative paths, so `dist/` works on any static host.

- **GitHub Pages:** push to `main` with Pages set to "GitHub Actions". `.github/workflows/deploy.yml` builds and publishes.
- **Vercel or Netlify:** build command `npm run build`, output folder `dist`.

If the address changes, update the canonical and `og:` links in `index.html`.

## Assets

Station, planets, vehicles, suit and surface textures are generated in code. Earth's coastlines come from Natural Earth (public domain, through `world-atlas`). Project screenshots and the portrait come from the previous portfolio. The three projects without a live demo use diagrams labelled as concept artwork. Fonts: Plus Jakarta Sans and JetBrains Mono (SIL Open Font License), self-hosted.
