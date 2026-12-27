# Lighting a 208 m arena

A warm rim and turquoise fill define the coast. Cool skylight keeps lake shadows readable. Moonlight, floodlights and violet edges separate storm riders from dark water. Each destination reuses one scene across sports. Switching adjusts the horizon, water, fog, stands, markers and jets. Goal geometry shares physics dimensions. Spray accounts for two simultaneous breakers on long fields.

## A shared environment

A strong white light flattened differences between arenas. We added directional sunlight, softer frontal light for rider numbers and a rim on the hull. Islands, buildings and palms retain shading calculated at scene creation.

[Scene.environment](https://threejs.org/docs/pages/Scene.html) lights physical materials from a panorama. [PMREMGenerator](https://threejs.org/docs/pages/PMREMGenerator.html) filters it by roughness. In `src/sky-probe.js` a 512 × 256 linear panorama includes a bright sun, mountains, hotels, sky, shore and floodlights. Four 16-bit channels take 1 MiB per venue before filtering and GPU copies. See [MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html).

## Reflections in motion

Following [Mark Finch in GPU Gems](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models), `src/seascape.js` separates large simulation waves from small ripples that scatter highlights. Grazing angles favor sky and downward views favor the bottom. Sampling shifts with the rider to approximate shoreline parallax. Nearby posts and markers reflect using their actual coordinates. Contact shadows follow the sun. Brightness compression affects highlights only.

This saves a second full scene draw. The approximation misses detailed reflections of riders and complex occlusion among moving objects.

## Reproduce the comparison

With Chrome and Playwright installed, run `node qa/light-check.mjs`. Set `WEBKIT_PATH` to the WebKit executable and repeat. Offline 1280 × 720 images land in `qa/light5-*.jpg`.

Version 5 covered eight views in three venues on both engines. Across 48 images we checked marker bounds, goal clearance, eight jet positions, post ends and crossbars. Isolated scenes took 19–46 draw calls, excluding live gameplay, interface and initial texture setup. [Issue #11](https://github.com/LeonMAG/splash-rush/issues/11) tracks frame times on physical devices.
