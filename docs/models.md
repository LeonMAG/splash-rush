# Rider detail at different distances

![A rider under storm floodlights in the Spanish build](images/storm.jpg)

A low camera reveals the visor, vents, race number and lights. Across the field we need team color and heading. Compare the same craft in close-up, chase and shared views.

## Version 5

The [rider and craft](../src/riders.js) use original parametric meshes. Reflective paint, a horizon-reflecting visor and rough neoprene respond differently to light. Hardware, vents, numbers and the nozzle define the silhouette. Hands stay on the grips during leans and the helmet turns slightly at idle.

- [MeshPhysicalMaterial](https://threejs.org/docs/pages/MeshPhysicalMaterial.html) adds clearcoat to paint and visor. Fabric and hardware use [MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html).
- [Three.js color management](https://threejs.org/manual/pages/color-management.html) separates linear light from display colors. Environment intensity can exceed display white. [PMREM](https://threejs.org/docs/pages/PMREMGenerator.html) filters polished and rough reflections differently.
- [Level of detail](https://threejs.org/docs/pages/LOD.html) hides fine pieces beyond roughly 44 m while keeping the vest number, helmet and chassis. Vents and bolts share a hardware mesh to [batch draw calls](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#batch_draw_calls_together).

## Proposed Blender comparison

[Issue #13](https://github.com/LeonMAG/splash-rush/issues/13) asks whether sculpted surfaces, fitted clothing and a fall animation justify a new model. Export GLB and use [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html) with glTF clearcoat.

1. Use meters, Y up and −Z forward in the game. Retain steering, hand, pelvis and helmet pivots. Check waterline before materials.
2. Export close and lightweight variants. Compare number readability, silhouette, grip gaps, knee deformation and foot support in turns and jumps.
3. Repeat in coastal sun and storm floodlights with one and four riders. Record transfer size, first frame time, memory and median and 95th percentile frame times on the same hardware.
4. Adopt a model if it improves typical driving and introduction views within the [performance budget](https://github.com/LeonMAG/splash-rush/issues/11). Save paired images and measurements with the decision.
