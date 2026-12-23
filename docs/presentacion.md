# Del primer plano al saque

La cuenta atrás ya duraba 2,85 segundos. Usamos ese tiempo para presentar al piloto y el escenario sin demorar la salida ni tocar el cronómetro del partido.

| Tiempo desde el inicio | Imagen y sonido |
|---|---|
| 0 a 1,28 s | Cámara baja en tres cuartos. La luz recorre la visera y el carenado. Aparecen el deporte y el mapa junto a la primera frase musical. |
| 1,28 s | Una cortinilla diagonal acompaña el cambio de plano. El sonido de barrido se dispara una sola vez. |
| 1,28 a 2,23 s | La cámara parte de la popa y se incorpora suavemente a la posición normal de seguimiento. En panorámica o en una partida compartida pasa a la vista conjunta. |
| 2,23 a 2,85 s | El encuadre de conducción ya está estabilizado. Quedan 0,62 s para leer la posición de salida antes de arrancar. |

![Primera recogida de objeto en el campo grande](fotos/ruleta.jpg)

## Qué aprendimos

El [ejemplo de transición entre una escena y el control del personaje de Epic](https://dev.epicgames.com/documentation/unreal-engine/blend-gameplay-animation-to-cinematic-animation-in-unreal-engine) explica la importancia de coordinar el movimiento del personaje y la cámara. En esta versión la moto se anima en la misma escena durante todo el arranque. La [cámara normal](../src/camera.js) se sigue actualizando debajo de la presentación. El [plano de salida](../src/broadcast.js) mezcla la posición y la orientación con el encuadre normal hasta coincidir con él.

La [descripción de un bucle de juego en navegador de MDN](https://developer.mozilla.org/en-US/docs/Games/Anatomy) y el artículo de [Glenn Fiedler sobre el paso de simulación](https://gafferongames.com/post/fix_your_timestep/) sirven para distinguir tiempo de simulación y frecuencia de dibujo. En Splash Rush la presentación, la ruleta y los cortes siguen el reloj de la partida. Se puede pausar justo antes de la revelación y continuar desde la misma posición. Cada barrido tiene un identificador de ronda que evita repetir el sonido al dibujar dos veces el mismo instante.

Siguiendo el [criterio de reducción de movimiento del W3C](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html), la opción del juego elimina los movimientos decorativos. La preferencia del sistema inicializa el ajuste. Si el usuario lo cambia, prevalece la elección guardada del juego.

## Comprobar la secuencia

- Ejecutar `node --test tests/broadcast.test.js tests/open-camera.test.js`. Las pruebas cubren la cuenta atrás, los avisos, las porterías, los saltos y las crestas en distintos formatos de pantalla.
- Tras generar el laboratorio, ejecutar `node qa/opening.mjs` para examinar los planos de los seis deportes y la salida con movimiento reducido.
- Para reproducir las jugadas del vídeo a 30 imágenes por segundo, ejecutar `node qa/film5.mjs` con Chrome, Playwright, FFmpeg y una carpeta de salida `../outputs`.

Queda por medir si los jugadores habituales prefieren la presentación al comienzo de cada partida o solo al cambiar de destino. Cuando se marca un gol, el siguiente saque usa la cuenta atrás corta sin volver a presentar al piloto.
