# Splash Rush 3 · Bahía Neón

Un arcade 3D de motos de agua para una o dos personas. Extrae el ZIP y abre **Splash-Rush-3.html** con Chrome o Edge de escritorio. Basta con copiar ese archivo para llevar la demo de Mac a PC. No hace falta instalar Node, montar un servidor ni iniciar sesión para jugar.

El estadio se dibuja en tiempo real con [Three.js y WebGL 2](https://threejs.org/docs/pages/WebGLRenderer.html). Si la piscina no se abre, comprueba la aceleración gráfica del navegador.

## Primera partida

La opción inicial es **Premier**. Elige uno o dos jugadores y pulsa **Jugar**. El azul empieza en el lado cercano y ataca la portería coral. En solitario juegas con un compañero automático contra dos rivales. En local, J1 y J2 compiten en equipos opuestos y cada uno tiene un compañero automático. El reloj corre durante dos minutos de juego efectivo. Si hay empate, gana el siguiente gol.

**Para rematar en el aire**, salta una vez, suelta el botón, apunta y vuelve a pulsar salto antes de caer. El impulso extra te permite cambiar de trayectoria, tocar el balón más arriba o bloquear un tiro. La maniobra funciona en Premier, Fútbol y Arrecife. Un toque oblicuo da efecto al balón. Al chocar a la vez se combinan los impulsos de las motos. Si dos golpes frontales se neutralizan, el balón sale hacia arriba.

Bahía Neón tiene un campo de 48 × 76 metros con esquinas curvas, ocho boyas de recarga y dos marcadores. El minimapa indica dónde están los rivales y tu compañero. La repetición de cada gol incluye la velocidad al cruzar la línea. Al activar **Reducir movimiento** se desactivan la repetición, la sacudida de la cámara y el giro visual de la moto. El impulso se conserva.

Elige otros modos en la fila de cinco iconos o con las flechas. En Ajustes puedes cambiar la dificultad, el oleaje, la cámara, el movimiento y el sonido. Premier siempre se juega de noche. En los otros modos puedes alternar entre mediodía y atardecer. Con «Según el modo», el sol se pone en Arrecife y Circuito.

| Acción | Azul · J1 | Coral · J2 | Mando estándar |
|---|---|---|---|
| Conducir | W A S D | Flechas | Stick izquierdo o cruceta |
| Turbo | Mayús izquierda o E | Mayús derecha | Gatillo derecho |
| Salto | Espacio | Intro | Botón inferior |
| Pausa | Esc o P | Esc o P | Menú |

- **Demolición.** Sobrevive a oleadas de 18 segundos al principio y hasta 3,5 segundos al final. Si se agota el tiempo antes de alcanzar la cuota, termina la partida. El reloj se detiene entre oleadas. Pulsa W y Mayús para embestir la primera. La barra inferior derecha indica la cuota de derribos. Cada bloque da 20 puntos y cada bloque con estrella da 75 y recarga el turbo. Encadena impactos en menos de 1,6 s para aumentar el multiplicador hasta ×5. Cada oleada superada recarga parte del turbo y añade puntos. Desde la segunda, el mapa de seguimiento muestra los bloques pendientes y la posición de tu moto.
- **Arrecife.** Variante de fútbol a 3 goles. Aprovecha los cuatro flotadores para realizar tiros de rebote, sáltalos para acortar camino o aterriza sobre ellos para impulsarte. Los pilotos tienen el mismo alcance y la máquina puede calcular desvíos alrededor de las boyas.
- **Vóley.** La sombra se hace pequeña cuando el balón sube y crece al bajar. El círculo amarillo señala dónde caerá el balón y aparece en el último tramo del vuelo salvo en Fácil. El arco exterior se va vaciando y cambia a verde cuando la moto está a distancia de golpeo. Colócate dentro antes del bote. La moto golpea automáticamente al entrar en contacto. Gira a izquierda o derecha al recibir para buscar un hueco. Salta justo antes de recibir y combina el salto con el turbo para hacer un superremate. El primer jugador que consiga 5 puntos gana.
- **Fútbol.** Ataca la portería del otro color. Golpea de frente con el turbo para un tiro tenso, o salta para elevar el balón. Las cuatro boyas con rayo llenan el depósito y dan un impulso extra durante 2,2 segundos. Tardan 7 segundos en recargarse. Gana quien marque 3 goles.
- **Circuito.** Atraviesa los arcos iluminados en orden. Empiezas con 45 segundos y sumas 1 segundo cada cinco aros. La primera vuelta da 2 segundos entre aros para llegar hasta ×5. Cada vuelta estrecha los aros y reduce el margen de combo hasta 0,88 segundos. Sigue la flecha que flota en el agua. La marca personal y los ajustes se guardan en el navegador cuando el almacenamiento local está disponible.

Con oleaje especial, las crestas desplazan la moto y permiten saltar más alto. El turbo se regenera al soltarlo. En solitario también funcionan las flechas. La cámara compartida mantiene los dos extremos a la vista. Se pueden usar dos mandos o un mando y las flechas del teclado. En pantallas táctiles hay controles para una persona.

**C** alterna la cámara en solitario, **F** cambia a pantalla completa, **M** silencia el juego y **R** reinicia la partida. Perder el foco o desconectar un mando pausa el juego. El multijugador es local y comparte una pantalla.

## Desarrollo

El HTML de la raíz es la entrega jugable. El código editable está en esta misma carpeta. Con Node y npm, ejecuta desde aquí las siguientes órdenes. La instalación de dependencias de desarrollo requiere acceso al registro de npm o una caché previa.

```sh
npm ci
npm test
npm run build
```

El resultado aparece en `dist/Splash-Rush.html`. La compilación combina los módulos y añade las imágenes de portada, dos fuentes y los avisos de licencia al HTML. No necesita CDN. Los recursos del estadio y los pilotos se construyen localmente con geometría y materiales de Three.js.

| Módulo en src | Responsabilidad |
|---|---|
| football.js | Colisiones simultáneas, rebotes, acrobacias y estrategia por parejas |
| camera.js | Seguimiento con amortiguación, encuadre y memoria circular para las repeticiones |
| bay.js, baywater.js | Estadio de noche, público, focos, puerto, marcadores, redes y reflejos calculados |
| matchball.js, premier-hud.js | Balón por paneles, indicadores de equipo y minimapa |
| demolition.js | Física de las torres con Jolt, oleadas, bonificaciones y combos |
| navigation.js | Navegación con Recast y rebotes de Arrecife |
| challenges.js | Materiales y modelos de torres, plataformas y flotadores |
| optimizer.js | Geometría compactada del estadio con meshoptimizer |
| fx.js, atardecer.js | Efectos de conducción e impactos, iluminación y reflejos al atardecer |
| sports-art.js | Ilustraciones de los cinco modos clásicos |
| sim.js | Reglas, conducción, IA, colisiones y reloj fijo a 120 Hz |
| main.js, input.js | Menús, HUD, teclado, mandos, control táctil y pausa |
| view.js, arena.js | Cámara, campo, pelota, red, porterías, sombra y estelas |
| power.js, circuit.js | Boyas recargables, efectos del remate y circuito cronometrado |
| water.js | Olas compartidas entre motos y agua, reflejos y cáusticas |
| resort.js, riders.js | Arquitectura, gradas, público, vegetación, motos y pilotos articulados |
| sound.js | Música original «Salitre» y efectos sintetizados con Web Audio |
| shell.html, style.css | Menús en castellano, gráficos de la interfaz y adaptación al tamaño de pantalla |

Las pruebas del navegador son opcionales. Requieren Chrome, Playwright para Node y, para el segundo motor, la instalación de WebKit de Playwright. Los ensayos guardan capturas en `qa`.

```sh
npm install --no-save playwright@1.66.0
npx playwright install webkit
node build.mjs --dev
node qa/probe-camera.mjs
node qa/controls.mjs
node qa/playtest.mjs
node qa/release.mjs
```

La última prueba usa el HTML de distribución. Las de controles y partidas usan `dist/laboratorio.html`, que añade un acceso al estado de simulación para las comprobaciones. Esta variante de desarrollo se genera solo bajo demanda. La entrega jugable no lo incluye.

Para reproducir la toma de demostración en Chrome tras compilar el laboratorio, ejecuta `node qa/director.mjs` y luego `node qa/film3.mjs`. El primer programa selecciona una secuencia de entradas que acaba en gol en una simulación. El segundo reproduce esa secuencia en el juego y exporta fotogramas a 30 por segundo y sonido estéreo PCM de 16 bits a 44,1 kHz. La imagen de la tarjeta de Premier procede de una captura del propio estadio.

El simulador funciona a 120 pasos por segundo. El dibujo sigue la frecuencia de la pantalla y puede reducir su resolución si la máquina tarda en dibujar los fotogramas. Las repeticiones usan una memoria local de 84 muestras de las posiciones de los pilotos y el balón. No se guarda vídeo de las partidas del usuario. La prueba de encuadre mide la posición de las motos y el balón, sin evaluar posibles obstáculos entre ellos y la cámara.

## Procedencia

El código de juego, el escenario, los modelos, la música, el diseño de interfaz y los efectos se crearon para esta demo con asistencia de IA. La ilustración de portada se generó con la herramienta integrada ImageGen de OpenAI y se guarda en `assets/cover.png`. El texto de generación está en `PORTADA.txt`. Los personajes del juego son mallas animadas. Las licencias de Jolt, Recast, meshoptimizer, Three.js, esbuild y las fuentes Kanit y Archivo están en `terceros`.

El documento `REEL.md` identifica los diez repositorios y las integraciones de esta segunda edición. El documento `ORIGEN.md` resume la investigación sobre CREATOR, las decisiones que inspiró y los límites de las pruebas.

## Mandos

Conecta el mando al sistema, abre el juego y pulsa un botón. El icono de mando de la portada muestra el número de dispositivos visibles. En pausa se accede desde Controles → Configurar mandos. El panel permite comprobar las entradas en directo. Para asignar un control, deja el mando en reposo, selecciona una acción con el ratón o el dedo y pulsa el botón o mueve el stick en la dirección correspondiente. Repite con las demás direcciones cuando el orden de los ejes sea diferente. Restablecer recupera el perfil automático. La configuración se guarda en el navegador por modelo y distribución de entradas cuando está disponible el almacenamiento local.

Se admiten los dispositivos que el navegador expone a través de la API Gamepad, con y sin distribución estándar. El nombre del perfil es una estimación a partir del identificador y la disposición de los controles. No identifica necesariamente el protocolo físico. El juego no instala controladores. Si no aparece el dispositivo, comprueba el emparejamiento, vuelve a pulsar un botón con el juego en primer plano o prueba otro modo del mando.

El [manual de GameSir Nova Lite](https://gamesir.com/support/manuals/gamesir-nova-lite) describe B + Home para el modo Bluetooth Wireless Controller y X + Home para el receptor. Las pruebas de esta entrega usan entradas simuladas. El modelo físico no estaba conectado durante la verificación.

Para repetir la prueba del panel tras compilar el laboratorio, ejecuta `node qa/pad-panel.mjs`.
