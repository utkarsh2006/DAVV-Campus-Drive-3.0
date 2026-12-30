# DAVV Explorer 3D

A browser-based, Three.js campus cycling exploration demo inspired by the public DAVV Explorer experience. This repository combines a classic start-and-ride flow with a more polished 2.0-style interface, procedural 3D scene, bicycle/rider model, landmark markers, stamina, camera toggle and a clickable waypoint map.

> **Accuracy note:** The layout is traced from the Takshashila campus map drawn by Santosh Kansal (IET, DAVV), guided by the IT Centre, DAVV. Building heights, colours and details are approximations, not surveyed values.

## What's in the world

- Campus layout traced from the map, with the model main gate (opens as you approach)
- Department buildings with names, direction boards at junctions, sports grounds and garden
- Trees, bushes, swaying grass, flowers and a cloudy sky
- First-person cycling, dial speedometer, scoreboard, missions and generated sounds (`N` mutes, `J` toggles music)

Main files: `src/data/` (map and signs), `src/scenes/` (gate, buildings, nature, world), `src/addon.js` (game and sound), `src/gauge.js` (speedometer), `src/assets/` (tree and bush images).

## Game modes (press P or tap PLAY)

Boost rings on the roads, races with a ghost of your best run, a daily treasure hunt, rooms with live riders, tag, daily and weekly ranks, and a garage of unlockable colours. Phones get on-screen controls.

### Turn on online play
1. Create a project at supabase.com.
2. In **SQL Editor**, run `supabase/schema.sql`.
3. In Vercel, open **Settings → Environment Variables** and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (see `.env.example`). Never use the secret or `service_role` key.
4. Redeploy.

Without keys, rooms only connect tabs of one browser and ranks are per device. Scores come from the browser and can be faked, so do not tie prizes to them. Rooms are open to anyone who has the code.

## Requirements

- Node.js 18+ (Node.js 20 LTS recommended)
- npm
- A modern desktop or mobile browser with WebGL support

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

## Production build

```bash
npm run build
npm run preview
```

The deployable static site is generated in `dist/`.

## Controls

| Key / input | Action |
|---|---|
| W / ↑ | Pedal forward |
| S / ↓ | Reverse / slow down |
| A / ←, D / → | Steer |
| Shift | Sprint (uses stamina) |
| Space | Brake |
| M / Esc | Open or close campus map |
| C | Switch camera: first person (default), behind, front |
| B | Bicycle bell feedback |
| R | Respawn at the main gate |
| Mouse drag | Turn and look up or down |
| Mouse wheel | Zoom camera |

## Project structure

```text
DAVV-Explorer-3D/
├── public/                 # Static assets (add verified campus assets here)
├── src/
│   ├── data/places.js       # Editable landmarks and waypoint coordinates
│   ├── scenes/CampusScene.js# Three.js world, procedural buildings, rider and loop
│   ├── main.js              # UI, input handling, map and game state
│   └── style.css            # Responsive HUD and overlays
├── index.html
├── package.json
└── vite.config.js
```

## Customizing the campus

1. Edit the `places` array in `src/data/places.js` to add, remove or reposition points of interest.
2. Edit `src/data/campusMap.js` to adjust buildings, roads and grounds.
3. For a faithful campus layout, use a verified campus plan or GIS data and confirm permissions for any building imagery, logos or 3D assets.
4. Replace procedural buildings with optimized GLB/GLTF assets if available. Keep model sizes and origins consistent with the world coordinate system.

## Deploy to Vercel

1. Push this folder to a Git repository.
2. Import the repository in Vercel.
3. Framework preset: **Vite**.
4. Build command: `npm run build`.
5. Output directory: `dist`.

Online play needs the two variables above; everything else works without them.

## Notes

- The Google Fonts import is optional; the app falls back to system fonts when offline.
- The bicycle is a simplified procedural 3D model, not a licensed vehicle asset.
- Score, level, badges and streak are saved in the browser; discovered places reset each visit.
