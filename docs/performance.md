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
