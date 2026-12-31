# Keeping a pass in sight

This exercise uses the [Classic controller layout](how-to-play.md#main-game-controls). The linked builds preserve its original inputs.

[Ball cam](https://splashrush.vercel.app/sr18-v10/?ride=manual&camera=ball) · [Chase cam](https://splashrush.vercel.app/sr18-v10/?ride=manual&camera=chase) · [First ball cam](https://splashrush.vercel.app/sr18-v6/) · [First reverse trial](https://splashrush.vercel.app/sr18-v7/) · [Controls](how-to-play.md#sr-18-trial-controls)

A pass can go over your shoulder before you have time to turn. In ball cam you can see it heading for your goal and decide when to brake, jump or start the turn. The handlebars keep the same reference throughout. If you see the rider coming toward you, the rider's left is screen right.

![The ball moving toward the blue goal behind a rider still facing upfield](images/ball-camera.jpg)

## Compare the two views

Use solo Football on Coral Coast. Start with **Handlebars** and let a pass go by on one side. Hold a steady line for a moment, then turn to intercept. Press **Y** on a standard controller or **C** on a keyboard and try the same move again. The camera button works on touchscreens. Its highlighted ball means tracking is on.

- Watch the first moment you recognize the threat to your goal.
- Count wrong-way turns as well as successful interceptions. Seeing the ball earlier only helps if you can still steer.
- Repeat in Volley with a high serve. Check whether you can judge where to land while the ball crosses the net.

Ball cam starts on for new players using Handlebars or Auto lean in solo Football, Premier, Reef and Volley. The game remembers an explicit switch between the two views. The links above choose the starting view for that page load. **Settings → Solo camera** also offers **Wide**. Circuit, Demolition, map steering and shared play keep their existing cameras.

## Switching views and backing up

Try a pass that goes just beyond your stern. Switch from chase cam to ball cam, let go of the throttle and hold the brake. When the yellow **R** appears, back up a few meters with the ball in sight. Release the brake and switch back to chase cam. Try a second press halfway through a turn.

The [reference demonstration](https://www.youtube.com/watch?v=teBOBumcn5A&t=64s) shows a vehicle staying in view while the camera turns. For the SR-18, the [rig](../src/camera.js) records the current lens, height and horizontal offsets relative to the rider. It rotates those offsets with the viewing direction so the camera stays outside the hull during a half turn. The destination keeps following the moving ball or bow. Tracking changes in heading across the ±180° seam prevents a sudden reversal. Another press starts from the frame already on screen.

A cubic ease takes 160 ms with the views aligned, 235 ms for a quarter turn and 310 ms for a half turn. These are tuning choices for the SR-18. Reduced motion skips the swing. A respawn or replay discards unfinished movement.

The [drive model](../src/drive.js) brakes before engaging reverse. The [SR-18 settings](../src/craft-stats.js) allow engagement after 0.16 s of continuous braking near rest, or 20 simulation steps from a standstill. A lateral slide also counts as motion. Jumping, boosting and pressing the throttle cancel the request. Reverse thrust scales with brake pressure. [The faster reverse in #45](https://github.com/LeonMAG/splash-rush/issues/45) targets half the unboosted forward speed at full brake, about 58 km/h in open Football. Half pressure gives roughly the 29 km/h maximum from the previous trial. A wave or a collision may still move the craft faster.

## What moves

The [camera rig](../src/camera.js) selects a view after each physics update. The [ball camera](../src/ball-camera.js) turns around the rider toward the horizontal bearing of the ball. A small circle around the rider holds the last heading during an overhead crossing. A turn close to 180° keeps its chosen side through small changes of sign. The orbit has a speed limit in radians per second. Reduced motion lowers the limit and removes shake and speed-dependent lens changes.

The camera shares horizontal space between both subjects during a turn. In steady play, both settle on the horizontal centerline. The boom rises as the ball approaches. The lens fits the visible ball, bow, stern and helmet between the top and bottom margins. An overhead lob can temporarily extend the boom. Shortening it again takes longer to avoid a sudden push toward the water.

The nearest section of a [net or post](../src/net-visibility.js) fades where it crosses the sightline to either subject. Depth keeps the net visible behind the ball. During a fall the camera follows the rider. The goal replay, kickoff and respawn reset the tracking reference. Only the view and directional sound use the camera heading. Steering, lean, throws and the minimap still use the bow. For a [second jump](air-control.md), right on the stick still means the rider’s right, even when the camera faces the rider.

## Reproduce the checks

After the [development setup](development.md), run these commands from the repository root.

```sh
npm test
node build.mjs --dev --sr18 --wake --balance
node build.mjs --sr18 --wake --balance
node qa/ball-camera.mjs
node qa/orbit-reverse.mjs
node qa/reverse-touch.mjs
node qa/helm-view.mjs
node qa/helm-modes.mjs
node qa/release.mjs dist/Splash-Rush-SR18-Wake-Balance.html
```

[Switch tests](../tests/camera-switch.test.js) check the path of the camera and its optical axis. [Reverse tests](../tests/reverse.test.js) cover braking from speed, steering, throttle recovery, waves and impacts. [The browser maneuver test](../qa/orbit-reverse.mjs) samples the camera actually sent to WebGL and the reverse indicator. For a sustained run with repeated switches and braking, use the following command.

```sh
MODE=football MAP=coast SECONDS=30 OUT=qa/maneuvers.json node qa/performance.mjs --sr18 --wake --balance --maneuvers
```

[Projection tests](../tests/ball-camera.test.js) check the visible area in landscape and portrait, including a direct overhead pass at 30, 60 and 120 Hz. [Material tests](../tests/net-visibility.test.js) check water height, both goals and leaving ball cam. The [browser checks](../qa/ball-camera.mjs) stage repeatable views and then run a live crossing and a goal through the game loop. [Controller checks](../qa/helm-modes.mjs) exercise the standard browser mapping with a simulated pad. A physical pad and a human rider are still needed to judge comfort.
