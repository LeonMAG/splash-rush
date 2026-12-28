# What deserves a frame at 60 Hz?

[Notebook](README.md) · [Graphics tracker #16](https://github.com/LeonMAG/splash-rush/issues/16) · [Performance protocol](performance.md)

The size of the map is a poor proxy for available performance. One layer of transparent spray can cover the same pixel many times. A reflection can draw an arena twice. A skinned mesh spends time deforming every visible vertex. A small scene may therefore run out of time sooner than a large one. Use the same camera and seed to compare one change at a time, then measure the combined build.

The target interval at 60 Hz is 16.67 ms. The [original M1 Pro run](performance.md#twenty-minutes-on-storm-cape) averaged 60 FPS while its 95th percentile frame took 19.9 ms. Subtracting the GPU time from 16.67 ms would overstate what we can safely spend. Browser scheduling, CPU submission, input and GPU work overlap. Report both the average and the slow frames. A lower drawing resolution must be disclosed.

## Geometry

The existing [open water grid](../src/seascape.js) has 188 × 270 cells and stretches toward the horizon. [WebGL shader types](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/createShader) give us vertex and fragment processing. They do not expose the dedicated hardware tessellation stages used by some desktop pipelines.

The objective of tessellation still matters. For a jet ski, spend triangles on the silhouette, grip and shoulder motion. Bake tiny grooves into normals. Test 80,000 and 120,000 triangles for close shots against the SR-17 and switch to cheaper geometry with distance. For water, compare the present mesh with [nested regular grids](https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-2-terrain-rendering-using-gpu-based-geometry) that follow the camera. Blend ring boundaries and anchor displacement in world coordinates. A shot of a banking rider, a horizon pan and a rapid cut should expose cracks or sliding detail. Keep the existing mesh unless the new one earns its cost.

## Water response

A single surface height at each horizontal location can represent intersecting ripples. It cannot represent airborne droplets or a wave folding over itself. Separate three scales of movement.

1. The authoritative crest in [swell.js](../src/swell.js) drives hull response, ball behavior and wave timing. Preserve identical match outcomes across graphics settings.
2. A small damped wave field stores the recent paths of hulls and balls. Its slopes bend reflected light and its foam marks impacts. The [Three.js r180 water example](https://github.com/mrdoob/three.js/blob/r180/examples/webgl_gpgpu_water.html) illustrates carrying water state between frames. Our first test updates a reusable CPU grid so it works without float render targets, feedback passes or GPU readback.
3. Particles carry mist, thrown sheets and droplets through the air. The existing [breaker spray](../src/seascape.js) and [impact effects](../src/fx.js) provide a starting point. Visibility of the ball and aiming cues takes precedence over denser spray.

A [three-dimensional fluid grid](https://developer.nvidia.com/gpugems/gpugems3/part-v-physics-simulation/chapter-30-real-time-simulation-and-rendering-3d-fluids) adds depth slices and solver passes. Leave it out of the arena until a specific shot requires behavior that a surface and particles cannot produce. Evaluate a GPU height field first if grid resolution or uploads become limiting. For the river in #9, a separate current map could influence navigation without making gameplay depend on graphics quality.

## Light and atmosphere

- **Reflections.** Keep the [HDR probe](../src/sky-probe.js) for distant light. A selective [planar reflection](https://threejs.org/docs/pages/Reflector.html) could add nearby shapes. Compare a lower-resolution pass against the current projected contacts and avoid drawing the entire stadium again. Use rasterization only.
- **Occlusion.** Bake creases on static parts, then evaluate dynamic contact shadows in the saddle and on the deck. [Three.js GTAO](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/postprocessing/GTAOPass.js) needs intermediate buffers and filtering. Check for halos around the ball before adopting a screen-space pass.
- **Atmosphere.** [The horizon](../src/horizon.js) already has animated cloud noise and distance fog. Test local mist and depth layers against low-resolution volumetric clouds in Storm Cape. [Volumetric fog](https://dev.epicgames.com/documentation/unreal-engine/volumetric-fog-in-unreal-engine?lang=en-US) illustrates the risk of temporal trails. Check fast turns, lights and replay cuts.

## Reproduce the wake experiment

With the [browser test tools](development.md#optional-browser-tests) installed, run the following from the repository root.

```sh
node build.mjs --dev
node build.mjs --dev --wake
node build.mjs --wake
node qa/wake-check.mjs
OUT=qa/control.json node qa/performance.mjs --smoke
OUT=qa/wakes.json node qa/performance.mjs --smoke --wake
```

Open `dist/Splash-Rush-Wake.html` to play offline. The normal game uses the existing analytic contacts. The experiment adds a fixed 160 × 240 field sampled at 30 Hz, with two height arrays, a foam array and an RGBA8 upload. Each initialized water surface adds 600 KiB of CPU buffers and 150 KiB of texture data before driver overhead. Only the active surface ticks. Check accumulated resource use after visiting all venues. The field clears on new matches, countdowns and rewinds, and limits catch-up to three steps after a stall. Its optical effects do not displace game objects.

## Initial wake comparison on Mac

![An arcing wake in Emerald Lake](images/wake-turn.jpg)

The same 78 rendered frames of a scripted Emerald Lake turn yielded identical sampled times, phases, scores, positions and velocities for four riders and the ball. The water images differed at all four checkpoints. The two builds share the simulation. The experimental build adds highlights and foam to the existing trail without moving the hull.

[All 24 measurements](wake-metrics.csv) came from Chrome 159 on Apple M1 Pro via Metal at 1366 × 768. Three pairs of six-second Premier samples per venue were run in alternating order (off/on, on/off, off/on). Values are medians across the three runs per setting. Arrows mean control → wakes.

| Venue | FPS | Frame p95 (ms) | Draw CPU p95 (ms) | GPU p95 (ms) | Click to ready (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Coral Coast | 60 → 60 | 17.5 → 18.0 | 1.8 → 2.1 | 2.51 → 3.04 | 534 → 517 |
| Emerald Lake | 60 → 60 | 17.6 → 17.8 | 2.1 → 2.2 | 2.63 → 2.96 | 503 → 483 |
| Storm Cape | 60 → 60 | 17.6 → 17.7 | 2.4 → 2.1 | 2.46 → 2.92 | 500 → 476 |
| Classic | 60 → 60 | 17.6 → 17.6 | 2.0 → 2.1 | 2.21 → 2.67 | 412 → 412 |

GPU p95 increased by 0.33–0.53 ms across venues. The trial had five frames over 33.34 ms versus seven in the control. The longest trial frame was 39.9 ms. A first launch on Coral Coast took 1,178 ms. These short runs cannot establish sustained performance or a startup improvement. Keep the experiment optional for longer tests and a Windows comparison under [#17](https://github.com/LeonMAG/splash-rush/issues/17).
