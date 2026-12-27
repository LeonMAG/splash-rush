# From the CREATOR pilot to Splash Rush

Historical review from December 16, 2026. Times are local to Madrid. Source repository links require read access.

## Iterations

1. **Cota Cero.** The [pilot documentation](https://github.com/tweakeo/creator-god-simulator/blob/7a424b8e7fb285888948c68225e199337219f00e/PROYECTO.md) dates local delivery to December 15. The first 3D project entered Git at 00:16 the next day. It already shipped as one HTML file, supported simultaneous choices, reused the map on retries and joined or split character views.
2. **La segunda campana.** [PR 56](https://github.com/tweakeo/creator-god-simulator/pull/56) merged at 01:36 as fa07772. Separate branches handled campaign work, the rescue camera, two controllers, reload tests and distribution.
3. **El primer jardín.** Local commit 30c2f57 at 02:51 explored split-screen platform puzzles. Brasa and Bruma each build paths for the other. Coordination records confirm seven GPT-6.3 Astra work sessions for this reboot. The model behind the first pilot remains unconfirmed.
4. **Art and voice.** Local commit 6f80daa at 03:18 prepared an image and narration test. [Phase 80](https://github.com/tweakeo/creator-god-simulator/issues/80) covered scripting, voice, silhouettes, lighting and integration. The proposal included a visual reference and sample script. That build had no in-game voice.

## Lessons for the first build

We kept a standalone HTML file and fixed simulation steps. Parallel work on stadium, water, riders, audio and timed trials came together through repeated integration checks. Two local riders share a field and ball, so the camera showed both ends of the pool. Solo riders could choose chase or overhead views.

Early opponents returned almost every spike and kickoffs repeated. We tuned reaction time, accuracy and starting positions. We also improved ball visibility at serve and pause behavior when a controller reconnected with a button held.

## Verification at the time

- 18 Node tests covered simultaneous inputs, boost, jumps, waves, scoring, nets, goals, opponents, buoy recharge and ring crossings.
- Chrome and WebKit on macOS ran three offline modes with driving, boost, scoring, pause and restart. No network requests were observed.
- Simulated Chrome inputs covered two controllers, a keyboard alongside a controller, disconnects, reconnects and multitouch. Checks included landscape and portrait.
- No physical Windows PC, phone or controller was tested. The CREATOR project was read-only. Splash Rush was developed separately.
