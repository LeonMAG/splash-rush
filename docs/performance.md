# Premier performance and rider comparison

[Notebook](README.md) · [Hardware measurements #11](https://github.com/LeonMAG/splash-rush/issues/11) · [Blender comparison #13](https://github.com/LeonMAG/splash-rush/issues/13)

## Match protocol

Run from the repository root with [Chrome and Playwright installed](development.md#optional-browser-tests). Close competing GPU workloads. Compare runs at the same browser version, display size, device scale, power profile and temperature. Record the reported GPU. A software renderer is useful for correctness but cannot certify a hardware frame budget.

```sh
node build.mjs --dev
node qa/performance.mjs --smoke
node qa/performance.mjs
```

The first benchmark samples six seconds per venue. The second runs for 20 minutes **per venue** and writes `qa/performance.json` after each one. Copy that report before running again or set `OUT`. Set `MAP` to `coast`, `lagoon`, `storm` or `classic` for one run. Override `WIDTH`, `HEIGHT` and `SECONDS` through the process environment. On macOS use `env MAP=storm OUT=qa/storm.json node qa/performance.mjs`. In PowerShell set `$env:MAP="storm"` and `$env:OUT="qa/storm.json"` before running Node.

Premier uses four riders and a seeded random stream. P1 steers toward the ball while pulsing boost, jump and equipment. Extend the match clock to include goals, kickoffs and replays without returning to the menu. Start sampling after the opening countdown. Frame times measure wall time between CPU draw submissions. The simulation column sums all fixed steps in a frame. Draw submission includes scene updates. Asynchronous WebGL timer queries sample GPU work every sixth frame where supported. CPU and GPU overlap. Do not sum their percentiles. Memory samples describe the JS heap and Three.js resource counts, excluding total process memory and VRAM.

Aim for 60 FPS (16.67 ms per frame). Report long frames separately so a good average cannot conceal stalls. The lab-only `--adaptive` variant reduces drawing resolution after two slow one-second windows, down to 66% per axis, and restores a tier after twelve healthy windows. It preserves HUD resolution and physics. The production renderer retains its existing policy pending a sustained comparison on lower-end hardware.

## First Mac measurements

Apple M1 Pro, 16 GiB, Chrome 159, WebGL via Metal. The drawing buffer stayed at 1366 × 768 with four riders. These six-second samples exercise the benchmark and establish an initial range.

| Venue | FPS | Frame p95 (ms) | Simulation p95 (ms) | Draw CPU p95 (ms) | GPU p95 (ms) | Click to ready (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Coral Coast | 57 | 17.7 | 0.4 | 2.3 | 4.31 | 507 |
| Emerald Lake | 60 | 17.5 | 0.4 | 2.0 | 5.00 | 463 |
| Storm Cape | 60 | 17.6 | 0.4 | 1.7 | 4.41 | 447 |
| Classic | 60 | 17.7 | 0.3 | 2.1 | 3.86 | 385 |

Coral Coast had a 285.5 ms outlier. A fresh 30-second repeat measured 1,800 frames at 60 FPS, p95 19.1 ms, maximum 40.4 ms and two frames over 33.34 ms. The original stall remains unexplained. A separate adaptive smoke run held native resolution on all four maps, so it cannot establish a benefit from scaling.

## Twenty minutes on Storm Cape

The original rider completed a full 1,200-second Premier match benchmark with effects enabled, four riders and the same Mac and viewport. All 71,988 frames used the native buffer. Mean FPS rounded to 60. The median was 16.7 ms, p95 19.9 ms and p99 21.3 ms. Seven frames exceeded 33.34 ms. The longest took 88.1 ms. The 60 FPS average therefore still includes occasional visible hitches.

Simulation p95 was 0.3 ms per frame, CPU submission p95 4.1 ms and GPU p95 5.01 ms across 11,998 samples. JS heap snapshots started at 49.0 MiB, peaked at 73.5 MiB and ended at 57.2 MiB. Texture count stayed at 11. Tracked geometries increased from 85 to 120. Repeated match restarts and explicit disposal checks would be needed to diagnose retention.

## Playable SR-17 trial

Use the [rider lab build](rider-lab.md) and add `--rider` to the benchmark. Each six-second run on the Mac above averaged 60 FPS. Frame p95 was 20.6, 20.9, 20.2 and 20.6 ms for Coast, Lake, Storm and Classic respectively. The corresponding GPU p95 values were 4.45, 4.47, 4.27 and 3.78 ms. Click-to-ready times were 1,055, 432, 411 and 526 ms. This metric excludes parsing the GLB before the menu opens. Recheck cold starts and frame pacing before adoption. The long Storm run used the original rider only. Other full-length runs and Windows hardware results remain open.
