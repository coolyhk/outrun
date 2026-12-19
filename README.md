# Sunset Drive '86

A vibrant 1986 OutRun-inspired pseudo-3D coastal arcade racing game built with pure HTML5 Canvas, Vanilla CSS, ES6 modules, and a procedural Web Audio synthwave engine — zero external dependencies or build steps required.

## Play Locally

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in Chrome (or any modern browser).

## Features

- **Classic Pseudo-3D Highway Engine** (`src/game.js`): Segment-based perspective projection with rolling hills, sweeping curves, centrifugal drift physics, Y-fork split roads, traffic dodging, atmospheric fog, speed lines, particle effects, and victory fireworks.
- **Branching Multi-Biome Routes** (`src/tracks.js`): Race from **Coconut Beach** through your choice of **Redwood Canyon** or **Palm Riviera**, finishing across **Alpine Pass** or **Sunset Strip**.
- **Hand-Crafted Procedural Sprites** (`src/sprites.js`): 2× supersampled offscreen vector sprites for the Ferrari-red convertible (`OUT 86`) with driver, passenger, fluttering scarf, brake lights, boost flames, and radial impact glow, plus 5 traffic vehicle types, palms, pines, cacti, umbrellas, billboards, chevron signs, gantries, and directional fork signposts.
- **Procedural FM / Synthwave Radio** (`src/audio.js`): Three selectable Web Audio stations (*Magical Breeze*, *Sunset Cruiser*, *Turbo Highway*) plus dynamic engine synth, gear shifts, tire screech, off-road rumble, and arcade SFX.

## Controls

| Action | Key |
| --- | --- |
| Accelerate | `↑` / `W` |
| Steer | `←` `→` / `A` `D` |
| Brake | `↓` / `S` |
| Drift & Turbo Boost | `Shift` / `Space` |
| Cycle FM Radio | `T` |
| Mute Audio | `M` |
| Pause / Resume | `P` / `Esc` |
| Quick Restart | `R` |

On-screen touch controls automatically appear on touch devices and narrow viewports.
