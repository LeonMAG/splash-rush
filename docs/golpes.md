# Cómo levantar el balón con la proa

## La decisión que debe sentir el jugador

En Fútbol, Premier y Arrecife, atacar de frente conserva más velocidad hacia la portería. Entrar de lado y por debajo del balón lo levanta y añade efecto. Si la proa sube por la cara de una ola, la misma entrada se convierte en un globo. Una moto que cae por encima de la pelota puede picarla hacia el agua.

Estos son cuatro impactos reproducibles, con la moto a 35 m/s y el balón en reposo a 2,3 m del piloto. Las velocidades se miden justo después del contacto en el eje vertical y en el eje de avance original hacia la portería. El ángulo es el que forman la velocidad de la moto y la línea entre ambos centros.

| Entrada | Velocidad vertical | Velocidad hacia la portería |
|---|---:|---:|
| Recta, sin oleaje | 6,59 m/s | 61,13 m/s |
| Corte de 45°, sin oleaje | 10,84 m/s | 43,65 m/s |
| Recta, subiendo la ola de Cabo Tormenta | 21,99 m/s | 51,05 m/s |
| Recta, bajando la misma ola | 0,56 m/s | 61,70 m/s |

Para repetirlo, la prueba de [contacto con la proa](../tests/bow-contact.test.js) emplea el centro del campo, la posición del piloto en x = 0 m y z = 2,3 m y los instantes 7,45 y 7,85 s del reloj de la escena. El campo se mide en metros. Las velocidades, la gravedad de 17,6 m/s² y la respuesta a cada contacto son parámetros de este juego de acción.

## De la geometría al golpe

1. **Calcular qué parte del movimiento se acerca al balón.** La [explicación de Glenn Fiedler sobre impulsos de colisión](https://gafferongames.com/post/collision_response_and_coulomb_friction/) desarrolla la proyección sobre la normal de contacto. En [el código del partido](../src/football.js), la inclinación de esa normal depende de la altura de la pelota respecto a la proa, de la entrada lateral y del agua. El impulso usa la velocidad relativa de ambos cuerpos. La velocidad tangencial contribuye al efecto. Un roce casi paralelo transfiere poca energía.
2. **Leer la pendiente que está viendo el piloto.** [Mark Finch, en GPU Gems, sección 1.2.2](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models), relaciona las derivadas del campo de alturas con la orientación de la superficie. Aquí se estima la pendiente muestreando a 1,05 m por delante y por detrás del piloto. Otras dos muestras, a 0,04 s antes y después, indican si la superficie está subiendo. Se usa el [mismo perfil de ola](../src/swell.js) que guía el dibujo. Las cuatro muestras se calculan al golpear y su influencia disminuye cuando la moto se despega del agua.
3. **Resolver los choques a la vez.** Se reúnen todas las proas de un contacto antes de cambiar la velocidad del balón. Un segundo piloto puede incorporarse si está a menos de 0,62 m de alcanzar el balón y lo haría en 25 ms. Al anularse dos impulsos horizontales, parte de ese choque eleva la pelota. El límite vertical de 23 m/s mantiene la jugada a la vista. Las ventanas y el límite son decisiones de diseño.
4. **Distinguir el agua de los obstáculos.** [Jolt documenta la detección continua y la restitución por material](https://github.com/jrouwe/JoltPhysics/blob/master/Docs/Architecture.md). La [esfera de Jolt](../src/ball-physics.js) usa detección continua para los disparos rápidos. El agua devuelve aproximadamente el 58 % de la velocidad vertical en un bote suave y el 44 % en una caída fuerte. Postes y boyas conservan su propio material. La superficie física de contacto usa el nivel local del agua y el oleaje añade impulsos. Es una aproximación diseñada para permitir que el jugador anticipe el bote.

## El campo y el ritmo

El terreno abierto mide 128 × 208 m. Las porterías tienen 26 m de ancho y 10 m de alto. [Las dimensiones de referencia](../src/pitch.js) se comparten entre el dibujo, las colisiones y la navegación. Tras ampliar el campo se reajustaron los saques, la distancia recorrida por un disparo, los chorros de las bandas y la cobertura del segundo piloto. En Arrecife se recalcula la ruta alrededor de ocho flotadores.

El [paso fijo](https://gafferongames.com/post/fix_your_timestep/) de 120 Hz permite comparar la misma entrada sin depender de la frecuencia de dibujo. Estas pruebas cubren ángulos, choques en orden inverso, velocidad máxima, oleaje, botes, marcos, boyas, saques y llegada de la CPU a las nuevas bandas.

```sh
node --test tests/bow-contact.test.js tests/open-football.test.js
node qa/open-probe.mjs
```

El segundo ensayo usa tres comportamientos automáticos del jugador para encontrar bloqueos o posiciones inválidas. Su límite de 180 segundos permite detectar jugadas largas. Para evaluar la diversión y la dificultad conviene probar con personas si pueden repetir voluntariamente un tiro raso, un globo y un remate picado desde la misma posición.
