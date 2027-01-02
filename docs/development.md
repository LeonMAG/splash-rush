# Development and verification

[Development notebook](README.md) · [Contribution guide](../CONTRIBUTING.md)

## Build

Run `npm ci`, `npm test` and `npm run build` from the repository root. Installing dependencies requires registry access or a populated cache. The build bundles scripts, artwork, two fonts and licensing notices in `dist/Splash-Rush.html`. The game creates geometry and materials locally.

## Engine choices

[Three.js and WebGL 2](https://threejs.org/docs/pages/WebGLRenderer.html) render the arena. [Jolt WebAssembly](https://github.com/jrouwe/JoltPhysics.js) handles towers and the football, including continuous collision detection against obstacles. The game calculates spin, jets, waves and simultaneous rider contacts. Volleyball uses a parabola with lateral forces shared by the landing marker and opponents. The main game uses a traveling breaker. The SR-18 trial adds [waves that cross it](air-control.md#reading-crossed-waves). Physics and rendering sample the same surface.

Simulation runs at 120 Hz independently of rendering. Rendering follows the display and can lower resolution under load. Football replays store up to 301 ball and rider poses at 60 Hz. The wave starts on the scoring frame, then the replay shows up to five seconds of actual play at normal speed and the ball settling into the net. Enter, gamepad confirm or the on-screen Skip button advances past a flyover, goal celebration, replay or victory lap. The game records no video. The framing test checks projected positions without testing occlusion.

Use [hardware measurements](https://github.com/LeonMAG/splash-rush/issues/11) and [model comparisons](models.md) to inform engine decisions. If native distribution and a scene editor become priorities, compare equivalent web scenes in [Unity](https://docs.unity3d.com/6000.0/Documentation/Manual/webgl-browsercompatibility.html) and [Godot](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html).

## Source map

| Modules in [src](../src/) | Responsibilities |
| --- | --- |
| archipelago, horizon, seascape, swell, [cross-seas](../src/cross-seas.js) | Open venues, scenery, jets, water, buoyancy and capsizing |
| ball-physics, open-ball, football, pitch | Jolt, goals, impacts, tricks, tactics and dimensions |
| items, drop-view, voyage | Inventory, takedowns, destinations and indicators |
| siege, siege-art, demolition | Forts, armor, charges, destruction, waves and scoring |
| broadcast, camera | Introductions, tracking, framing, cuts and replay |
| bay, baywater, matchball, premier-hud | Night stadium, reflections, ball panels, team markers and minimap |
| navigation, challenges, optimizer | Recast, obstacles, platforms and mesh optimization |
| fx, sunset, sports-art | Impact effects, sunset lighting and sport illustrations |
| [craft-stats](../src/craft-stats.js), drive | Per-course speed ranges, SR-18 parameters, acceleration, carving, [braking and reverse](ball-camera.md#switching-views-and-backing-up) and [crest jumps](crest-drive.md) |
| balance, balance-ui, ejection, [aerial](../src/aerial.js) | Turn load, side impacts, [recovery inputs](handling.md), [double jumps and landing risk](air-control.md), warnings, falls and respawn |
| [ball-camera](../src/ball-camera.js), [net-visibility](../src/net-visibility.js) | [Solo ball tracking](ball-camera.md), joint framing and net transparency |
| camera, bay | Solo defensive framing and goal visibility in the [SR-18 trial](handling.md#seeing-the-home-goal) |
| [ride-options](../src/ride-options.js), [heading](../src/heading.js) | Solo steering profiles, control hints and [rider-relative cues](helm.md) |
| sim, main, input, pads | Rules, driving, AI, menus, pause and controls |
| view, arena, power, circuit | Field, net, goals, shadows, trails, buoys and rings |
| water, resort, riders | Waves, caustics, scenery, spectators, vehicles and riders |
| sound | Original music and synthesized Web Audio effects |
| shell.html, style.css, i18n, menu-i18n | Responsive menus and localization |

## Optional browser tests

Install Chrome, then prepare Playwright and both HTML builds. Choose the relevant checks below. Screenshots go in `qa/`.

```sh
npm install --no-save playwright@1.66.0
npx playwright install webkit
npm run build
node build.mjs --dev
node qa/probe-camera.mjs
node qa/controls.mjs
node qa/playtest.mjs
node qa/items-qa.mjs
node qa/duel.mjs
node qa/opening.mjs
node qa/inspect-maps.mjs
node qa/pad-panel.mjs
node qa/release.mjs
```

The release test opens the standalone HTML. Development checks can inspect simulation state through `dist/lab.html`, built only with `--dev`. To reproduce the version 5 clips, install FFmpeg, create the output directory with `mkdir -p ../outputs` and run `node qa/film5.mjs` after building the lab.

## Language checks

Run `node qa/languages.mjs` after building and installing the browser test tools above. It starts Chrome with a Spanish browser locale, checks the English default, selects each language, opens the controls and confirms the venue survives reload. Change language from the home screen so a match in progress is never discarded. Keep the order of inline translations consistent with [the locale list](../src/i18n.js). Arabic text reads right to left while player sides and directional controls keep their game positions.
