# Driving the SR-18 over a crest

[Play the crest build](https://splashrush.vercel.app/sr18-v3/) · [Latest handling study](handling.md) · [Controls](how-to-play.md#sr-18-trial-controls) · [Previous trial](https://splashrush.vercel.app/sr18-v2/) · [Notebook](README.md)

Choose Football on Coral Coast with waves enabled. Point the left stick up the pitch, build speed with RT and tap A as the bow reaches the white lip. The rider takes one hand off the bars. A flash and a rising whistle confirm the timing. A gold wake and a second sound mark the boost when the hull lands. Try the same approach on Storm Cape and lean into the swell with the right stick.

![The rider raises a hand as the ski leaves a crest on Coral Coast](images/crest-perfect.jpg)

## Two decisions during a jump

The **start** of a button press determines whether the rider catches the crest. The **duration** determines height. The game checks the signed distance to the travelling crest at 120 Hz, accepting a fresh jump up to 12 ticks before or after crossing at more than 4 m/s. A press just after a wave launches the ski counts as a trick and leaves the midair dodge available. An unattended wave jump, a held button from an earlier hop and a press in the calm lake earn no trick. The opening 1.15 seconds of a serve retain wave protection.

The design draws on [Nintendo’s description of a jump boost](https://www.nintendo.com/en-ca/whatsnew/get-a-head-start-on-mario-kart-world-with-a-few-tips/) and [Maddy Thorson’s notes on forgiving jump timing](https://maddythorson.medium.com/celeste-forgiveness-31e4a40399f1). Our moving lip has a timing margin on both sides because its speed relative to the bow changes with approach direction. Frame rate affects when the display updates. It does not set the duration of the window.

A successful jump retains the ordinary surf refill of up to 25 units. Touching down starts a 0.32 s pulse of forward thrust without spending fuel. In a straight Football crossing with RT down this lifted speed from 21.5 to 25.7 m/s. Braking opposes the pulse. A fall or a new kickoff clears pending rewards. With reduced motion the hand stays on the grip and text and sound still signal the trick.

## Run-up, flight and stopping

The [drive model](../src/drive.js) resolves forward thrust and sideways slip in the ski’s frame. RT sets a target speed and LT brakes. Releasing both triggers lets the craft glide. The keyboard and touch pad supply throttle with direction. LB supplies its own thrust in the air. A second press of jump adds an impulse to the current velocity, so flipping against the direction of travel slows the ski down.

On flat water in Football, reaching 90% of normal cruising speed from rest now takes **1.18 seconds**, up from **0.33 seconds**. The top speed stays at 21.5 m/s. [Jump tests](../tests/drive.test.js) measure hull clearance above still water. A natural breaker adds its own height to the world-space trajectory.

| Jump held | Peak clearance |
| --- | ---: |
| One simulation tick | 1.58 m |
| 0.10 s | 2.33 m |
| 0.20 s | 3.16 m |
| 0.25 s or longer | 3.57 m |

A full jump from cruise covered **25.62 m** in 1.19 seconds. Holding LB from the eleventh tick until landing extended the same arc to **43.27 m**. The water strike uses relative vertical speed to drive suspension, bass, spray from the rails and the expanding ring. A hard ball strike produces a stronger transient and a larger flash at the ball’s actual altitude.

## Shot speed

The new contact model reduces the impulse of a soft touch and sheds more speed on a skip. Gravity stays unchanged in Football so an angled bow can still lift a shot. The highest transfer requires LB, forward momentum and alignment of the bow and the shot. [Ball tests](../tests/ball-cushion.test.js) use identical initial states on flat Coral Coast water. Values below are speeds along the shot normal.

| Approach | Previous trial | Current trial |
| --- | ---: | ---: |
| 10 m/s straight | 15.33 m/s | 10.92 m/s |
| 21.5 m/s straight | 29.08 m/s | 22.81 m/s |
| 38.5 m/s boosted at 45° | 36.35 m/s | 26.99 m/s |
| 38.5 m/s boosted straight | 50.70 m/s | 48.34 m/s |

In Volley the target and net clearance still determine the arc. Ordinary returns take longer and the shortest spike requires speed along the intended line.

## A rally starts with open water

After 20 seconds of live play a random crate starts rising in each half. The countdown, pause, replays and time between points do not contribute. The box becomes collectible after 0.75 seconds. It bobs and tilts with the local water slope. Ride through it to break the panels and start the item reel. Use X during the spin to queue activation or keep the item until needed.

![A crate breaks into panels as the item reel starts](images/crest-break.jpg)

Each side holds one box at most. A collection starts that side’s replacement timer and shortens the shared interval by two seconds, down to eight. An active timer on the other side keeps its percentage of progress. Waiting next to a box never banks a second one. A new point resets both slots and the interval. Circuit uses the live run as its clock. Demolition keeps its batteries. [Lifecycle tests](../tests/floating-crates.test.js) exercise both sides and blocked placements.

## Verification

The [browser exercise](../qa/crest-match.mjs) sends a simulated standard GameSir layout through normal input polling. It checks coasting, braking, an airborne turbo, a crest landing, delayed boxes and queued use. The [rig check](../qa/sr18-rig.mjs) follows the raised wrist, the other hand and both boots, including re-gripping and reduced motion.

[Offline Web Audio checks](../qa/impact-sound.mjs) render the crest, landing boost, crate break, splash and ball hits at 48 kHz. They check that each effect produces audio with headroom, and that hard impacts have more energy than light ones at equal distance.

Chrome 159, Apple M1 Pro, Metal, 16 GiB, 1366 × 768. These are intervals between draw submissions in 60-second automated runs after the countdown.

| Match | Mean FPS | Median | p95 | p99 | Longest | Over 33.3 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Football on Coral Coast | 60.0 | 16.7 ms | 17.6 ms | 18.3 ms | 21.6 ms | 0 |
| Premier on Storm Cape | 60.0 | 16.7 ms | 17.7 ms | 18.3 ms | 26.5 ms | 0 |

An earlier Premier run had intervals of 39.3 ms and 58.8 ms. A new shader appeared on the first break. The renderer now compiles the hidden pickup effects during loading. The second run included a collection, reveal and item use. The plays differed, so the two samples cannot isolate the cause of every spike. Long runs, Windows and physical trigger feel remain open under [hardware testing](https://github.com/LeonMAG/splash-rush/issues/11) and [handling playtests](https://github.com/LeonMAG/splash-rush/issues/30).

## Repeat the checks

Install the tools in the [development guide](development.md). Run from the repository root.

```sh
npm test
node build.mjs --dev --sr18 --wake --balance
node build.mjs --sr18 --wake --balance
node qa/crest-match.mjs
node qa/balance-match.mjs
node qa/impact-sound.mjs
node qa/sr18-rig.mjs
node qa/sr18-clearance.mjs
node qa/football-world.mjs
node qa/release.mjs dist/Splash-Rush-SR18-Wake-Balance.html
env MODE=football MAP=coast SECONDS=60 OUT=qa/coast.json node qa/performance.mjs --sr18 --wake --balance
env MODE=premier MAP=storm SECONDS=60 OUT=qa/storm.json node qa/performance.mjs --sr18 --wake --balance
```
