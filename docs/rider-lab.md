# SR-17 rider lab

[Development notebook](README.md) · [Rider design](models.md) · [Performance](performance.md) · [Issue #13](https://github.com/LeonMAG/splash-rush/issues/13)

![SR-17 in the coastal arena](images/sr17.jpg)

The SR-17 is an experiment in keeping a racing silhouette at three distances. The game still ships its articulated procedural rider by default. This trial uses an original Blender hull, an articulated helmet, a rigid seated pose and a separate ejection clip. That trade-off matters when judging animation quality.

## Reproduce the prototype

Use a fresh checkout with `npm ci`, [Playwright and Chrome](development.md#optional-browser-tests), and Blender 5.3.1. Run these commands from the repository root. Replace `blender` with the full executable path if needed. On macOS that is usually `/Applications/Blender.app/Contents/MacOS/Blender`. Run the generator in a separate background process because it resets the Blender scene before building both meshes.

```sh
blender -b --factory-startup --python-exit-code 1 --python tools/blender/racer.py
blender -b qa/racer.blend --python-exit-code 1 --python tools/blender/check_motion.py
node tools/rider-preview.mjs
node qa/rider-preview.mjs
node qa/rider-runtime.mjs
node qa/compare-riders.mjs
node build.mjs --rider
node build.mjs --dev --rider
node qa/performance.mjs --rider --smoke
```

- Open `qa/racer.blend` for editing. `qa/racer.glb` contains both levels of detail. Select one root at a time when viewing the exported asset in another tool.
- Open `dist/Rider-Lab.html` offline to rotate, zoom, switch models and scrub the six-second clip. The jump peaks at 1.25 s, the hull touches down at 2.25 s and the rider leaves the saddle around 4 s. The original model has its own idle pose.
- Play `dist/Splash-Rush-SR17.html` for the experimental swap. Helmet colors distinguish teammates. Both teams use the same number. Jump and pitch come from the game simulation. Knockouts use the end of the clip until respawn, with the original instant hide for reduced motion. The lab variant is `dist/lab-SR17.html`.
- Regenerate the binaries and screenshots locally. Only the source and selected reference images belong in Git.

## Attachment checks

Blender samples both detail levels at 24 Hz. Frames 0–91 check hand and grip separation including the jump and landing. The maximum measured offset was below 0.001 mm. Frames 94–144 test the released rider against hull, bars and hardware using mesh intersection checks. No crossings were reported in those samples. This does not certify continuous contact between frames. Seated contact areas such as boots and gloves intentionally meet their supporting surfaces.

![Ejection pose in Storm Cape](images/sr17-fall.jpg)

## Matched render trial

Apple M1 Pro, Chrome 159 via Metal, 1280 × 720, 120 measured frames per case after eight warmup frames. Compare the same camera, arena and bobbing motion. A one-pixel synchronous readback after every frame forces rendering to finish. The figures include the arena. All four test copies share the blue GLB geometry. This isolates rendering from the gameplay simulation and team recoloring. The bundled GLB weighs 721,684 bytes.

| Venue | Riders | Near median, old → SR-17 (ms) | Near p95 (ms) | Far median (ms) | Far p95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Coral Coast | 1 | 3.9 → 1.8 | 4.8 → 2.3 | 2.2 → 2.1 | 2.5 → 3.1 |
| Coral Coast | 4 | 3.1 → 2.1 | 5.5 → 2.5 | 2.3 → 2.2 | 2.8 → 2.5 |
| Storm Cape | 1 | 2.5 → 4.1 | 3.2 → 4.6 | 4.0 → 4.7 | 5.8 → 5.4 |
| Storm Cape | 4 | 5.4 → 2.1 | 5.7 → 2.3 | 4.8 → 2.1 | 5.6 → 2.4 |

Four close riders went from 102,152 to 65,536 triangles and 48 to 24 model draw calls. At distance those figures went from 86,920 to 15,776 triangles and 36 to 20 calls. One close rider in Storm Cape took longer despite the smaller mesh. Repeat on Windows hardware and measure the playable version before considering a default switch. In particular, retain the original's steering and arm motion if we adopt the new hull.
