# Picking up a crate without losing the play

Version 4 put the reward in a corner immediately. Players chasing the ball could miss it. Delaying the reveal gives it presence, but a rider heading for goal may press use before seeing the prize.

## From contact to reveal

1. On contact the simulation chooses the reward, stores eligible items and removes the crate. Twelve colored fragments and a short sound mark the instant.
2. A moving strip above boost displays eligible icons under a fixed cursor. Single-item sports alternate with a question mark. Nine notes spread out as the strip slows. Steering stays live.
3. An early press queues automatic use. Holding the button cannot throw a newly captured ball. Capsizing delays activation until steering returns. A takedown clears both reward and order.
4. After one second of play, a chord and sparkles reveal the item. Unrequested items stay in storage. The effect timer starts on use.

The tuneable list `ROLL_STOPS` synchronizes time, strip position and notes. One second and nine notes are design choices to revisit during playtests.

## Implementation

- Following [MDN’s game loop guide](https://developer.mozilla.org/en-US/docs/Games/Anatomy), the 120 Hz match clock drives the roulette. Pause preserves position and selection. Drawing never rerolls the prize.
- The [Web Audio clock](https://www.w3.org/TR/webaudio-1.0/#dom-baseaudiocontext-currenttime) plays a note when simulation crosses each mark. Future notes stay unscheduled so pause works. Stereo separates local players. Computer riders trigger no player reward sound.
- [Reduced motion](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) preserves text, timing and progress while replacing the strip with a static icon and suppressing fragments and flashes.
- [InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) batches 40 football crates. Rings form another group and four riders reuse fragments. Each half has five lanes and four rows with at least ten meters of separation.

## Checks

Run `node --test tests/roulette.test.js` for selection, timing, takedowns, queued use, magnet behavior and layout. With Chrome and Playwright installed, run `node build.mjs --dev` then `node qa/items-qa.mjs` for two riders, pause, reduced motion, keyboard, simulated gamepads and touch.

During playtests compare a full-speed Premier kickoff with exiting a Circuit bend. Record whether players notice the crate, recognize the item and trigger it when intended.
