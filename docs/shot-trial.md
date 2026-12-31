# A longer pitch and two ways to place a shot

[Play Football or Premier](https://splashrush.vercel.app/sr18-playtest/?pitch=long&shot=combo&pad=switch&ride=manual&jump=normal&camera=chase) · [Practice on Switch Pro](https://splashrush.vercel.app/sr18-playtest/?pitch=long&shot=combo&pad=switch&ride=manual&jump=normal&camera=chase&drill=shots) · [Practice on Xbox](https://splashrush.vercel.app/sr18-playtest/?pitch=long&shot=combo&pad=xbox&ride=manual&jump=normal&camera=chase&drill=shots) · [Original contacts on the long pitch](https://splashrush.vercel.app/sr18-playtest/?pitch=long&shot=free&pad=switch&ride=manual&jump=normal&camera=chase)

This is an opt-in [playtest](https://github.com/LeonMAG/splash-rush/issues/58). These links use the manual handlebars, chase camera and Hull thrust. Press **Y** to look at the ball. Keep your normal drive, boost and item buttons. The pitch and shot settings last one visit.

## Try three contacts

**Original.** Drive at the ball slightly off center. Watch how much the result changes when the pass crosses your path from the other side.

**Banked pass.** Stay on the water. Start leaning left or right early enough to lower that side of the hull before contact. Hold the lean through the touch. You can steer straight while playing the ball out to a teammate. A wobble or a last-second flick will not load the rail.

**Pass + air shot.** Keep the water pass. To pick a side in flight, lean toward the intended exit and click the right stick a second time just before contact. The shot takes its heading from the bow at the click. You can start leveling the hull for landing. Pushing forward or pulling back with no lateral lean selects a straight hit. The pitch of the deck still affects height.

Switch **Settings → Shot control** during a match to compare the three. Change **Pitch size** before starting. The solo Football lobby also offers **Practice**. Hold full throttle without boost. On the jump cue, tilt the right stick halfway to one side and press it twice, releasing the click between taps. On keyboard use W, J or L, and Space twice. The ball rises 23 m from goal. A miss resets the approach. Score three times to finish. Try to choose the side before each feed.

## What changes in the solver

The long field is 160 × 336 m, up from 128 × 208 m. The dimensions describe the rectangle enclosing the rounded corners. Most of the extra space lies along the attacking axis. The first riders still start 46 m from the ball in Football and 52 m away in Premier. Supporting riders start farther back. Reef retains its original field. Goals still span 26 m and the ball radius remains 1.18 m.

The optical wake grid keeps the same number of cells. Each cell covers about 1.62 m on the long field. The surface height used for physics is independent of this texture.

For the pass, the commanded lean must agree with the hull's actual bank. For the air shot, sample the stick on the second jump. A loaded bank extends the angular range. A centered stick retains the original contact. The new direction can contribute up to 86% for 100 ms and fades smoothly to zero by 220 ms. A shallow glance or weak approach reduces that contribution. The same fraction of incidental sidespin is removed. Neither option adds speed, changes lift or increases reach. The incoming velocity, waves, deck and impact still set power and height. Simultaneous hits stay in the shared collision solver.

## Measurements

The [simulation tests](../tests/shot-control.test.js) use a 26 m/s approach, 0.25 radians of initial bank and half right input, 50 ms after the second jump. Angles below are degrees to the right of the bow.

| Change at contact | Original | Pass + air shot |
| --- | --- | --- |
| Ball offset −0.8 / 0 / +0.8 m | 2.9 / 15.9 / 27.6 | 12.2 / 14.0 / 15.6 |
| Cross velocity −12 / 0 / +12 m/s | 3.2 / 15.9 / 27.2 | 12.2 / 14.0 / 15.6 |

The [browser test](../qa/shot-trial.mjs) uses a separate, controlled falling pass, the same center line, a 25 m/s approach and a virtual Switch Pro stick held 80% to either side. Both contacts happened about 83 ms after the second press. The ball left at ±22.25° and 32.55 m/s, crossing the line 9.62 m either side of center. Both shots scored. These are repeatability checks. They do not measure hardware comfort, player accuracy or scoring odds in a match.

Run `node build.mjs --dev --sr18 --wake --balance` and `node qa/shot-trial.mjs` with Chrome and Playwright installed. For a local comparison, append `?pitch=long&shot=combo&ride=manual&jump=normal` to the browser URL. Add `&drill=shots` for feeds or change `shot` to `rail` or `free` for a different contact rule.
