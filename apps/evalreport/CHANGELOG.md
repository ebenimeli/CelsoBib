# Registro de cambios

## 1.4.0

- `js/extras.js`: ampliación flotante de fotografías, Markdown seguro mediante lista de elementos permitidos, recomendación y copia de la URL oficial.
- `about.md`, `index.html`, `js/app.js`, `css/styles.css`: nuevas opciones de menú, página informativa y modal adaptable a ambos temas.
- `libs/marked.min.js`, `libs/Marked-LICENSE.md`: intérprete Markdown local.
- `min.sh`: integra automáticamente el Markdown en el HTML y publica también `about.md`.
- `js/core.js`: versión 1.4.0, esquema de datos sin cambios.
- `tests/`: pruebas de las nuevas funciones y regresiones actualizadas.


## 1.3.0

- `index.html`, `favicon.svg`: nuevo icono de inicio y favicon.
- `js/importer.js`: plantilla XLSX con encabezados dinámicos, estilos y fila congelada; identificación de materias vacías; lectura de tablas HTML con extensión .xls y de OOXML renombrado (no BIFF binario).
- `js/core.js`: cálculo Pearson con pares finitos, control de varianza nula, paleta interpolada y contraste; versión 1.3.0 sin cambio de esquema.
- `js/app.js`, `css/styles.css`: descarga de plantilla, mapa de calor accesible, panel académico fijo en presentación con alternativa para alturas reducidas y restablecimiento del scroll al cambiar de alumno.
- `tests/`: pruebas de regresión actualizadas y comprobaciones de v1.3.
- `README.md`: instrucciones, compatibilidad de formatos y distribución.
- `min.sh`: se conserva el script existente; copia `favicon.svg` y genera la distribución sin archivos privados.

## 1.2.0

- `index.html`: barra de progreso de bienvenida y controles rápidos de tema y presentación.
- `css/styles.css`: controles alineados, progreso, presentación a pantalla completa con adaptación responsive.
- `js/app.js`: tema sincronizado, navegación en presentación, gestión de Fullscreen API y alternativa CSS.
- `js/core.js`: versión 1.2.0; esquema de proyecto sin cambios.
- `tests/interface-regression.py`: nuevas pruebas de interfaz; se mantienen las pruebas de estadísticas y privacidad PDF.
- `README.md`: instrucciones actualizadas.


## 1.1.0

- `index.html`: acciones Abrir/Guardar y bienvenida modal.
- `css/styles.css`: tema oscuro en la raíz, variables semánticas para superficies, avisos, formularios, avatares, gráficos y bienvenida.
- `js/app.js`: tema persistente cuando el navegador lo permite, bienvenida no bloqueante de cinco segundos, simplificación de textos, retirada de formularios tutoriales, eliminación de opciones de PDF incompatibles con la privacidad y advertencia de exportación colectiva.
- `js/core.js`: versión 1.1.0; mantiene esquema 1 y datos históricos; desactiva las opciones antiguas de comparación grupal y tutorial en fichas PDF.
- `js/pdf.js`: plantilla individual estrictamente académica, sin series grupales ni resúmenes editados, ni anexos tutoriales. Conserva el informe general.
- `examples/`: proyecto ficticio actualizado y nuevos PDF de ejemplo.
- `README.md`, `tests/browser-regression.py`: documentación y prueba de regresión.

### Verificación

Pruebas estadísticas Node superadas. Pruebas Chromium sobre las nueve pantallas, tema claro/oscuro, bienvenida, apertura y guardado de proyecto antiguo, generación de PDF individual, colectivo y general, y detección de contenido privado superadas. La preferencia del tema se comprobó con almacenamiento simulado por las restricciones de navegación del entorno. Las pruebas no certifican todos los navegadores ni todos los posibles archivos Excel.
