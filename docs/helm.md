# Steering from the saddle

[Manual lean](https://splashrush.vercel.app/sr18-v5/?ride=manual) · [Automatic lean](https://splashrush.vercel.app/sr18-v5/?ride=assist) · [Map steering](https://splashrush.vercel.app/sr18-v5/?ride=map) · [Previous release](https://splashrush.vercel.app/sr18-v4/) · [Controls](how-to-play.md#sr-18-trial-controls)

This page covers the original steering trial. The [current trial](ball-camera.md) adds a view that tracks the ball while keeping the same steering.

A rider returning to defend had to push the left stick toward screen right and lean left to turn to the rider's left. The first stick specified a compass heading. The second specified a weight shift relative to the rider. The conflict was easiest to feel after a half turn.

The new solo default makes both sticks relative to the rider. Hold left to keep turning left, release to hold a heading and use RT to accelerate. The left stick alone can turn the craft in place. The right stick lets a rider carry momentum into the turn or counter a hit. Throttle, brake, boost, jump and item bindings are unchanged.

![A left turn on Coral Coast with the ball 24 meters to the right](images/helm.jpg)

## Compare one change at a time

Pause, select **Solo steering** and resume. With a standard controller, press Menu, tap D-pad down once, then press A to cycle and Menu to resume. On a keyboard press **V** during play. The game remembers an explicit selection. A link above temporarily overrides that preference on page load.

| Option | Left stick | Right stick | Camera |
| --- | --- | --- | --- |
| Handlebars | Turn the bow | Lean and recover | Behind the rider |
| Auto lean | Turn the bow | Unused | Behind the rider |
| Map steering | Point to a heading | Lean and recover | Fixed horizontal orientation with defensive framing |

Start with Auto lean in solo Football on Emerald Lake. Turn through 180°, then steer left. Try a short left-right correction and a long bend. Repeat with Handlebars, adding inward lean on the bend. Judge the exit line and your ability to face the ball again. Only then try Map steering. That last comparison also changes the camera. **C** toggles the wide view independently of steering.

Open-water sports use balance physics. Classic keeps its existing hull behavior, so the two handlebar profiles steer alike there. Two riders sharing one screen still steer on the map. A turn-based duel uses one camera at a time.

## Steering response and the feeling of delay

[Controller decoding](../src/pads.js) samples the browser controller once before the physics loop in each animation frame. A separate horizontal value for the handlebars starts at 10% of travel and ramps up continuously. It reaches one-to-one response at half travel. The old directional threshold was 19%. The original direction vector remains available for menus, map steering and directional dodges.

The [drive model](../src/drive.js) turns the bow on the first simulation step with a new sample. Full lock ranges from 5.35 radians per second at rest to 4.17 at top speed. A centered stick adds zero yaw. A small allowance for floating-point rounding in the accumulator keeps exact 30, 60 and 120 Hz clocks aligned with 120 Hz simulation steps. The animated grips follow the command while the rider's torso still settles over time.

The [browser test](../qa/helm-response.mjs) starts at 32.25 m/s, applies full right for 100 ms and then requests full left. It drives a simulated GameSir through the input loop and checks the angle passed to rendering. The table shows the **first simulation step after reversing**. Positive lateral speed points right.

| Control | Handlebar value | Change in lateral speed | Lateral speed still carried |
| --- | ---: | ---: | ---: |
| Map steering | +0.475 | +0.473 m/s | +5.85 m/s |
| Handlebars | −1.000 | −0.475 m/s | +8.97 m/s |
| Auto lean | −1.000 | −0.504 m/s | +9.58 m/s |

In the previous build at 60 Hz the bow already turned left but the handlebar and lateral acceleration were still to the right. With the new handlebars both switch immediately. The craft still moves right for a moment because the preceding turns built different amounts of lateral speed. This distinction matters when comparing how quickly each setup gets back to the ball.

At 30, 60 and 120 Hz the new steering also responded to 14% travel and stopped turning on the first step after release. These checks cover sampled input through simulation and submission to rendering. **One 8.33 ms simulation step is not an end-to-end latency measurement.** The wait for browser polling, controller connection, display refresh and the player's physical input remain unmeasured.

## How much does manual lean buy?

[Flat-water comparison](../tests/helm.test.js), full throttle, starting at 32.25 m/s. Each run holds full steering for 375 ms, turning approximately 90°.

| Technique | Exit speed | Angle between bow and velocity |
| --- | ---: | ---: |
| Upright | 30.28 m/s | 13.26° |
| Auto lean | 31.12 m/s | 9.58° |
| Full inward lean | 31.79 m/s | 5.51° |

Manual lean has the tightest line. Assistance supplies a partial weight shift and reacts to a dangerous roll. Strong repeated hits and square boosted impacts can still throw the rider. For a human playtest, record overshoots, accidental turns, falls and successful interceptions under each option. Compare the same player, water conditions and opponent difficulty.

## Camera and orientation

The [camera](../src/camera.js) follows the bow, keeps the horizon level and limits horizontal lag to 0.064 radians (3.67°). Reduced motion follows heading directly and disables speed-dependent lens changes. Volley gets extra space above the rider for high serves. Goal frames fade as the camera passes through them. The sky wraps continuously behind the player.

For an offscreen target the [indicator](../src/heading.js) computes its bearing from the rider in the camera's horizontal frame, including targets behind the lens. The radar shows the rider's heading on the field. Aerial dodges, magnetic throws, Volley aim and positional impact sounds use the corresponding rider or camera orientation.

## Verification

The standalone build was exercised in Chrome and WebKit. [Mode switching](../qa/helm-modes.mjs) uses a simulated standard pad. [Visual checks](../qa/helm-view.mjs) include portrait and landscape controls, both goals and turning away from the ball. [Camera tests](../tests/helm-camera.test.js) check the stern, helmet, horizon, serve, wave crossings and respawns.

Chrome 159 on Apple M1 Pro with 16 GiB and Metal, 1366 × 768. These are intervals between draw submissions over 60 seconds per match. The [automated pilot](../qa/performance.mjs) steers toward the ball in the selected control scheme.

| Match | Mean FPS | Median | p95 | p99 | Longest |
| --- | ---: | ---: | ---: | ---: | ---: |
| Football on Coral Coast | 60.0 | 16.7 ms | 20.2 ms | 22.4 ms | 26.5 ms |
| Premier on Storm Cape | 60.0 | 16.7 ms | 17.9 ms | 19.7 ms | 28.9 ms |

Repeat after installing the [browser prerequisites](development.md#optional-browser-tests). Physical controller feel and longer sessions are tracked in [#30](https://github.com/LeonMAG/splash-rush/issues/30) and [#28](https://github.com/LeonMAG/splash-rush/issues/28).

```sh
npm test
npm run build
node build.mjs --dev --sr18 --wake --balance
node build.mjs --sr18 --wake --balance
node qa/helm-response.mjs
node qa/helm-view.mjs
node qa/helm-modes.mjs
node qa/release.mjs dist/Splash-Rush-SR18-Wake-Balance.html
env MODE=football MAP=coast SECONDS=60 OUT=qa/coast.json node qa/performance.mjs --sr18 --wake --balance
env MODE=premier MAP=storm SECONDS=60 OUT=qa/storm.json node qa/performance.mjs --sr18 --wake --balance
```
