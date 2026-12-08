# Configurador-Bombas

Herramienta independiente de La Otra Ferreterías. Muestra un armado preliminar para bomba tipo bala, pozo hincado, pozo perforado y abastecimiento para tinaco o vivienda. El tipo de bomba se puede cambiar dentro de cada escenario. Las configuraciones y las reglas están **pendientes de revisión técnica**.

## Ejecutar

Desde la raíz, ejecuta `python3 -m http.server 8000`. Abre http://localhost:8000. Requiere conexión a Internet para consultar el catálogo público y sus fotos. En GitHub Pages se sirve desde `main`, carpeta raíz. https://moeees.github.io/Configurador-Bombas/

## Flujo

1. Selecciona el sistema y proporciona los datos disponibles. Los campos vacíos se muestran como pendientes.
2. Toca una pieza en el SVG o en la lista accesible. Elige un producto del catálogo y confirma la cantidad en su unidad de venta.
3. Revisa medidas, alertas y materiales pendientes. El botón de WhatsApp abre un borrador para la sucursal elegida. En «Guardar resumen en PDF» selecciona «Guardar como PDF» en el cuadro de impresión del navegador.
4. En «Capacitación» explora el montaje y completa la evaluación. El orden del esquema sirve para revisar el recorrido y las funciones, no es un procedimiento de instalación.

## Catálogo, reglas y limitaciones

- `catalogo.mjs` consulta [el JSON publicado](https://laotraferreterias-bit.github.io/LaOtraFerreterias/data/productos.json) en tiempo real. Conserva códigos, imágenes, medidas, unidades y texto de las fichas. No aloja copias, precios ni existencias. La marca solo aparece cuando el catálogo la identifica en su texto. Las piezas que no se pueden identificar quedan pendientes.
- `reglas.json` contiene sistemas, roles, filtros de familia, revisión, fuentes, curvas y evaluación. `motor.mjs` aplica la composición, las comprobaciones y el cálculo. `diagrama.mjs` dibuja la topología. `app.mjs` coordina la interfaz. `cotizacion.mjs` exporta partidas y arma el borrador.
- Registra el nivel dinámico por debajo de la referencia y la elevación al destino medida desde esa misma referencia. La estimación suma elevación estática, pérdidas ingresadas por el usuario y presión residual expresada en metros de columna de agua. Para un tinaco abierto se usa presión residual cero. El recorrido horizontal no se suma como altura. Sin pérdidas calculadas y caudal de diseño no se puede recomendar una bomba.
- Los diámetros nominales detectados en el catálogo se comparan con la línea. Un adaptador exige confirmar ambos extremos, su tipo de unión y presión. La tabla no confirma automáticamente equivalencia eléctrica, calibre de cable, tolerancia de voltaje, rosca, presión admisible, succión, inmersión, accesorios integrados ni caudal sostenible del pozo. Una incompatibilidad consignada requiere revisión antes de utilizar el conjunto.
- Las curvas arrancan vacías porque la ficha del catálogo no incluye curvas oficiales verificadas. Registra cada modelo por código, en formato `{ "fuente": "https://fabricante/curva.pdf", "puntos": [{"lpm": 10, "m": 30}, {"lpm": 20, "m": 22}] }` (ejemplo ilustrativo, no son datos del catálogo). Verifica modelo, velocidad y unidades contra la fuente oficial antes de añadir puntos. La interpolación es lineal en el tramo tabulado, sin extrapolar. La comparación preliminar no sustituye una revisión del rango operativo ni la intersección completa de curvas.
- Revisión técnica recomendada por personal de la ferretería: verificar familias y piezas indispensables por escenario, interfaz de conexión por SKU, curva y parámetros eléctricos por modelo, y validar el montaje con la documentación oficial. La aplicación no otorga un estado de aprobación técnica.

## Integrar más adelante

El catálogo principal puede enlazar la URL de GitHub Pages una vez aprobada la integración. Para entregar partidas al carrito en una fase posterior, acordar una carga versionada con los campos de `partida()`: `codigo`, `nombre`, `unidadSeleccionada`, `medidaSeleccionada`, `cantidad`. Pasar solo códigos y cantidades confirmadas y resolver los nombres, medidas y unidades en el catálogo al importar. Consolidar duplicados por código/unidad/medida y validar las cantidades. El catálogo queda como fuente única y la cotización de WhatsApp ya usa el mismo formato de partidas y destinos. El configurador no escribe en el almacenamiento del catálogo principal ni envía mensajes automáticamente.
