# Del piloto de CREATOR a Splash Rush

Revisión del 16 de diciembre de 2026. Horas de Madrid. Los enlaces al repositorio de origen requieren permiso de lectura.

## Qué cambió en cada iteración

1. **Cota Cero.** El [documento original del piloto](https://github.com/tweakeo/creator-god-simulator/blob/7a424b8e7fb285888948c68225e199337219f00e/PROYECTO.md) fecha su entrega local el 15 de diciembre. El primer proyecto 3D se importó a Git el día 16 a las 00:16. El piloto usaba decisiones simultáneas, un mismo mapa al repetir y una cámara que unía o separaba las vistas de los personajes. El paquete ya era un HTML autónomo.
2. **La segunda campana.** La [integración del PR 56](https://github.com/tweakeo/creator-god-simulator/pull/56) quedó registrada el día 16 a la 01:36 en el commit fa07772. El historial reparte el trabajo de campaña, cámara de rescate, entrada de dos mandos, pruebas de recarga y distribución entre ramas especializadas.
3. **El primer jardín.** El commit local 30c2f57, de las 02:51, replanteó la experiencia como plataformas y puzles en pantalla dividida. Brasa y Bruma crean caminos en el lado de la otra persona. El historial de coordinación permite verificar siete chats de trabajo con GPT‑6.3 Astra para este reinicio. No permite atribuir con certeza el primer piloto al mismo modelo.
4. **Dirección artística y voz.** El commit local 6f80daa, de las 03:18, preparó una prueba de imagen y locución. La [fase 80](https://github.com/tweakeo/creator-god-simulator/issues/80) organiza trabajos específicos de guion, voz, siluetas, iluminación y prueba conjunta. La propuesta incluye una referencia visual y un texto de prueba. En ese commit todavía no se incorporaba una voz a la partida.

## Qué se aplicó en esta demo

Para conservar la facilidad de prueba, el juego completo se abre desde un solo HTML. La simulación se ejecuta en pasos fijos independientes del dibujo. El estadio, el agua, los pilotos, el sonido y el contrarreloj se trabajaron en paralelo. Las interacciones que definen el partido se comprobaron de nuevo después de integrar cada pieza.

Las dos motos comparten un campo y un balón, por lo que la cámara local enseña los dos extremos de la piscina. En solitario se puede seguir al piloto o ver el campo entero. Los ensayos iniciales revelaron que la CPU devolvía prácticamente todos los remates y que la salida de fútbol se repetía. Se ajustaron los tiempos de reacción, la precisión y la posición inicial. Se corrigieron también la visibilidad del balón en el saque y la pausa al reconectar un mando con un botón pulsado.

## Alcance de las pruebas

- 18 pruebas de Node para acciones simultáneas, turbo, salto, oleaje, puntuación, red, porterías, comportamiento del rival, recarga de las boyas y pasos por el circuito.
- Ensayos locales sin conexión en macOS con Chrome y WebKit. Se abrieron los tres modos desde el HTML, se controló la moto y se probaron el turbo, los puntos del circuito, la pausa y el reinicio. No se detectaron peticiones web durante estos recorridos.
- En Chrome se comprobaron con entradas simuladas dos mandos, un mando con teclado, desconexión, reconexión y control multitáctil. Se revisó la composición de pantalla en horizontal y vertical.
- No se ejecutó el juego en un PC Windows, en un móvil físico ni con mandos físicos. El HTML requiere un navegador con WebGL 2. La velocidad de renderizado depende del equipo.
- El repositorio de CREATOR se consultó en modo de lectura. Splash Rush se entrega aparte, sin publicar una nueva versión en GitHub.
