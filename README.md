# Turntime — 3×3 Cube Timer

A lightweight, local-first Rubik's Cube timer built with vanilla JavaScript modules.

## Run it

Because the app uses JavaScript modules, serve the folder over HTTP rather than opening `index.html` directly.

```bash
cd cube-timer
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Features

- Separate 3×3 timer and stage-split sessions.
- 20-move 3×3 scramble generation.
- Hold Space for 250ms, then release to start.
- Standard mode: any key stops; switching away from the tab also records the solve.
- Stage mode: Space records Cross, F2L, then Last Layer. The third split completes the solve.
- Per-session solve history, best, mean and last time.
- Stage mode includes average Cross, F2L, Last Layer and total times.
- Local browser persistence via `localStorage`.
- JSON export and import for backups.

## Project structure

```text
cube-timer/
├── index.html
├── README.md
└── src/
    ├── app.js
    ├── scramble.js
    ├── storage.js
    └── styles.css
```

## Notes

- The scramble generator creates valid-looking random-move scrambles and avoids consecutive turns on the same face. It is not a WCA random-state generator.
- Data is stored in the current browser on the current device. Export JSON backups if you want to move or preserve your solves.
- Stage split values are elapsed intervals: Cross = first mark, F2L = second mark minus first, Last Layer = final elapsed time minus second mark.
