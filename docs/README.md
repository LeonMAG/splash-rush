# Cuaderno de desarrollo de Splash Rush

Este cuaderno vive con el [juego](../README.md). Cada entrada relaciona una decisión con la sensación que buscamos al jugar, las referencias utilizadas, una prueba reproducible y aquello que todavía conviene medir con personas.

## Marea alta · 23 de diciembre de 2026

![El piloto 07 en la presentación de Premier](fotos/salida.jpg)

| Pregunta | Decisión aplicada | Evidencia |
|---|---|---|
| ¿Cómo elige el jugador la altura de un disparo? | [Orientar el impulso según la proa, el ángulo y la ola](golpes.md) | [Medición de impactos y botes](../tests/bow-contact.test.js) |
| ¿Qué se ve al salir del lago y entrar en el temporal? | [Combinar luz ambiental, focos, reflejos y espuma](luz.md) | [Comparación de mapas y porterías](../qa/light-check.mjs) |
| ¿Cómo conservar la atención en la pelota durante una sorpresa? | [Ruleta lateral con sonido y una pulsación anticipada](objetos.md) | [Dos mandos, teclado y gestos táctiles](../qa/items-qa.mjs) |
| ¿Cómo enseñar el piloto sin retrasar la partida? | [Dos planos dentro de la cuenta atrás](presentacion.md) | [Cámara y sincronización](../tests/broadcast.test.js) |
| ¿Qué justifica crear una moto nueva en Blender? | [Comparar la geometría y los materiales a tres distancias](modelos.md) | [Prototipo pendiente](https://github.com/LeonMAG/splash-rush/issues/13) |

## Tres descubrimientos durante las pruebas

1. **Agrandar el campo cambió el primer segundo.** Con el saque de Premier a 52 m del centro, la primera cresta de Cabo Tormenta podía alcanzar al segundo piloto al dar la salida. Ambos equipos tienen ahora 1,15 s para maniobrar. Una prueba verifica que la ola siguiente sí pueda volcar a los dos.
2. **El primer encuadre funcionaba en 16:9 y cortaba la proa en 4:3.** La cámara se separa de la moto en pantallas estrechas. Se comprueba la posición proyectada del casco, la proa y la popa durante el movimiento.
3. **Al duplicar el largo y el ancho se cuadruplicó la superficie.** El balón pasaba a ocupar muy pocos píxeles en vista compartida. La cámara ajusta la distancia al grupo y aparecen cuatro marcas amarillas cuando el balón es pequeño en pantalla. El marcador, los obstáculos y los puntos de recogida usan las nuevas dimensiones.

## Cómo ampliar el cuaderno

Para cada cambio importante, anotar qué hace el jugador, qué se espera que perciba y qué sucedía antes. Registrar la versión del juego, el mapa, las entradas y la medida que permite repetir la comparación. Enlazar la fuente original y explicar qué adaptación es propia. Si queda una pregunta abierta, vincular una tarea con una prueba concreta para resolverla.

Conviene mantener separadas las pruebas de reglas, las pruebas visuales y las sesiones con personas. Las simulaciones detectan bloqueos y resultados imposibles. Para decidir si una ola se lee con tiempo o si una ruleta distrae, necesitamos observar partidas reales.

## Próximos ensayos

- [Equilibrio de objetos](https://github.com/LeonMAG/splash-rush/issues/8). Medir cuántos jugadores identifican el premio a la primera y cuántos optan por anticipar su uso.
- [Rendimiento en Mac y Windows](https://github.com/LeonMAG/splash-rush/issues/11). Medir el tiempo de fotograma en equipos reales en una sesión larga con cuatro motos y temporal.
- [Prototipo en Blender](https://github.com/LeonMAG/splash-rush/issues/13). Repetir la misma secuencia de cámara, giro, salto y vuelco con dos modelos.

Los antecedentes están en [Orígenes](../ORIGEN.md) y [Repositorios estudiados en la segunda versión](../REEL.md).
