# Splash Rush 5 · Marea alta

[Jugar en el navegador](https://splashrush.vercel.app/) · [Tareas y próximos prototipos](https://github.com/LeonMAG/splash-rush/issues)

Seis deportes sobre motos de agua, para una o dos personas en la misma pantalla. Elige deporte, escenario y número de jugadores. La primera partida propone **Premier en Costa Coral**, con una presentación del piloto que da paso a la cámara de seguimiento antes del saque. Para jugar sin conexión, abre el archivo **Splash-Rush-5.html** de la entrega en Chrome o Edge de escritorio. Los gráficos necesitan WebGL 2 y aceleración gráfica. El archivo funciona por sí solo e incluye música, imágenes, geometrías, fuentes y física.

[Cuaderno de desarrollo](docs/README.md) · [Trayectorias y mediciones](docs/golpes.md) · [Iluminación del agua](docs/luz.md) · [Ruleta y sonido](docs/objetos.md)

![Salida de Premier en Costa Coral](docs/fotos/salida.jpg)

## Elige el agua

| Escenario | Cómo afecta al juego |
|---|---|
| Lago Esmeralda | El agua se mueve poco. Es el lugar más fácil para practicar el imán y ensayar trayectorias. |
| Costa Coral | Las crestas desvían los balones bajos. Salta al pasar la cresta para ganar impulso y hasta 25 de turbo. |
| Cabo Tormenta | Una rompiente puede volcar la moto durante 1,12 s. Sáltala, atraviésala de frente con turbo o usa protección. |
| Estadios clásicos | Conserva los recintos y reglas anteriores, incluida la Bahía Neón de Premier. |

Los tres escenarios abiertos admiten los seis deportes. Premier, Fútbol y Arrecife comparten un campo de **128 × 208 m** con porterías de **26 × 10 m**. Circuito y Demolición mantienen los 64 × 104 m. Vóley conserva 32 × 48 m para poder alcanzar un remate antes del bote. En los partidos las turbinas laterales frenan y devuelven los tiros que se abren. La ola que se ve en pantalla y la que detecta el piloto siguen la misma trayectoria. Se puede desactivar el oleaje especial en Ajustes.

En los partidos de fútbol, **golpea de frente en agua tranquila** para tirar bajo. Entra en diagonal para ganar altura y efecto. Si subes por la cara de una ola justo al tocar el balón, la proa lo levanta. Al alcanzarlo desde arriba mientras desciendes, puedes picarlo contra el agua. La primera rompiente respeta los primeros 1,15 segundos de cada saque. En las jugadas largas, cuatro marcas amarillas te ayudan a localizar un balón lejano.

## Cómo se juega

- **Premier** enfrenta a dos parejas durante dos minutos de juego efectivo. Si hay empate, gana el siguiente gol. En local, J1 y J2 juegan en equipos opuestos, cada uno con un compañero automático. El azul empieza cerca de la cámara y ataca la portería coral.
- **Fútbol** es un uno contra uno al primero que marque tres goles. Apunta al costado del balón para darle efecto. Si dos impactos de frente se compensan, el balón sale hacia arriba.
- **Arrecife** añade ocho flotadores al campo de fútbol. Puedes buscar un rebote, saltar por encima de un obstáculo o usarlo para impulsarte.
- **Vóley** se juega a cinco puntos. La sombra crece al bajar el balón. El círculo que señala la recepción tiene en cuenta las turbinas y aparece al final del vuelo, salvo en Fácil. Colócate debajo y dirige la devolución. Salta con turbo para rematar.
- **Circuito** tiene un trazado distinto de 15 aros en cada escenario abierto. Empiezas con 45 segundos y cada quinto aro añade uno. Un aro vale 100 puntos y cruzar el diamante central añade 50 antes del multiplicador. El margen para encadenar aciertos empieza en 2,5 s y disminuye con cada vuelta. Los aros también se estrechan.
- **Demolición** exige derribar de tres a cinco fortalezas por oleada. Empiezas con 22 segundos y dos cargas de un máximo de tres. Coge una batería verde para ganar hasta dos cargas y llenar el turbo. Acércate con velocidad y golpea de frente con turbo. Una embestida válida gasta una carga y quita una capa de blindaje, o dos si golpeas en el aire. Después del rebote vuelve a tomar distancia. Las oleadas tienen cada vez más blindaje y menos tiempo, hasta un mínimo de 8,5 segundos.

En **Demolición**, cada impacto suma 100 puntos si la fortaleza aguanta o 300 si cae. El golpe aéreo añade 100. Encadena impactos en menos de 4,5 segundos para multiplicar esos puntos hasta ×5. Completar la oleada suma otros 500 puntos más 100 por número de oleada y 100 por cada carga conservada. Los fragmentos que vuelan después del impacto no suman puntos adicionales.

En **Circuito y Demolición**, elige **Duelo por turnos** para comparar dos partidas en el mismo escenario con idénticas condiciones iniciales. J2 ve la puntuación que debe superar. Se puede compartir un mando o usar el segundo mando en el turno de J2. Reiniciar devuelve el duelo al turno de J1. Cada escenario abierto guarda sus récords por separado en el navegador.

## Controles

| Acción | Azul · J1 | Coral · J2 | Mando estándar |
|---|---|---|---|
| Conducir | W A S D | Flechas | Stick izquierdo o cruceta |
| Turbo | Mayús izquierda o E | Mayús derecha | Gatillo derecho |
| Salto y voltereta | Espacio | Intro | Botón inferior |
| Usar objeto o lanzar | Q | Punto | LB |
| Pausa | Esc o P | Esc o P | Menú |

Suelta salto, apunta y vuelve a pulsarlo en el aire para dar una voltereta. El turbo se regenera al soltarlo. En solitario también funcionan las flechas y los controles táctiles. En el menú cambia de deporte con izquierda y derecha, de jugadores con arriba y abajo y de mapa con Q y E. Pulsar sobre la foto abre todos los destinos.

**C** alterna entre seguimiento y panorámica individual. La selección se guarda. En fútbol con dos jugadores la cámara compartida se acerca cuando se reúne el grupo y se aleja cuando se dispersa. **F** cambia a pantalla completa, **M** silencia y **R** reinicia la partida. Perder el foco o desconectar un mando pausa el juego. La opción Reducir movimiento conserva el impulso de la voltereta y omite su giro visual, la presentación, las cortinillas, las repeticiones y las sacudidas. La ruleta se sustituye por un icono fijo con una barra de progreso.

## Objetos y derribos

Al recoger una caja comienza una ruleta de un segundo. Si pulsas el botón del objeto durante el giro, se activará en cuanto se revele el premio. Si esperas, podrás guardarlo para más adelante. Conservas uno hasta activarlo, perder la moto o terminar el punto. Las cajas reaparecen en distintos lugares. Cada deporte reparte únicamente objetos que tienen efecto en esa partida.

| Objeto | Uso |
|---|---|
| Superturbo | Llena el depósito y permite acelerar sin gasto durante 4,5 s. |
| Escudo | Protege de las rompientes hasta 7 s y absorbe un derribo. |
| Titán | Aumenta tamaño y alcance durante 6 s. Protege de las olas y de los derribos normales. |
| Ariete | Permite derribar a menor velocidad durante 6 s y vence a Titán. |
| Pulso | Amplía el radio de golpeo durante 5 s. |
| Imán | Actívalo antes de tocar el balón. Apunta con la dirección y vuelve a pulsar para lanzar. Hay hasta 6 s para usarlo y un máximo de 2,4 s de retención. |

En Premier, Fútbol y Arrecife, una embestida frontal a gran velocidad con turbo puede derribar al rival. Reaparece a los 2,15 s con 1,55 s de protección. Vóley usa Superturbo, Titán y Pulso. Circuito usa Superturbo. En ambos puede salir Escudo si hay rompientes. Demolición utiliza cargas y baterías propias.

## Decisión de motor

Se mantiene [Three.js con WebGL 2](https://threejs.org/docs/pages/WebGLRenderer.html) y se amplía [Jolt para WebAssembly](https://github.com/jrouwe/JoltPhysics.js). Las torres y el balón de fútbol comparten el módulo de física. La esfera utiliza detección continua de colisiones para resolver postes, largueros, agua y flotadores. El juego calcula el efecto, las fuerzas de las turbinas, las olas y los contactos simultáneos con pilotos. El vóley conserva un vuelo parabólico con desvíos laterales. El círculo de recepción y los rivales calculan esos mismos desvíos.

La superficie usa un modelo de oleaje para juego de acción. La rompiente viaja a través del campo y se puede anticipar. El coste de simular un fluido completo en tres dimensiones no se justifica para este tipo de control. La próxima decisión se tomará tras [medir rendimiento en Mac y Windows](https://github.com/LeonMAG/splash-rush/issues/11) y [probar un piloto y una moto hechos en Blender](https://github.com/LeonMAG/splash-rush/issues/13). Si en el futuro priman la distribución nativa y el trabajo con un editor de escenas, conviene comparar las versiones web de [Unity](https://docs.unity3d.com/6000.0/Documentation/Manual/webgl-browsercompatibility.html) y [Godot](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) con una escena equivalente.

## Desarrollo

Desde la raíz del repositorio, con Node y npm, ejecuta las siguientes órdenes. La instalación de dependencias de desarrollo requiere acceso al registro de npm o una caché previa.

```sh
npm ci
npm test
npm run build
```

El resultado aparece en `dist/Splash-Rush.html`. La compilación combina los módulos y añade las imágenes de portada, dos fuentes y los avisos de licencia al HTML. No necesita CDN. Los recursos del estadio y los pilotos se construyen localmente con geometría y materiales de Three.js.

| Módulo en src | Responsabilidad |
|---|---|
| archipelago.js, horizon.js, seascape.js | Pistas abiertas, paisajes, turbinas y materiales del agua |
| swell.js | Perfil de las crestas, flotación, salto y vuelco |
| ball-physics.js, open-ball.js | Mundo de Jolt, pelota, postes, aire, oleaje y portería |
| items.js, drop-view.js, voyage.js | Inventario, derribos, escenarios, efectos e indicadores |
| siege.js, siege-art.js | Fortalezas, blindaje, cargas, derrumbes y puntuación |
| football.js | Colisiones simultáneas, rebotes, acrobacias y estrategia por parejas |
| broadcast.js, broadcast.css | Presentación del piloto, corte de cámara y transición a la repetición |
| pitch.js | Dimensiones de los campos grandes y sus porterías |
| camera.js | Seguimiento con amortiguación, encuadre y memoria circular para las repeticiones |
| bay.js, baywater.js | Estadio de noche, público, focos, puerto, marcadores, redes y reflejos calculados |
| matchball.js, premier-hud.js | Balón por paneles, indicadores de equipo y minimapa |
| demolition.js | Física de las torres con Jolt, oleadas, bonificaciones y combos |
| navigation.js | Navegación con Recast y rebotes de Arrecife |
| challenges.js | Materiales y modelos de torres, plataformas y flotadores |
| optimizer.js | Geometría compactada del estadio con meshoptimizer |
| fx.js, atardecer.js | Efectos de conducción e impactos, iluminación y reflejos al atardecer |
| sports-art.js | Ilustraciones de los seis deportes |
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
node qa/items-qa.mjs
node qa/duel.mjs
node qa/opening.mjs
node qa/inspect-maps.mjs
node qa/release.mjs
```

La última prueba usa el HTML de distribución. Las de controles y partidas usan `dist/laboratorio.html`, que añade un acceso al estado de simulación para las comprobaciones. Esta variante de desarrollo se genera solo bajo demanda. La entrega jugable no lo incluye.

Para reproducir las jugadas del vídeo de la versión 5, crea el directorio de salida con `mkdir -p ../outputs` y ejecuta `node qa/film5.mjs` tras generar el laboratorio. Requiere Chrome, Playwright y FFmpeg. Las imágenes de los escenarios en el menú provienen de la escena 3D del juego.

El simulador funciona a 120 pasos por segundo. El dibujo sigue la frecuencia de la pantalla y puede reducir su resolución si la máquina tarda en dibujar los fotogramas. Las repeticiones usan una memoria local de 84 muestras de las posiciones de los pilotos y el balón. No se guarda vídeo de las partidas del usuario. La prueba de encuadre mide la posición de las motos y el balón, sin evaluar posibles obstáculos entre ellos y la cámara.

## Procedencia

El código de juego, el escenario, los modelos, la música, el diseño de interfaz y los efectos se crearon para esta demo con asistencia de IA. La ilustración de portada se generó con la herramienta integrada ImageGen de OpenAI y se guarda en `assets/cover.png`. El texto de generación está en `PORTADA.txt`. Los personajes del juego son mallas animadas. Las licencias de Jolt, Recast, meshoptimizer, Three.js, esbuild y las fuentes Kanit y Archivo están en `terceros`.

El documento `REEL.md` identifica los diez repositorios y las integraciones de la segunda edición. El documento `ORIGEN.md` resume la investigación sobre CREATOR, las decisiones que inspiró y los límites de las pruebas.

## Mandos

Conecta el mando al sistema, abre el juego y pulsa un botón. El icono de mando de la portada muestra el número de dispositivos visibles. En pausa se accede desde Controles → Configurar mandos. El panel permite comprobar las entradas en directo. Para asignar un control, deja el mando en reposo, selecciona una acción con el ratón o el dedo y pulsa el botón o mueve el stick en la dirección correspondiente. Repite con las demás direcciones cuando el orden de los ejes sea diferente. Restablecer recupera el perfil automático. La configuración se guarda en el navegador por modelo y distribución de entradas cuando está disponible el almacenamiento local.

Se admiten los dispositivos que el navegador expone a través de la API Gamepad, con y sin distribución estándar. El nombre del perfil es una estimación a partir del identificador y la disposición de los controles. No identifica necesariamente el protocolo físico. El juego no instala controladores. Si no aparece el dispositivo, comprueba el emparejamiento, vuelve a pulsar un botón con el juego en primer plano o prueba otro modo del mando.

El [manual de GameSir Nova Lite](https://gamesir.com/support/manuals/gamesir-nova-lite) describe B + Home para el modo Bluetooth Wireless Controller y X + Home para el receptor. Las pruebas de esta entrega usan entradas simuladas. El modelo físico no estaba conectado durante la verificación.

Para repetir la prueba del panel tras compilar el laboratorio, ejecuta `node qa/pad-panel.mjs`.
