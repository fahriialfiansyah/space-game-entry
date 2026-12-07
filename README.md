# Lanternfish

A space survey game for the desktop browser. Fly the survey ship *Lanternfish* through the Hollow
Reach, a sector of six star systems, before the mission clock reaches day 200.

- **Fly** with real drift: thrust adds velocity, gravity bends the dotted coasting path, and every
  burn and every kilometre costs fuel.
- **Scan** worlds, wrecks, comets and beacons by holding Space near them. Each discovery goes into
  the survey log and often changes the next move: an old star chart reveals a far system, a gas
  giant can be skimmed for fuel, a derelict patches the hull, a beacon fragment points to the next.
- **Land** the rover on surveyed rocky, icy, molten, crystal and toxic worlds and dig up three sites
  on a limited battery.
- **Plan** on the star chart (M): click a world to see the fuel and days a trip costs against the
  fuel range ring. Dock at Hearthlight Station for free fuel and refits, or at the outpost for data.
- **Find the Vesper**: three signal fragments triangulate the source of the call at the far edge of
  the Reach, past a radiation storm.

## Controls

| Key | Action |
| --- | --- |
| W / S | Thrust / retro burn |
| A / D | Turn |
| Shift | Boost (more thrust, more fuel) |
| Space or right mouse | Hold to scan; on the surface, hold to dig |
| E | Dock, land the rover, board the lander; hold low over a gas giant to skim fuel |
| M or Tab | Star chart |
| Left click | Plot a waypoint |
| Mouse wheel | Zoom |
| 1–6 | Buy fuel, repairs and refits when docked |

## Running

The game is the static files in `game/`, with no build step and no network request:

```sh
node serve.ts            # then open http://localhost:8080
```

`?shot=flight|chart|rover|report&seed=7` stages the screenshot scenes; `tools/render-screenshots.sh`
renders them to `screenshots/` with headless Chromium. `main.ts` hands the game in for make.fun.

## Layout

- `game/src/sector.js` grows the sector from a seed; `discoveries.js` is the catalogue of finds.
- `game/src/game.js` holds the rules; `physics.js`, `scanner.js`, `surface.js`, `ship.js` and
  `logbook.js` each own one system.
- `game/src/textures.js` paints planets, nebulae, stars and terrain; the `render-*.js` modules draw
  space, the HUD, the chart, the surface and the title, dock and report screens.
- `game/src/audio.js` synthesises every sound with Web Audio.

MIT licensed.
