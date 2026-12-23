# Qué se aplicó del reel a Splash Rush 2

En el [reel de fablesam.ai](https://www.instagram.com/reel/DhGPWtUp4rS/) la lista completa aparece alrededor del segundo 5. El vídeo muestra una torre que se desmorona al recibir un impacto y una multitud que se abre para atravesar una plaza. Son los dos ejemplos con una aplicación más directa a esta piscina. El juego incluye tres bibliotecas de esa lista, en sus versiones para navegador.

## Integraciones comprobables

| Proyecto | Aportación | Dónde comprobarla |
|---|---|---|
| [Jolt Physics](https://github.com/jrouwe/JoltPhysics) y [su versión web](https://github.com/jrouwe/JoltPhysics.js) | En Demolición cada bloque tiene su propio cuerpo rígido. La moto empuja los bloques, la presión del turbo desplaza los más próximos y Jolt calcula las colisiones y el derrumbe. | src/demolition.js y tests/demolition.test.js |
| [Recast Navigation](https://github.com/recastnavigation/recastnavigation) y [su versión web](https://github.com/isaac-mason/recast-navigation-js) | Una malla deja huecos en las zonas que ocupan los flotadores. Si la CPU no tiene paso libre hacia su objetivo, calcula una ruta y anticipa el siguiente giro. | src/navigation.js y tests/navigation.test.js |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | Los vértices repetidos del estadio se comparten si coinciden su color y su movimiento. Se conserva el número de triángulos. | src/optimizer.js y tests/optimizer.test.js |

El estadio sigue teniendo 119.728 triángulos. El conjunto de datos de geometría medido bajó de 14.067.024 a 3.325.940 bytes, un 76,4 %. La cifra corresponde a la geometría del estadio. No mide la memoria total, el tamaño del juego ni los fotogramas por segundo.

## Otros siete proyectos que aparecen en la lista

| Proyecto | Decisión para esta versión |
|---|---|
| [Effekseer](https://github.com/effekseer/Effekseer) | El ejemplo sugirió superponer arcos de impacto, destellos, anillos y estelas. Se implementaron expresamente con Three.js y se agrupan en un solo dibujo. |
| [Material Maker](https://github.com/RodZill4/material-maker) | El enfoque de texturas generadas por procedimientos se aplicó al vinilo de los bloques, las estrellas y los flotadores con código propio. |
| [Terrain3D](https://github.com/TokisanGames/Terrain3D) | Edición de grandes paisajes en Godot. La competición se concentra en una piscina de 28 por 44 metros. |
| [Voxel Tools](https://github.com/Zylann/godot_voxel) | Excavar volúmenes de terreno en Godot tiene poca utilidad aquí. El castillo se destruye con piezas independientes y Jolt. |
| [ozz-animation](https://github.com/guillaumeblanc/ozz-animation) | Los pilotos actuales responden al giro y al salto mediante articulaciones programadas. No se añadió un reproductor de animación esquelética. |
| [FastNoise2](https://github.com/Auburn/FastNoise2) | La superficie se calcula con las mismas ondas en la vista y en las motos. Se mantuvo la función de oleaje existente para sincronizarlas. |
| [The Forge](https://github.com/ConfettiFX/The-Forge) | Se mantuvo el renderizado web para conservar el mismo HTML en Mac y PC, sin instalar un motor nativo. |

No se distribuyen vídeos, ilustraciones ni otros recursos del reel dentro del juego.

## Verificación

Las 30 pruebas automáticas incluyen derribos, seis oleadas consecutivas, reinicios, navegación, rebotes, controles, puntuación y compactación del escenario. Se abrió el archivo final con la red desactivada en Chrome y WebKit en macOS. También se ensayaron dos jugadores, reconexión de mandos simulados, controles multitáctiles y cambio de orientación. No se hizo una prueba física en Windows.
