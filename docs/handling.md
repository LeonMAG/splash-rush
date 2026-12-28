# Cornering, recovery and home defense

[Play this build](https://splashrush.vercel.app/sr18-v4/) · [New steering trial](helm.md) · [Compare the crest build](https://splashrush.vercel.app/sr18-v3/) · [Controls](how-to-play.md#sr-18-trial-controls) · [Notebook](README.md)

**Try this in Football.** Build speed along the touchline with RT. Cut toward the ball with the left stick. On your next run, lean into the turn with the right stick. Watch where you reach the ball and how much speed you keep. When a rival slips past, keep driving in the same frame of reference. The view backs up to show your goal.

## A straight is worth defending

The trial raises sustained top speed by 50% in every sport. Doubling the old Football limit would put normal running at 43 m/s, above the existing 38.5 m/s boost. The smaller increase preserves a reason to spend fuel. Steering and the simulation clock still run at 120 Hz. The speedometer shows actual travel over the water in km/h, including sideways drift.

| Course group | Previous → current full RT | Boost | Overdrive | Time and distance to 90% |
| --- | ---: | ---: | ---: | ---: |
| Open Football, Reef, Premier | 21.50 → 32.25 m/s | 38.5 m/s | 47 m/s | 2.47 s · 49.1 m |
| Open Circuit and Demolition, Classic Premier | 15.65 → 23.475 m/s | 26.8 m/s | 31 m/s | 2.06 s · 29.0 m |
| Volley and remaining Classic sports | 12.45 → 18.675 m/s | 21.8 m/s | 25.5 m/s | 1.58 s · 16.6 m |

These are straight runs from rest on a flat test surface, with walls taken out of the measurement. A short court can end before the rider gets there. Half of the effective throttle still targets 10.75 m/s on a football pitch. Three quarters reaches 21.5 m/s. The last quarter rewards holding a line. Airborne throttle alone cannot build the extra speed. Boost can.

| Football · elapsed | 0.25 s | 0.50 s | 1 s | 2 s | 3 s | 4 s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Full RT, no boost · m/s | 6.77 | 12.68 | 19.89 | 27.33 | 30.29 | 31.47 |

The [craft and course tables](../src/craft-stats.js) separate the rider's machine from the scale of the arena. The SR-18 profile holds acceleration, drag, steering, the proportion of momentum redirected into a turn, the speed multiplier and stability. A course supplies the base pace, run-up rate, boost limits and fuel use. Each match resolves the same immutable tune for all its riders. The existing game at the root URL still uses the original speed range.

For the [garage proposal in #35](https://github.com/LeonMAG/splash-rush/issues/35), compare a launch, a long straight, a 90° turn and a lateral hit before assigning a performance rating. A lighter hull could win the first 15 m and be easier to tip. A heavier hull could take the hit and lose time at the start. The current build has one profile. There is no equipment selection yet.

## What the right stick buys

The left stick sets heading. The right stick shifts weight relative to the rider. At speed, steering loads the outside edge of the hull. Leaning inward redirects part of the existing velocity along the new line. It also makes the hull less vulnerable to a side hit. This works on water in the six open sports. Classic keeps its simpler steering.

| Same full-throttle 90° input at 30 m/s | Speed after 0.40 s | Distance toward the new line |
| --- | ---: | ---: |
| Upright | 17.73 m/s | 3.64 m |
| 70% inward lean | 23.41 m/s | 5.75 m |

That is **32% more exit speed** in this maneuver. The [drive tests](../tests/speed.test.js) run it on both sides. A separate coasting test checks that rotating momentum cannot create energy. The cyan gauge, spray and water sound mark a supported turn. Amber means the rider has less margin for a side impact.

![A rightward recovery arrow below a rider crossing a wave on Storm Cape](images/lean-cue.jpg)

- Steering or leaning alone cannot throw the rider. On flat water the unassisted bank stops at about 46°. A 20-second test alternates extreme lean, sharp changes of direction and boost.
- A breaking wave, another hull or a fast ball striking the side can start a loss of balance. The ball must be moving into the hull faster than 14 m/s along the contact normal. Driving across a resting ball cannot trigger it.
- A short prediction of roll angle and angular speed triggers the arrow. Move the right stick in the indicated direction. Solo stereo cues point the same way. On a shared screen, player labels and separate sound channels identify each rider.
- At 62° the rider has about 0.16 s of grace while the hull catches. A recovery clears the original impact so holding the stick does not cause a second warning. Another hit can immediately start a new one. A deliberate square turbo ram can still eject an unprotected rider immediately.

The [collision tests](../tests/rail-control.test.js) use a 41 m/s incoming ball or 23 m/s closing speed between hulls on a loaded turn. An input starting 22 simulation steps (183 ms) after the warning saves both cases from either side. Ignoring the cue or pushing the wrong way loses both. These are scripted reactions. Human reaction time with a wireless pad still needs a playtest.

In a separate [Storm Cape crossing](../qa/balance-match.mjs), a simulated gamepad leaves the rider at 62° and swimming when there is no response. A correction based on the hull's motion limits roll to 26.4°. That script reads motion directly, so it measures the steering effect independently of human response to the warning. A second test waits for the arrow before moving the stick. A 250 ms delay saves this particular crossing, while a 333 ms delay leads to a fall.

## Seeing the home goal

![The defending pilot and the attacker remain visible through the near crossbar](images/defense.jpg)

In solo Football, Reef and Premier, [the follow camera](../src/camera.js) estimates pressure from the ball's path, position across the pitch and nearby opponents. It looks half a second ahead along the field. A slow dribble past the defender also counts. A wide pass down the touchline has less effect.

The view moves back and pitches down to fit both posts, the ball, the rider and the attacker. Its horizontal orientation stays fixed. The camera eases back in after a clearance. The [near frame](../src/bay.js) fades locally where it would cover a player or ball. Touch devices reserve more room along the lower edge. The wide view, shared camera, goal replays and falls keep their existing behavior.

The [projection test](../tests/defensive-camera.test.js) sends the ball toward goal at 36 m/s. Both posts are in view by the time the ball is about 35 m from the line, nearly a second before it would cross. The test covers five aspect ratios at 30, 60 and 120 Hz. A [browser test](../qa/defense-match.mjs) also checks the player, opponent and ball centers against control bounds at 1366 × 768, 390 × 844 and 844 × 390. Screenshots let us inspect the crossbar separately.

## Design references and alternatives

| Question | Reference | Decision for this trial |
| --- | --- | --- |
| What should a second stick do? | [MX vs. ATV Reflex](https://store.steampowered.com/app/55140/MX_vs_ATV_Reflex/) gives the player separate control of the rider and vehicle. | Make the same weight transfer useful for ordinary corners and emergency recovery. |
| Which way should the sound point? | The default [Forza Motorsport steering guide](https://support.forza.net/hc/en-us/articles/20964254277267-Forza-Motorsport-Accessibility-Support) pans toward the desired correction. | Match the right-stick input, even when the hit comes from the opposite side. Keep a visual cue for muted and mono play. |
| When should the view widen? | [Konami's eFootball Duel camera](https://www.konami.com/games/ca/en/topics/1756/) changes scale according to the play. [Cinemachine Group Composer](https://docs.unity3d.com/ja/Packages/com.unity.cinemachine%402.6/api/Cinemachine.CinemachineGroupComposer.html) describes framing a group of subjects. | Change the group when an opponent threatens goal. Preserve the player's directional reference. |
| How can several craft compete? | [Wave Race 64, rider attributes and customization](https://www.nintendo.com/eu/media/downloads/games_8/emanuals/nintendo_8/Manual_Nintendo64_WaveRace64_EN.pdf#page=4) separates acceleration, top speed and collision stability. | Record the handling tradeoffs before building a garage. Keep cosmetics independent. |

**Two experiments for a future playtest**

1. **Controlled slide.** Lean outward briefly, then release at the apex for a tighter pivot. Pay with exit speed and exposure to contact. Compare the time to face a loose ball after an overshoot against the current inside turn. Check how often a beginner triggers it by mistake.
2. **Brace for contact.** Hold weight toward an approaching opponent before impact to absorb a blow on a straight. Reduce steering authority during the brace. Compare intentional blocks, successful recoveries and time spent holding a defensive pose. Reject it if staying braced all game becomes optimal.

If the camera pulls back too far in a human playtest, try an edge indicator for the threatened post while retaining a closer view. Compare the defender's first turn direction, saves and how often the player loses track of the ball. Test one change at a time.

## Frame pacing and repeatable checks

The first warning exposed a hitch that average FPS concealed. Two 60-second Football runs showed intervals of 78.7 and 75.5 ms near the first warning. In a separate scene with match physics held still, the first arrow coincided with 74.1 and 57.8 ms gaps on two fresh pages. Replacing the special text symbols with basic text in the same scene brought the corresponding interval to 15.5 ms. The HUD now draws an existing vector icon and CSS marks, avoiding the first use of those fallback glyphs. The same two isolated trials then measured 17.0 and 18.5 ms.

The table reports time between draw submissions in Chrome 159 on Apple M1 Pro, Metal, 16 GiB, 1366 × 768. Each automated run lasts 60 seconds after the countdown.

| Match | Mean FPS | Median | p95 | p99 | Longest | Over 33.34 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Football on Coral Coast | 60.0 | 16.7 ms | 18.9 ms | 21.1 ms | 23.2 ms | 0 |
| Premier on Storm Cape | 60.0 | 16.7 ms | 18.5 ms | 19.1 ms | 24.1 ms | 0 |

These short runs do not establish sustained performance on all hardware. Longer sessions and Windows remain part of [frame pacing work](https://github.com/LeonMAG/splash-rush/issues/28). A wireless controller and the feel of the reaction window still need [human testing](https://github.com/LeonMAG/splash-rush/issues/30).

With the [browser test prerequisites](development.md#optional-browser-tests) installed, run the following from the repository root. The [first-cue diagnostic](../qa/recovery-timing.mjs) reports the longest interval near each of four warnings per page. Its timings depend on the machine. Only the presence and direction of the cue determine whether that diagnostic passes.

```sh
npm test
npm run build
node build.mjs --dev --sr18 --wake --balance
node build.mjs --sr18 --wake --balance
node qa/football-world.mjs
node qa/crest-match.mjs
node qa/balance-match.mjs
node qa/defense-match.mjs
node qa/impact-sound.mjs
node qa/recovery-timing.mjs
node qa/release.mjs dist/Splash-Rush-SR18-Wake-Balance.html
env MODE=football MAP=coast SECONDS=60 OUT=qa/coast.json node qa/performance.mjs --sr18 --wake --balance
env MODE=premier MAP=storm SECONDS=60 OUT=qa/storm.json node qa/performance.mjs --sr18 --wake --balance
```
