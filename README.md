# Four-Stroke Petrol Engine Simulator

An interactive, single-cylinder 3D cutaway that demonstrates the intake, compression, power, and exhaust strokes over a complete 720-degree cycle.

## Live site

After GitHub Pages is enabled, the simulator will be available at:

<https://swagat-sibasish.github.io/four-stroke-engine/>

## Use the simulator

- Play or pause the cycle, or choose a stroke from the phase list.
- Drag the cycle chart marker to scrub through crank angle.
- Adjust engine speed and slow-motion factor.
- Turn the crank manually in 15-degree steps or reset to 0 degrees.
- Drag the model to orbit, use the mouse wheel to zoom, and toggle component or charge layers.

The piston and connecting rod use slider-crank geometry. Valve lift windows include 10-degree lead and lag around the relevant stroke boundaries.

## Run locally

From this directory, start any static HTTP server. For example, with Python 3:

```powershell
python -m http.server 9081
```

Then open <http://localhost:9081/> in a WebGL-capable browser. Three.js and its OrbitControls addon are included in `vendor/three`; Google Fonts are loaded from Google Fonts with system-font fallbacks.

## Project contents

- `index.html` is the page entry point.
- `css/` contains the responsive drafting-sheet styles.
- `js/` contains the Inkworks UI kit and four-stroke engine mechanism.
- `vendor/three/` contains the vendored Three.js module, addon, and license.

The local development server and recording / screenshot helpers are kept in the working folder and excluded from the public site by `.gitignore`.
