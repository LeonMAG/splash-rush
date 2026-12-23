# Iluminar una pista de agua de 208 metros

## Qué cambia durante la partida

El agua, el casco, la carrocería y el visor comparten referencias de luz. En Costa Coral el contraluz es naranja y los reflejos de relleno son turquesas. En Lago Esmeralda el cielo frío mantiene visibles las zonas en sombra. En Cabo Tormenta la luna, los focos y un borde violeta separan al piloto del agua oscura.

Los tres deportes de fútbol ocupan 128 × 208 m. Vóley conserva 32 × 48 m y las pruebas individuales 64 × 104 m. El juego conserva una escena por destino. Cambiar de modalidad reajusta el horizonte, el agua, la niebla, las gradas, las balizas y las turbinas. La portería se construye con el ancho, la altura y el radio de poste que utiliza la física. En el campo largo pueden coincidir dos rompientes, de modo que el sistema de rocío tiene en cuenta también la siguiente ola.

## Qué aprendimos y cómo se aplicó

### Un mismo entorno para el piloto y el mar

Una luz blanca intensa levantaba las sombras y hacía que la moto pareciera igual en los tres mapas. Añadimos una fuente en la dirección del sol, una luz frontal más tenue para el número del piloto y otra que dibuja el borde de la moto. Las caras de islas, edificios y palmeras conservan su propio sombreado calculado al crear la escena.

[Scene.environment](https://threejs.org/docs/pages/Scene.html) permite que los materiales físicos reciban luz de una imagen panorámica. [PMREMGenerator](https://threejs.org/docs/pages/PMREMGenerator.html) explica cómo el filtrado de la luz varía según la rugosidad de cada material. En `src/sky-probe.js` generamos una panorámica lineal de 512 × 256 con un sol de alta intensidad, montañas, hoteles, cielo, orilla y focos. Los cuatro canales de 16 bits ocupan 1 MiB por mapa antes del filtrado y las copias de la tarjeta gráfica. El tratamiento de materiales sigue la [guía de MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html).

### Agua con reflejos que cambian al girar

[Mark Finch, capítulo 1 de GPU Gems](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models), separa las ondulaciones que desplazan la superficie de los detalles menores que modifican la dirección de la luz. Aplicamos esa separación en `src/seascape.js`. Las olas grandes usan la función de la simulación. Las pequeñas ondulaciones rompen el reflejo del sol y las luces. Cuando la cámara mira casi en paralelo al agua, el cielo gana peso. Al mirar hacia abajo domina el color del fondo.

La panorámica representa la iluminación aproximada del entorno. Al navegar, ajustamos la dirección de muestreo para que la orilla parezca desplazarse respecto al horizonte. Para elementos cercanos como postes y balizas calculamos el reflejo a partir de sus coordenadas reales. Las sombras de contacto de pilotos y turbinas siguen la dirección del sol. La curva de brillo actúa solo sobre los valores altos para conservar el contraste del resto de la escena. El coste por fotograma prescinde de dibujar por segunda vez el campo entero. Esta aproximación no reproduce al detalle el reflejo de otros pilotos, ni calcula oclusiones complejas entre objetos móviles.

## Prueba reproducible

Desde la raíz del proyecto, con Playwright y Chrome disponibles, ejecuta `node qa/light-check.mjs`. Para probar WebKit, define `WEBKIT_PATH` con la ruta de su ejecutable y vuelve a correr el mismo programa. La prueba se ejecuta sin conexión y genera escenas aisladas a 1280 × 720, con capturas en `qa/light5-*.jpg`.

La revisión de la versión 5 cubrió ocho vistas en cada uno de los tres mapas, tanto en Chrome como en WebKit. En 48 capturas se comprobó que la escena reutilizada conserva los límites de las balizas, deja libre la boca de gol y coloca las ocho turbinas en sus posiciones. También se verificaron los extremos de la malla de los postes y el travesaño. Las escenas aisladas emplearon entre 19 y 46 llamadas de dibujo. Estas cifras excluyen los elementos de una partida completa, la interfaz y el coste inicial de preparar las texturas. Para estimar fluidez se necesitan los tiempos de fotograma en equipos reales de la [prueba de rendimiento](https://github.com/LeonMAG/splash-rush/issues/11).
