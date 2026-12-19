# Sunset Drive '86 — 3D WebGL OutRun Arcade Racer

A true 3D WebGL OutRun 2006–inspired coastal arcade racing game built with locally vendored **Three.js (r170)**, pure ES modules, procedural PBR canvas textures, sculpted 3D vehicles & props, continuous C¹ highway splines with seamless Y-fork transitions, and a procedural Web Audio synthwave engine — zero build step required.

## Live Demo

- **GitHub Pages**: https://coolyhk.github.io/outrun/

## Run Locally

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in Chrome.

## Architecture

- `vendor/three.module.min.js` — Locally vendored Three.js r170 ES module.
- `src/textures.js` — Procedural HD CanvasTextures (asphalt with 4-lane markings, rumble curbs, chevron gore stripes, sand, grass, scrolling ocean, glow/smoke particles, plates, billboards, overhead gantries).
- `src/models.js` — Sculpted 1986 Ferrari Testarossa Spider convertible (clearcoat red paint, side strakes, quad taillights & bloom halos, `OUT 86` plate, cockpit, articulated steering wheel, driver, blonde passenger with animated 5-segment 3D scarf, 4 spinning/steering wheels, twin boost flames), 5 sculpted 3D traffic vehicles, palms, pines, cacti, mesa rocks, beach umbrellas, sailboats, rotating-beam lighthouse, billboards, chevron signs, street lamps, and overhead steel gantries.
- `src/track3d.js` — Pure continuous C¹ 3D spline course (`RoadCourse`), zero-gap Y-fork branching across 5 biomes (**Coconut Beach** → **Redwood Canyon** / **Palm Riviera** → **Alpine Pass** / **Sunset Strip**), seamless zero-jump branch commit, and watertight road/curb/guardrail/terrain mesh builder.
- `src/physics.js` — Pure OutRun 2006 arcade physics (`CarPhysics`): responsive grip, effortless `Shift`/brake-tap powerslides with exit turbo boost, guardrail deflection, Y-fork nose protection, overtaking traffic AI, slipstream drafting, and near-miss combos.
- `src/game3d.js` — WebGL renderer, shader sky dome with smooth biome transitions, PMREM clearcoat reflections, texel-snapped sun shadows, animated ocean, dynamic chase/close/bumper cameras, 3D tire smoke & persistent skid-mark strips, and Victory fireworks.
- `src/audio.js` — Procedural Web Audio FM synthwave radio (3 stations), engine synth, gear-shift blips, tire screech, wind-rush slipstream audio, and arcade SFX.

## Controls

| Action | Key |
| --- | --- |
| Accelerate | `↑` / `W` |
| Steer | `←` `→` / `A` `D` |
| Brake / Tap to Drift | `↓` / `S` |
| Drift & Turbo Boost | `Shift` / `Space` |
| Camera (`CHASE` / `CLOSE` / `BUMPER`) | `C` |
| Cycle FM Radio | `T` |
| Mute Audio | `M` |
| Pause / Resume | `P` / `Esc` |
| Quick Restart | `R` |
