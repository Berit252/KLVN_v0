# SEABalan — Pelagic Observatory

A standalone English-language ocean simulation. Play as a neutral AI, manage devices and marine ecosystems, and keep three factions' trust above zero.

## Official version

`dist/` is the single maintained, runnable version, consolidated on 2026-12-04. It includes the latest simulation rules, synchronized pause, signal minigame, material growth and shell artwork. Edit these files directly; no build step or dependency installation is required.

Previous `backup-before-*` snapshots have been removed. Use Git to track future revisions instead of copying runtime files into backup directories.

## Run

Serve `dist/` using a static HTTP server. For example, with Python 3 installed:

```sh
python -m http.server 8000 --directory dist
```

Visit http://localhost:8000. JavaScript modules require HTTP; opening `index.html` directly as a local file is not supported. Deploy the contents of `dist/` as the site root.

## Project structure

- `dist/index.html`, `dist/style.css`: page structure and styling.
- `dist/main.js`: interface, controls and simulation integration.
- `dist/engine.js`, `dist/ecology.js`, `dist/fish.js`: game rules, settlement and populations.
- `dist/materials.js`, `dist/equipment.js`, `dist/shell.js`, `dist/shell-art.js`: material rules, equipment efficiency and shell interface.
- `dist/forecast.js`, `dist/telemetry.js`: action previews and live metrics.
- Other JavaScript modules in `dist/`: active rendering, seasonal themes, tutorials, records and minigame dependencies imported by the application.
- `dist/assets/`: favicon, bundled Jost font and its required license.

## Controls

Drag the observation plate to rotate it; scroll or pinch to adjust zoom. A / D switches sectors and M toggles the map. Hover faction circles to preview their variable index and click to pin. Specimens open interactive holograms.

Interventions are provisional until settlement. Undo or Ctrl/Cmd + Z reverts the latest action and refunds its AP. Next Turn settles the seven-day cycle and refreshes the action budget. Follow the in-app tutorial and field guide for current intervention rules.
