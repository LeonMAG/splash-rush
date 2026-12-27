# Lifting a ball with the bow

In Football, Premier and Reef, a straight approach favors forward speed. Cutting underneath adds height and spin. A rising wave turns a drive into a lob. Landing above the ball can drive it into the water.

## Reproduce the impact

The [bow contact test](../tests/bow-contact.test.js) starts at midfield with a stationary ball and a rider at x = 0 m, z = 2.3 m moving at 35 m/s. The angle lies between rider velocity and the line joining the centers. Measurements use the vertical and original goal axes immediately after contact. Storm samples use 7.45 and 7.85 seconds on the scene clock. Gravity is tuned to 17.6 m/s².

| Approach | Vertical velocity | Toward goal |
| --- | ---: | ---: |
| Straight, flat | 6.59 m/s | 61.13 m/s |
| 45° cut, flat | 10.84 m/s | 43.65 m/s |
| Straight, climbing a breaker | 21.99 m/s | 51.05 m/s |
| Straight, descending that wave | 0.56 m/s | 61.70 m/s |

## From geometry to impulse

1. [Glenn Fiedler](https://gafferongames.com/post/collision_response_and_coulomb_friction/) describes projection onto a contact normal. [Football](../src/football.js) tilts that normal according to relative height, lateral approach and water. Relative velocity supplies impulse. Tangential motion adds spin. A glancing scrape transfers little energy.
2. [GPU Gems, section 1.2.2](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models) relates height derivatives to surface orientation. We sample the [rendered wave profile](../src/swell.js) 1.05 m ahead and behind and 0.04 s before and after impact. These four samples matter less as the rider leaves the surface.
3. Collect all bows before updating velocity. A rider within 0.62 m of contact who would arrive within 25 ms can join. Opposing horizontal impulses convert partly into lift. We cap vertical speed at 23 m/s to keep play visible.
4. [Jolt](https://github.com/jrouwe/JoltPhysics/blob/master/Docs/Architecture.md) supports continuous collision detection and material restitution. The [sphere](../src/ball-physics.js) uses continuous detection for fast shots. Water returns about 58% of vertical speed on soft bounces and 44% on hard falls. Posts and buoys keep distinct materials. Local water level and wave impulses approximate the surface.

## Scale and pacing

[Shared dimensions](../src/pitch.js) drive rendering, navigation and collisions on the 128 × 208 m field with 26 × 10 m goals. Resizing affected kickoffs, shot range, sideline jets and teammate coverage. Reef routes around eight floats. A [fixed step](https://gafferongames.com/post/fix_your_timestep/) at 120 Hz makes inputs comparable across display rates.

```sh
node --test tests/bow-contact.test.js tests/open-football.test.js
node qa/open-probe.mjs
```

The probe tries three automated behaviors with a 180-second limit to spot stalls and invalid positions. For a human playtest, ask players to repeat a low shot, lob and downward strike from the same position.
