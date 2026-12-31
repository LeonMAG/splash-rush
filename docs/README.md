# Splash Rush development notebook

[Game overview](../README.md) · [Player guide](how-to-play.md) · [Build, tests and architecture](development.md) · [Contributing](../CONTRIBUTING.md)

This notebook records how a design choice affects play, what we measured and which questions still need a human playtest. Use [issues](https://github.com/LeonMAG/splash-rush/issues) for the backlog and [pull requests](https://github.com/LeonMAG/splash-rush/pulls) for implementation history.

## Placing a shot

The [long-pitch trial](shot-trial.md) compares a pass off a loaded rail with a second-jump strike. Try switching sides on the same feed. The notebook includes measured angle spread and a repeatable controller test.

## Jumping with the right stick

[Try Xbox](https://splashrush.vercel.app/?pad=xbox&ride=manual&jump=normal&camera=chase) · [Try Switch Pro](https://splashrush.vercel.app/?pad=switch&ride=manual&jump=normal&camera=chase) · [Compare Classic](https://splashrush.vercel.app/?pad=classic&ride=manual&jump=normal&camera=chase) · [Button reference](how-to-play.md#main-game-controls)

After a playtest of [the shoulder jump](https://splashrush.vercel.app/sr18-v11/), the rider found it awkward to accelerate with the stick and reach for the shoulder button to jump. The [new layout](https://github.com/LeonMAG/splash-rush/issues/56) puts speed back on the triggers. Right stick tilt controls the angle of the hull and the stick button controls jump timing. Press **RB** on Xbox or **R** on Switch Pro to use an item and **Y** to toggle ball cam.

**Try the same roll twice.** In calm water, hold the right trigger and tilt the right stick sideways. Press the stick in for a quarter second. Release the click while keeping the tilt, then click again. Center the stick before landing. Repeat the run with the other profile and check for a change in heading, an accidental item use or a loss of tilt during the second click. With a physical controller, check whether you can keep a shallow diagonal angle while pressing the stick.

The [standard gamepad mapping](https://w3c.github.io/gamepad/#remapping) describes the face buttons by position. The Xbox profile puts A at the bottom, while Switch Pro puts A on the right. A [GameSir Nova Lite](https://gamesir.com/support/manuals/gamesir-nova-lite) can appear as Pro Controller. Choose the profile that matches the button positions you want to use. Controller choice and steering mode are independent.

[The controller exercise](../qa/controller-profiles.mjs) drives the same virtual device with both profiles, including a reconnect, a full turn at speed and a stop into reverse. The [wave test](../qa/balance-match.mjs) checks the recovery prompt during an airborne wobble. Run each with Node after building the SR-18 lab. The [input tests](../tests/controller-profiles.test.js) also cover signed triggers, remapping and two controllers with different layouts. These runs simulate the browser inputs. A physical pad can report different axes, buttons or trigger travel.

## Keeping both thumbs on the sticks

[Earlier Xbox build](https://splashrush.vercel.app/sr18-v11/?pad=xbox&ride=manual&jump=normal&camera=chase) · [Earlier Switch Pro build](https://splashrush.vercel.app/sr18-v11/?pad=switch&ride=manual&jump=normal&camera=chase) · [Issue #54](https://github.com/LeonMAG/splash-rush/issues/54)

A rider using **A** to jump had to move a thumb back to the right stick to correct the landing. The first Xbox and Switch Pro profiles put jump on the right shoulder, lean on the triggers and speed on the right stick. Steering and bow pitch shared the left stick. On a shared screen, the left stick pointed the craft around the map and the D-pad controlled pitch. The archived build still loads the custom bindings for that layout.

Settings saves the profile choice under `splashrush.controller`. A `?pad=` link selects a profile for one visit. Classic keeps the previous SR-18 bindings available. Earlier notebook entries use the controls of the linked builds.

## Turning through 360 degrees

[One jump or two](air-control.md#one-jump-or-two) follows a rightward roll from the waterline to touchdown. Try the [free rotation build](https://splashrush.vercel.app/sr18-v10/?ride=manual&camera=chase&jump=normal) and the [previous release](https://splashrush.vercel.app/sr18-v9/?ride=manual&camera=chase&jump=normal) with the same approach. [Issue #52](https://github.com/LeonMAG/splash-rush/issues/52) tracks the change.

## Aiming a second jump

[Cutting across a pass](air-control.md#cutting-across-a-pass) compares two versions of Hull thrust with identical steering and a falling ball. It records how much the launch changes direction, when a counter input can save a landing and how the rail angle redirects a shot.

[Try Directional flip](https://splashrush.vercel.app/sr18-v10/?ride=manual&jump=flip) · [Try Hull thrust](https://splashrush.vercel.app/sr18-v10/?ride=manual&jump=normal) · [Air control and playtest](air-control.md)

Keep the handlebars steady and use the right stick or **IJKL** to reach a high pass. The two jump styles ask you to aim at different moments. One reads the stick on the second press. The other reads the angle the hull has already reached. Crossed waves can change that angle on the way up and the time available to level out.

## Following a pass over your shoulder

[Play with ball cam](https://splashrush.vercel.app/sr18/?ride=manual&camera=ball) · [Try chase cam](https://splashrush.vercel.app/sr18/?ride=manual&camera=chase) · [Camera design and playtest](ball-camera.md)

[Switching views and backing up](ball-camera.md#switching-views-and-backing-up) covers the camera arc, interrupted turns and reverse thrust. The [original reverse trial](https://splashrush.vercel.app/sr18-v7/) used half the current reverse speed. The [first ball cam trial](https://splashrush.vercel.app/sr18-v6/) is available for comparison.

Both views use the same handlebars. A press of **Y** or **C** switches between them mid-rally. The ball camera can turn all the way around the rider and see through the nearest section of a net.

## Steering from the saddle

[Manual lean](https://splashrush.vercel.app/sr18/?ride=manual) · [Automatic lean](https://splashrush.vercel.app/sr18/?ride=assist) · [Map steering](https://splashrush.vercel.app/sr18/?ride=map)

The SR-18 uses the bow as the reference for steering and aiming, even when the camera turns to follow a pass. [The steering study](helm.md) separates controller sampling, steering response and drift after a change of direction.

## Keeping speed through a turn

[Play the handling build](https://splashrush.vercel.app/sr18-v4/) · [Handling tests, camera study and vehicle data](handling.md)

Lean into a fast turn to hold your line. A sharp turn leaves an upright rider open to a side hit. A short directional warning gives you a chance to recover. During a breakaway, the camera shows your goal behind you.

## Finding the sweet spot on a crest

[Play the crest build](https://splashrush.vercel.app/sr18-v3/) · [Handling notes and test results](crest-drive.md)

Build speed with the trigger, lift off the face of a wave and catch a short burst at touchdown. This build also changed how much speed transfers to the ball and when crates surface during a rally.

## Balancing on a moving wave

[Play the previous trial](https://splashrush.vercel.app/sr18-v2/) · [Review the controls and measurements](balance.md) · [Inspect the fall at half speed](https://splashrush.vercel.app/studio/#fall)

The left stick steers and the right stick controls lean. New tests compare two crossings of the same wave and measure ball speed, landing accuracy and rebounds.

## Steering, jumping and landing with the SR-18

[Play the first SR-18](https://splashrush.vercel.app/sr18-v1/) · [Inspect the rider](https://splashrush.vercel.app/studio/) · [Read the comparisons](sr18.md)

The new rider steers with both hands, bends into boost and absorbs landings. The [SR-18 notebook](sr18.md) compares two Blender models, looks for contact with the saddle and measures the first playable frame in Football.

## Choosing visual upgrades at 60 Hz

[Rendering notes](rendering.md) explain the water experiment, geometry alternatives and lighting trade-offs. [Tracker #16](https://github.com/LeonMAG/splash-rush/issues/16) holds the three phases and acceptance checks.

## Testing four riders in Premier

The [performance notebook](performance.md) separates frame pacing, simulation and GPU cost. The [SR-17 rider lab](rider-lab.md) compares a two-level Blender model against the original in coastal and storm lighting. Both experiments run locally without changing the default game.

## Bringing the game to ten languages

New players start in English, even if the operating system uses a different language. [Language selection](../src/i18n.js) reads a saved preference when possible and falls back to English if storage is unavailable or the language code is invalid. The game has no voice tracks to switch.

To check a translation, start in a clean browser profile, change the language in Settings and reload. Try a match and pause it. Check the home screen, score, control labels and prompts. Include a long German label, East Asian characters and right-to-left Arabic. A string being present tells us little about its clarity under time pressure.

## High Tide · December 23, 2026

![Rider 07 at the start of Premier in the original Spanish build](images/kickoff.jpg)

| Player question | Decision | Evidence |
| --- | --- | --- |
| Can I control shot height? | [Use the bow, approach angle and wave slope](ball-contact.md) | [Impact and bounce tests](../tests/bow-contact.test.js) |
| Can I still see the rider in a storm? | [Combine environmental light, floodlights, reflections and foam](lighting.md) | [Map and goal comparisons](../qa/light-check.mjs) |
| Can I claim a reward while tracking the ball? | [Offer a peripheral roulette, sound and early activation](roulette.md) | [Keyboard, touch and simulated gamepads](../qa/items-qa.mjs) |
| Can I see my rider without waiting longer? | [Fit two shots inside the countdown](opening.md) | [Camera timing tests](../tests/broadcast.test.js) |
| Would a Blender model improve play? | [Compare details at three distances](models.md) | [Rider benchmark #13](https://github.com/LeonMAG/splash-rush/issues/13) |

### Three surprises from testing

1. **The larger field changed the first second.** A breaker could catch the second Premier rider at the start, 52 m from center. Both teams now have 1.15 seconds to maneuver. A test checks that the next wave can still capsize either rider.
2. **The opening shot cropped the bow at 4:3.** A shot framed for 16:9 now pulls back on narrow screens. We check the projected helmet, bow and stern throughout the move.
3. **Doubling both dimensions quadrupled the area.** In shared view the ball became tiny. The camera now follows the group and four yellow markers appear around a distant ball. Scoring, obstacles and pickups use the revised dimensions.

## Earlier experiments

- [From the CREATOR pilot to Splash Rush](origins.md)
- [Ten libraries reviewed for version 2](libraries.md)

## Add an entry

Describe what the player does and how it should feel. Record the previous behavior, version, map, inputs and a repeatable comparison. Link the original source and identify our adaptations. Separate simulation checks, visual checks and playtests. Link unresolved questions to issues with a concrete experiment.
