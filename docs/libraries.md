# Ten libraries reviewed for Splash Rush 2

The [fablesam.ai reel](https://www.instagram.com/reel/DhGPWtUp4rS/) lists ten projects around five seconds in. A collapsing tower and a crowd parting in a square suggested ways to handle breakable structures and navigation. The game ships three of the libraries. It includes no footage or artwork from the reel.

## Integrated libraries

| Project | Application | Check |
| --- | --- | --- |
| [Jolt Physics](https://github.com/jrouwe/JoltPhysics) and [web port](https://github.com/jrouwe/JoltPhysics.js) | Each tower block has a rigid body. Riders and boost pressure move blocks and Jolt resolves collapse. | [Demolition tests](../tests/demolition.test.js) |
| [Recast Navigation](https://github.com/recastnavigation/recastnavigation) and [web port](https://github.com/isaac-mason/recast-navigation-js) | A navigation mesh excludes floats. Blocked computer riders plan a route and anticipate turns. | [Navigation tests](../tests/navigation.test.js) |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | Stadium vertices share storage when color and motion match. | [Optimizer tests](../tests/optimizer.test.js) |

Stadium geometry retained 119,728 triangles while shrinking from 14,067,024 to 3,325,940 bytes, a 76.4% reduction. This measurement excludes other memory, package size and frame rate.

## Other projects considered

- [Effekseer](https://github.com/effekseer/Effekseer) inspired layered flashes, rings, impact arcs and trails. Three.js draws our effects in one batch.
- [Material Maker](https://github.com/RodZill4/material-maker) suggested procedural textures for vinyl blocks, stars and floats. We generated them in code.
- [Terrain3D](https://github.com/TokisanGames/Terrain3D) edits expansive Godot landscapes. The original pool measured 28 × 44 m.
- [Voxel Tools](https://github.com/Zylann/godot_voxel) enables excavation in Godot. Our castle uses separate rigid pieces.
- [ozz-animation](https://github.com/guillaumeblanc/ozz-animation) supports skeletal animation. Programmed joints handled steering and jumping.
- [FastNoise2](https://github.com/Auburn/FastNoise2) was unnecessary because riders and the water already shared a wave function.
- [The Forge](https://github.com/ConfettiFX/The-Forge) targets native rendering. A browser renderer kept the same HTML portable between Mac and PC.

## Verification at the time

Thirty checks covered collapse, six consecutive waves, restarts, navigation, rebounds, controls, scoring and geometry compaction. Chrome and WebKit opened the offline build on macOS. Tests included local multiplayer, simulated controller reconnects, multitouch and orientation changes. Physical Windows testing remained open.
