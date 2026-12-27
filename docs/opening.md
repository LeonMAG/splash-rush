# From close-up to kickoff

The countdown already lasted 2.85 seconds. The introduction fits inside it without changing the match clock.

| Elapsed | Camera and sound |
| --- | --- |
| 0–1.28 s | A low three-quarter view catches light on the visor and fairing. Sport and venue appear with the first musical phrase. |
| 1.28 s | A diagonal wipe covers the cut. The sweep plays once. |
| 1.28–2.23 s | The camera moves from the stern into chase view or the wider overhead or shared frame. |
| 2.23–2.85 s | The final frame holds for 0.62 seconds so players can read the start. |

![A first pickup on the large field in the Spanish build](images/roulette.jpg)

## Camera continuity

[Epic’s transition example](https://dev.epicgames.com/documentation/unreal-engine/blend-gameplay-animation-to-cinematic-animation-in-unreal-engine) emphasizes coordinating camera and character movement. The rider remains animated in the same scene throughout. The [gameplay camera](../src/camera.js) keeps updating underneath the [opening shot](../src/broadcast.js), which blends position and orientation until they match.

[MDN](https://developer.mozilla.org/en-US/docs/Games/Anatomy) and [Glenn Fiedler](https://gafferongames.com/post/fix_your_timestep/) describe separating simulation and rendering. Introductions, roulette and cuts use match time. Pause immediately before the reveal and resume in place. A round identifier prevents duplicate sweep sounds on repeated frames.

Following [W3C motion guidance](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html), reduced motion skips decorative moves. The system preference initializes this setting. A saved player choice takes precedence.

## Reproduce the sequence

- Run `node --test tests/broadcast.test.js tests/open-camera.test.js` for countdowns, cues, goals, jumps and waves at different aspect ratios.
- Build the development lab and run `node qa/opening.mjs` for all six sports and reduced motion.
- Use `node qa/film5.mjs` with Chrome, Playwright, FFmpeg and an existing `../outputs` directory to reproduce the 30 fps clips.

After a goal, a shorter countdown skips the introduction. Ask returning players whether they prefer the full opening every match or only when changing venues.
