# SEABalan — Pelagic Observatory

A standalone English-language ocean simulation. Play as a neutral AI and keep three factions' trust above zero while managing the devices and observing the marine ecosystem.

## Run

With Python 3 available, open a terminal in this directory and run:

```sh
python3 -m http.server 8000 --directory dist
```

Visit http://localhost:8000. JavaScript modules require an HTTP server. All runtime dependencies and assets are bundled.

## Controls

- Drag to rotate the flat observation plate and scroll or pinch for small zoom adjustments.
- A / D switches sectors. M toggles the map. Hover a large basin on the plate (M · C · H) or a circle in Faction trust to read that faction's index; click to pin.
- With the observation field focused, Tab toggles observation notes. The toolbar also provides these controls.
- The console has 100 action points each seven-day cycle. Settle the cycle to run the simulation and refresh the budget.

## Source

`dist/main.js` connects the interface to the simulation. `dist/engine.js`, `dist/ecology.js`, and `dist/fish.js` implement settlement, ecological interactions, and fish populations. `dist/ocean.js` renders a planar Canvas 2D atlas of circuit marks, ecological pigments and abstract specimen signals, and `dist/avatar.js` renders the reactive operator. `dist/atlas.js` draws the three-faction influence diagram, the hover / pinned variable index and the specimen window; `dist/holo.js` builds the procedural particle holograms and their pixel icons; `dist/atmos.js` paints the ASCII and line-art background.

The simulation uses test values for cropped fish and visitor stress rules, material-specific removal, and automatic thermal throttling (22.5 °C plus fouling or an adult jellyfish bloom, then a 10-point compute reduction at the following settlement). The document does not specify the separate random device-failure event configuration, which is disabled. Material choices retain the same substrate capacity.

The interface uses locally installed Futura Light where available and bundles the thin Jost family as a fallback. The font license is included in `dist/assets`.

With the PDF's visible population coefficients, the no-intervention baseline reaches zero Mobile Life trust at cycle 15. Tested intervention strategies changed local catches and trust but did not extend survival beyond that cycle. The linked 30-cycle baseline in the PDF does not include numeric results in the attachment.

## Faction index and holograms

Hover a circle in the influence diagram (or a faction dot) to preview that faction's variable index for the current sector. Click the circle or the window to pin it; click again or press Esc to release. Select any specimen to open its particle hologram — drag to rotate, scroll to focus, drag the title bar to move the window.

## Undo, telemetry and the floating board

Interventions are provisional until the cycle is settled. **Undo** in the Interventions header (or Ctrl/⌘ + Z) reverts the latest action and returns its AP; the segmented AP meter shows spent-but-revertible budget as dashed cells. The stack clears at settlement.

The observation plate is a circuit board floating over cyanotype water and doubles as the instrument: the ENV bars (T.01–04), service column (T.05), food gauge (T.06), food-ratio pointer on the ruler, fish and visitor pins, M/C index bars, faction trust chips, C species dots and the noise trace all read live sector data. `dist/telemetry.js` renders the telemetry strip as contour-filled capsules with threshold ticks.

## Interventions console

The console under the plate holds the AP budget with Undo, the five interventions as raised tiles, the ripple forecast (NOW / T+1 / T+2 effects of each pending action, from `dist/forecast.js`) and **Next Turn**. Basin artwork is generated in `dist/basins.js`.
