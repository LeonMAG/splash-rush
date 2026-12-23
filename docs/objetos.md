# Recoger una caja sin perder la jugada

## El problema

En la versión 4 el premio aparecía en una esquina en cuanto se tocaba la caja. Era fácil perderlo de vista al perseguir un balón. Al añadir una ruleta surge otra dificultad. Quien acelera hacia la portería necesita seguir conduciendo y puede pulsar el botón del objeto antes de ver el resultado.

## De la caja al premio

1. **Contacto.** La simulación decide el resultado, guarda los objetos posibles en ese momento y retira la caja del agua. Doce fragmentos de color y un sonido corto marcan el instante exacto.
2. **Giro.** El piloto sigue conduciendo. El indicador sobre el turbo muestra una cinta de iconos con un cursor fijo. Los iconos pertenecen a los objetos del deporte. Cuando solo existe una opción se alterna con un signo de interrogación. Las nueve notas se espacian a medida que frena la cinta.
3. **Pulsación anticipada.** Si el jugador pulsa durante el giro, el indicador confirma «Uso automático». La orden se consume al terminar el giro. Mantener el botón pulsado no puede lanzar el imán después de atraparlo. Si la moto vuelca, espera a que vuelva a responder. Un derribo descarta tanto la caja como la orden.
4. **Revelación.** Tras un segundo de juego aparece el objeto con un acorde y destellos. Si el jugador no lo ha pedido aún, queda guardado. La duración del poder empieza al activarlo.

Un segundo y nueve notas son decisiones de diseño que conviene volver a medir con personas. Para ajustar el ritmo basta con modificar los tiempos en `ROLL_STOPS`. El reloj del juego, el desplazamiento de la cinta y las notas comparten esa lista.

## Fuentes y decisiones técnicas

- La [guía del bucle de juego de MDN](https://developer.mozilla.org/en-US/docs/Games/Anatomy) explica cómo separar la simulación de frecuencia fija del dibujo. Aquí la ruleta avanza con los pasos de la partida a 120 Hz. Al pausar se conservan el paso y la selección. Actualizar el dibujo nunca vuelve a sortear el premio.
- La [especificación de Web Audio del W3C](https://www.w3.org/TR/webaudio-1.0/#dom-baseaudiocontext-currenttime) distingue el reloj del audio de los demás relojes. Cada paso que cruza una marca dispara una nota breve en el reloj de audio. Así se puede detener el giro sin dejar programadas las notas futuras. Las dos ruletas locales se distinguen en estéreo y los rivales automáticos no disparan el sonido de premio del jugador.
- La [guía del W3C sobre animaciones provocadas por interacción](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) propone permitir que el usuario suprima el movimiento prescindible. Al reducir el movimiento se conservan el texto, el tiempo de espera y el progreso. La cinta cede su lugar a un símbolo fijo y se omiten los fragmentos y el destello final.
- La [documentación de InstancedMesh de Three.js](https://threejs.org/docs/pages/InstancedMesh.html) muestra cómo dibujar repeticiones de una misma malla en conjunto. Las cuarenta cajas del campo de fútbol comparten geometría y material. Los aros forman otro grupo y los fragmentos se reutilizan entre los cuatro pilotos. Las cajas se distribuyen en cinco carriles y cuatro filas por mitad, con separación mínima de diez metros.

## Cómo verificarlo

Desde la raíz del proyecto ejecuta `node --test tests/roulette.test.js`. Las pruebas cubren la selección, los tiempos, los derribos, el uso anticipado, el imán y la distribución de las cajas. Tras preparar Chrome y Playwright, ejecuta `node build.mjs --dev` y `node qa/items-qa.mjs` para comprobar los dos pilotos, la pausa, el modo de movimiento reducido, el teclado, los mandos simulados y las pulsaciones táctiles.

En la próxima sesión con jugadores conviene anotar cuántas veces detectan la caja, identifican el premio y logran usarlo en el momento deseado. Comparar un saque a máxima velocidad en Premier con la salida de una curva de Circuito. Los dos momentos dejan tiempos distintos para mirar el indicador.
