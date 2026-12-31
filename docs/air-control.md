# Aiming a jump with the SR-18

This exercise uses the [Classic controller layout](how-to-play.md#main-game-controls). The linked builds preserve its original inputs.

[Play the default flip](https://splashrush.vercel.app/sr18-v10/?ride=manual&jump=flip) · [Try Hull thrust](https://splashrush.vercel.app/sr18-v10/?ride=manual&jump=normal) · [Previous trial](https://splashrush.vercel.app/sr18-v9/?ride=manual&jump=normal) · [All controls](how-to-play.md#sr-18-trial-controls)

Start a solo Football match on Emerald Lake with **Handlebars**. Hold jump for a quarter second, release, then press again while the craft is rising. On the first attempt, leave the right stick centered. On the next, push it to the right as you press jump again. You can now reach a pass beside you while keeping the bow pointed upfield.

## One stick for the bow, one for your weight

| Action | Standard gamepad | Solo keyboard | Touch |
| --- | --- | --- | --- |
| Turn and accelerate | Left stick left or right, RT | A/D and W | Drag the left stick sideways and up |
| Bank left or right | Right stick left or right | J/L | Drag the right oval sideways |
| Lower or raise the bow | Right stick forward or back | I/K | Drag the oval up or down |
| Jump, release, jump again | A | Space | Jump button |
| Boost | LB | Left Shift or E | Boost button |
| Brake, hold to reverse | LT | S or B | Drag down on the left stick or hold Brake |

Combine the two weight axes to aim diagonally. In shared play, P1 uses **Z/X** for bank and **T/G** for forward and back. P2 uses **J/K** and **U/H**. The right stick follows the rider in every camera view. Use controller setup to rebind each of the four directions independently.

On open water, move your weight into a turn to carry speed. The hull resists tipping end over end more strongly than it resists rolling sideways. Once airborne, it rotates more freely. Hold boost and lean to bend your flight toward the lower side. Raising the bow adds lift and dropping it steepens the descent. **Auto lean** helps with turns and recovery and softens rotation in the air. You can still aim the second jump.

## One jump or two

[Try the roll in chase cam](https://splashrush.vercel.app/sr18-v10/?ride=manual&camera=chase&jump=normal) · [Compare the previous controls](https://splashrush.vercel.app/sr18-v9/?ride=manual&camera=chase&jump=normal)

1. Hold the right stick partway to the right for half a second on calm water. The hull settles into a bank. Hold **A** for a quarter second and move the stick fully right. Release **A** while keeping the stick over. As the hull comes back around, center the stick just before it reaches level.
2. Repeat that launch and tap **A** again just after releasing it. Keep the stick over until the deck comes back around. With Hull thrust, pressing while the deck is already upside down can shorten the flight sharply.
3. Try a slower roll with half stick. Center it halfway through the move to brake. There is a short pause before leveling begins. Push left to reverse the rotation. Try the same control with a forward, backward or diagonal tilt.

The first jump samples the deck on the water. A deeper lean trades height for lateral reach. The held portion of that jump keeps its original direction. On the second press, Hull thrust samples the deck again. Directional flip reads the stick instead. With either style a sustained turn accelerates under your control. A fresh flick on the second press still triggers the single animated trick in Directional flip. Auto lean helps the rider return upright and limits voluntary rotation.

In [the browser exercise](../qa/air-control.mjs), a virtual standard controller held RT and leaned 62% right for 30 frames before launch. The stick went fully right on takeoff. The second run added one press 17 frames later. The rider centered the stick just before level in each run. These are counts from launch at 60 Hz with special waves off.

| Hull thrust run | First return to upright | Touchdown | Time left for a correction |
| --- | ---: | ---: | ---: |
| Single jump | 77 frames (1.28 s) | 84 frames | 0.12 s |
| Second press | 50 frames (0.83 s) | 89 frames | 0.65 s |

The [launch tests](../tests/launch-angle.test.js) check impulse and speed limits. The [rotation tests](../tests/free-rotation.test.js) track consecutive deck normals through inversion and check release, reversal and landing. The [replay tests](../tests/replay-spin.test.js) check continuity when a turn crosses 180°.

## Comparing the two second jumps

Choose **Settings → Double jump** or open either link above. The game remembers a choice made in Settings. A link sets the starting style for one visit. Each launch earns one second press. Try the same bank to the right in each style.

| Style | What determines direction | When to move the right stick |
| --- | --- | --- |
| Directional flip (default), `?jump=flip` | Stick direction and travel relative to the bow | Move it as you press jump. Even a level craft can dodge sideways immediately. |
| Hull thrust, `?jump=normal` | An impulse perpendicular to the actual deck | Bank first. Press jump while the right side is low, then center the stick. |

A centered flip adds a vertical pop and preserves horizontal momentum. More stick travel shifts the move toward a stronger horizontal kick. Pull back just under the ball for a scoop. In Football, the hit gains lift at the cost of forward power. In Volley, the ball spends longer in the air. Try a diagonal press to place a return away from the receiver.

With Hull thrust, centering the stick just before the second press can still send you sideways. The deck takes time to level out. An inverted craft can even push itself toward the water. In both styles, steering after the second press changes the bow without rotating the impulse you already received.

## Cutting across a pass

[Revised Hull thrust](https://splashrush.vercel.app/sr18-v9/?ride=manual&camera=chase&jump=normal) · [First Hull thrust](https://splashrush.vercel.app/sr18-v8/?ride=manual&camera=chase&jump=normal) · [Playtest #50](https://github.com/LeonMAG/splash-rush/issues/50)

Accelerate into a pass on the right. Hold **A** and **LB**, bank right and release **A** after a quarter of a second. Press **A** again while the right rail is low. The spray points opposite the launch. The hull keeps rolling as it slides sideways, so start a short left correction before it reaches the limit. Center the stick when the dot returns toward the middle.

The launch samples the deck normal once. Faster approaches and deeper banks increase the impulse. Gravity continues to act throughout the flight. Holding boost now retains more lateral velocity, and countersteering can redirect the jet while the hull is still rolling. Auto lean halves the angular kick. The directional flip remains the default.

For the [earlier Hull thrust comparison](https://github.com/LeonMAG/splash-rush/pull/51) in Football we replayed identical inputs at 120 Hz, with the bow fixed and waves disabled. The right stick read 0.84 right and 0.50 forward before the dead zone. The second press came 0.30 s after takeoff, with the craft banked about 47.5°. The [dropping pass test](../tests/aerial.test.js) includes ball position, velocity and timing.

| Measurement | First Hull thrust | Revised Hull thrust |
| --- | ---: | ---: |
| Heading of motion relative to the bow just after the second press | 12.4° | 21.4° |
| Heading of motion after another 0.5 s with boost held, in a clear lane | 5.9° | 16.6° |
| Falling pass at x = 6.65 m and z = 28 m | Miss | Contact |

In open-water Football the [contact solver](../src/football.js) uses the rail angle at impact for 80% of the directional tilt and retains 20% from the launch. Approach speed and the point of contact shape the final cut. Pitching the bow down can drive the ball down. Volley uses the same tilt blend to place the return across the net. The [contact tests](../tests/hull-contact.test.js) cover mirrored shots, glancing contacts, reach, speed limits and simultaneous challenges.

## Getting the landing right

The oval shows the hull's current tilt. The center is level. The percentage tells you how close you are to the rim. The rim combines a **62° sideways** limit and a **78° fore-and-aft** limit. A diagonal landing can reach it before either angle reaches its individual limit. For example, 50° of bank and 50° of pitch together put the dot beyond the safe area.

Release the right stick early. The hull rolls toward level and the bow settles toward the flight path. A voluntary tilt beyond the rim is recoverable while airborne. Touching down there can throw an unprotected rider. A sideways hit can also trigger a short recovery window. Follow the arrow to counter the roll. Classic pools let you practice both jump styles with automatic recovery on landing and no open-water capsizes.

The [balance model](../src/balance.js) computes landing risk as `hypot(bank / 62°, pitch / 78°)`. The dot stays on the rim at 100% risk. The rim lights up past 90°. Near inversion the dot fades and returns on the other side as the shortest way back to level changes. The simulation keeps measuring the angle even when the dot fades.

## Reading crossed waves

On Coral Coast or Storm Cape, watch the side of the craft as well as the water ahead. A broad crest, a curved front or a compact mound can cross the main breaker. Two positive crests build a higher ramp. A trough cancels part of a crest. Hitting a wave broadside puts more load on one side of the hull.

Try the same approach head-on and sideways. A well-timed jump at the lip leaves the second jump available and rewards a clean landing with a short burst. Disable special waves in Settings to isolate the difference between a tap and a full hold.

[Crossed waves](../src/cross-seas.js) use the match seed and clock. Their directions and shapes can change during play without drawing from the item or opponent random stream. The [surface sampler](../src/swell.js) and water shader use the same wave parameters. The hull samples the center, bow, stern and both sides of the craft.

## Tuning the SR-18

These values come from the [craft profile](../src/craft-stats.js), [takeoff logic](../src/drive.js) and [second jump](../src/aerial.js). They describe inputs to the simulation. The height reached depends on hold time, the surface, existing velocity and boost.

| Parameter | Current setting |
| --- | --- |
| Initial upward speed on flat water | 3 m/s |
| Launch angle | Up to 60% of the horizontal component of the deck normal, with a small dead zone for passive water motion. The remaining impulse supplies lift. |
| Held jump | 56 m/s² of thrust along the launch axis for up to 0.25 s, with 22 m/s² of gravity |
| Timed crest | 0.10 s window on either side of the crossing, with lower sustained thrust after a successful jump |
| Super Jump | An extra 3.4 m/s at takeoff, once within eight seconds of activation |
| Second press | 8.6 m/s of lift for a centered flip. Both styles cap upward speed at 17 m/s after the press. |
| Hull thrust | 11.4 m/s along the deck normal, plus up to 3.8 m/s from tilt and 4.4 m/s from carrying speed into a tilted launch. |
| Jet under Hull thrust | Lateral damping of 0.48 per second under boost, compared with 1.95 in ordinary flight. The horizontal speed budget still applies. |
| Full directional flip | 11.2 m/s horizontal impulse before speed limiting, with 12% more under boost |
| Air rotation | Full stick commands 4.8 rad/s in roll or 4.65 rad/s in pitch. A diagonal shares the stick travel. |
| Second jump | Up to 1.75× the original rate at full deflection until landing. Smaller inputs keep fine control. |
| Neutral | Brake the turn and hold briefly for 0.15 s before automatic leveling resumes. |
| Reverse | Hold the brake for 0.16 s near rest. Full pressure targets 50% of unboosted forward speed. |

Super Jump can appear in [open-water crates](../src/items.js) in every sport except Demolition. Press **X** or **Q** to activate it. The next takeoff consumes it. You still have the ordinary second jump.

## Reference runs

On flat water in Football at 120 simulation steps per second, with no boost or second press, the following heights are relative to the waterline. The shortest input occupies one simulation step. A physical tap usually lasts longer.

| Hold | Peak height | Time airborne |
| --- | ---: | ---: |
| 1 step | 0.29 m | 0.33 s |
| 50 ms | 0.72 m | 0.53 s |
| 125 ms | 1.88 m | 0.88 s |
| 250 ms | 4.89 m | 1.44 s |
| 250 ms with Super Jump | 7.77 m | 1.78 s |

The [aerial tests](../tests/aerial.test.js) check the deck normal against the Three.js pose, the two types of contact, the one-use reward and matching trajectories at 30, 60 and 120 Hz. Run [the browser exercise](../qa/air-control.mjs) with `node qa/air-control.mjs` after building the lab page. It uses a simulated standard gamepad, switches the style through Pause and checks the moving dot.

In the first air-control trial, two 30-second Chrome 159 runs at 1366 × 768 on an M1 Pro used [the maneuver script](../qa/performance.mjs) to brake into reverse, switch views, boost and use both jumps. Football on Coral Coast averaged 60.0 FPS (95th percentile frame time 18.6 ms, maximum 31.1 ms). Premier on Storm Cape averaged 59.9 FPS (17.8 ms, maximum 41.5 ms). One Premier frame exceeded 33 ms. Longer sessions and Windows hardware remain part of [frame pacing #28](https://github.com/LeonMAG/splash-rush/issues/28).

For the revised Hull thrust, the same two 30-second scenarios averaged 60.0 FPS each. Football recorded an 18.5 ms 95th percentile and a 30.1 ms maximum. Premier recorded 18.7 ms and 27.8 ms respectively. These short runs include both styles and camera switches. They cannot establish sustained frame pacing on other machines.

For free rotation, both scenarios averaged 60.0 FPS. Football recorded an 18.0 ms 95th percentile and a 27.0 ms maximum. Premier recorded 17.9 ms and 28.9 ms respectively. Neither run had a frame over 33 ms.

## Repeating the comparison

1. On Emerald Lake, compare a tap, a full hold and a centered double jump. Repeat while reversing. Check that the rider keeps moving backward during a vertical pop.
2. In Volley, aim at the far corner with a diagonal flip, then try the same return with a backward scoop. Compare landing position and time for the opponent to react.
3. On Storm Cape, cross a moving front under boost. Try centering the stick early and then just before touchdown. Record the dot position, successful recoveries and falls.
4. Switch between chase and ball cam and repeat a sideways save. Run the same route with Auto lean and a manual rider.

For a local comparison, follow the [development setup](development.md), then run `node build.mjs --sr18 --wake --balance`. Open `dist/Splash-Rush-SR18-Wake-Balance.html` and change the jump style in Settings.

The [takeoff tests](../tests/drive.test.js) compare a tap, half hold and full hold at 120 Hz. The [input tests](../tests/balance-input.test.js) check both stick axes, signed triggers, keyboard diagonals and touch cancellation. The [attitude tests](../tests/attitude.test.js) check tilted landings, air steering and recovery. The [wave tests](../tests/cross-seas.test.js) check repeatability, crest shapes and interference. The [reverse tests](../tests/reverse.test.js) cover all six sports. These checks complement the playtest above.

Follow [air control #42](https://github.com/LeonMAG/splash-rush/issues/42), [reverse #45](https://github.com/LeonMAG/splash-rush/issues/45), [two-axis balance #46](https://github.com/LeonMAG/splash-rush/issues/46), [crossed waves #47](https://github.com/LeonMAG/splash-rush/issues/47) and [Super Jump #48](https://github.com/LeonMAG/splash-rush/issues/48). The [garage proposal #35](https://github.com/LeonMAG/splash-rush/issues/35) can use the same maneuvers to compare future hulls. The trial currently has one craft profile.
