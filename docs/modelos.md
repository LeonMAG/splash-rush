# Qué aporta el modelo cuando cambia la luz

![La misma moto bajo los focos de Cabo Tormenta](fotos/temporal.jpg)

En una cámara baja se distinguen la visera, las rejillas, el dorsal y las luces. Cuando el balón cruza el campo, interesa reconocer el color del equipo y la dirección que lleva la moto. Por eso comparamos el mismo vehículo en primer plano, en conducción y en vista compartida.

## Cambios de la versión 5

La [moto y el piloto](../src/riders.js) siguen construidos con mallas paramétricas originales. La carcasa tiene una segunda capa reflectante, la visera refleja el horizonte y el neopreno tiene más rugosidad. Los herrajes, las lamas de ventilación, los dorsales y la tobera cambian la silueta y captan luz de forma distinta. El manillar y los brazos conservan puntos de agarre al inclinarse, y el casco gira ligeramente durante la espera.

- [MeshPhysicalMaterial](https://threejs.org/docs/pages/MeshPhysicalMaterial.html) ofrece una capa de barniz útil para la pintura y la visera. La reservamos para las piezas donde puede leerse el reflejo. El tejido y los herrajes se resuelven con [MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html).
- La [gestión de color de Three.js](https://threejs.org/manual/pages/color-management.html) distingue la luz lineal de los colores preparados para pantalla. El entorno de cada mapa contiene intensidades lineales que pueden superar el blanco de pantalla. El filtrado de [PMREM](https://threejs.org/docs/pages/PMREMGenerator.html) genera reflejos distintos sobre una superficie pulida y otra rugosa.
- El principio de los [niveles de detalle](https://threejs.org/docs/pages/LOD.html) se aplica ocultando los elementos finos cuando la cámara se aleja unos 44 metros. El dorsal grande del chaleco, el casco y el chasis permanecen visibles. La [guía de WebGL de MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#batch_draw_calls_together) explica el interés de agrupar el dibujo. Las lamas y los tornillos forman parte de una misma malla de herrajes.

## Prueba propuesta para Blender

La [tarea 13](https://github.com/LeonMAG/splash-rush/issues/13) queda abierta. Blender serviría para esculpir superficies, ajustar el traje y animar una caída. El juego seguiría dibujando los modelos en el navegador. El prototipo se exportaría como GLB y se integraría mediante [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), que admite la extensión de barniz de glTF.

1. Mantener el metro como unidad, el eje vertical Y y la proa mirando hacia −Z al entrar en el juego. Conservar pivotes de dirección, manos, pelvis y casco. Comprobar la línea de flotación antes de retocar el material.
2. Exportar una versión de primer plano y otra ligera. Comparar dorsal, silueta, hueco entre manos y puños, deformación de rodillas y apoyo de los pies durante un giro y un salto.
3. Repetir bajo el sol de Costa Coral y los focos de Cabo Tormenta con una y cuatro motos. Registrar peso transferido, tiempo hasta el primer fotograma, memoria y percentiles 50 y 95 del tiempo de dibujo en el mismo equipo.
4. Adoptar el modelo si mejora la conducción y la presentación a las distancias habituales y cumple el presupuesto que se defina en la [prueba de rendimiento](https://github.com/LeonMAG/splash-rush/issues/11). Guardar las dos capturas y las mediciones junto con la decisión.
