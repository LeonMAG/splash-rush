# Balancing on a moving wave

[Play the balance trial](https://splashrush.vercel.app/sr18-v2/) · [Current handling](crest-drive.md) · [Watch the fall at half speed](https://splashrush.vercel.app/studio/#fall) · [Compare the first SR-18](https://splashrush.vercel.app/sr18-v1/) · [Notebook](README.md)

## Try a crossing

Choose **Football** on **Storm Cape** with waves enabled. Approach a breaker bow first, then turn across its path. Keep steering with the left stick and lean against the roll with the right. A diamond beneath the boost meter shows which side is low. The arrow shows the correction to make when the roll is likely to become dangerous.

![On the low rail just before a capsize](images/balance-risk.jpg)

| Control | Gamepad | Keyboard | Touch |
| --- | --- | --- | --- |
| Steer | Left stick or D-pad | WASD or P2 arrows | Left pad |
| Lean | Right stick, horizontal | Z / X or P2 J / K | Slider above Jump |

Right means the rider's right, including when facing the camera. Both lean directions can be remapped in the controller panel. Raw device layouts vary. The trial leaves ambiguous axes unbound until assigned. The six open-water sports share the new hull controls. The Classic arenas retain their original rules.

## What counts as a save?

[Hull dynamics](../src/balance.js) sample the bow, stern and both rails from the same analytic swell used by the game. A moving craft can leave a breaker without the jump button. The launch uses approach speed and how fast the water was rising. Gravity acts in world space until the hull meets the moving surface again. Banks, landings, throttle, steering and the right stick contribute to the rider's pose. The position and speed of the roll determine how much time is left to correct. The CPU corrects at intervals that depend on difficulty.

The trial limit is **62°**. A fall releases any carried ball. After 2.15 seconds the rider returns in the clearer of the two home corners with 1.55 seconds of protection. The [stabilizer](../src/items.js) prevents capsizes and knockouts for its entire seven-second duration, including multiple impacts. Normal bumps can still move a protected craft.

In Football, Reef and Premier, hit the beam of an unprotected opponent with the bow while boosting. A direct approach needs at least 28 m/s toward the other craft, including at least 28 m/s of closing speed. The Ram item lowers this to 12 m/s. Frontal hits still bounce, glancing contacts apply a smaller roll impulse and teammates cannot knock one another out.

![Rider releasing the handlebars on Storm Cape](images/balance-ejection.jpg)

The [SR-18 rig](../tools/sr18-runtime.js) releases one hand first, draws up the legs, turns the head, braces on entry and paddles after resurfacing. The [flight path](../src/ejection.js) drives both the splash and the follow camera. This is a timed skeletal animation. Shared views and reduced motion skip the close camera. The studio's **Fall · ½×** button isolates the sequence. Scrub to 10.02 s for flight, 10.5 s for entry and 11.1 s for recovery.

## Ball control

A lower impulse gives passes more weight. The deck angle changes the direction of a strike, so an upper rail can lift a cut while the lower rail keeps it low. Waves favor a vertical skip over sideways acceleration. In Volley, returns allow 6.5% more flight time before applying the existing minimum net clearance.

| Coral Coast, straight shot from center | First SR-18 | Balance trial |
| --- | ---: | ---: |
| Forward ball speed at 21.5 m/s approach | 38.25 m/s | 29.08 m/s |
| Forward ball speed at 38.5 m/s with boost | 66.59 m/s | 50.70 m/s |
| Boosted flight to an open goal | 1.64 s | 2.22 s |

At a [football bank](../src/air-cushion.js), the incoming component perpendicular to the wall compresses a damped spring. Stored energy releases over several ticks and the ball carries on along the wall. A stationary ball receives no free kick. An invisible guard handles extreme contacts, with the goal mouth left open. [Volley](../src/volley-banks.js) has separate side and end cushions. Its landing predictor steps the same equations through the last fraction of a tick.

## Checks and limitations

- [Two identical controller runs](../qa/balance-match.mjs) used a simulated standard pad. Without correction the hull reached 62.21° and capsized. With the same steering and right-stick correction it peaked at 35.15° and landed. A simulated pad cannot establish how the action feels in a player's hands.
- [Hull tests](../tests/balance.test.js) check free flight, contact direction, protection expiry, held items, splash timing, corner re-entry and repeatability. [Ball tests](../tests/ball-cushion.test.js) cover posts, high shots, catches, bank energy and simultaneous challenges. [Volley tests](../tests/volley-banks.test.js) check containment and the landing marker.
- Chrome 159 via Metal on an M1 Pro with 16 GiB, 1366 × 768 drawing buffer, wakes on, 60 seconds per run. Timings are intervals between draw submissions. The [performance notebook](performance.md) describes the method.

| Sport | FPS | Median | p95 | p99 | Longest | Over 33.3 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Football, Coral Coast | 60.0 | 16.6 ms | 17.8 ms | 18.7 ms | 37.1 ms | 2 |
| Premier, Storm Cape | 59.9 | 16.7 ms | 17.8 ms | 18.6 ms | 51.1 ms | 3 |

Rebuild from the [SR-18 Blender export](sr18.md#reproduce-the-comparison) and the [browser test setup](development.md#optional-browser-tests).

```sh
npm test
node qa/sr18-rig.mjs
node qa/sr18-clearance.mjs
node tools/sr18-showroom.mjs
node qa/sr18-studio.mjs
node build.mjs --dev --sr18 --wake --balance
node build.mjs --sr18 --wake --balance
node qa/balance-match.mjs
node qa/release.mjs dist/Splash-Rush-SR18-Wake-Balance.html
env MODE=football MAP=coast SECONDS=60 OUT=qa/coast.json node qa/performance.mjs --sr18 --wake --balance
env MODE=premier MAP=storm SECONDS=60 OUT=qa/storm.json node qa/performance.mjs --sr18 --wake --balance
```

[Balance playtest #30](https://github.com/LeonMAG/splash-rush/issues/30) and [bank tuning #31](https://github.com/LeonMAG/splash-rush/issues/31) track the remaining playtests under [#19](https://github.com/LeonMAG/splash-rush/issues/19). Keep these settings opt-in until longer Mac and Windows runs and physical controller tests confirm them.
