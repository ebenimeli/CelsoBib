# Portfolio

Escaparate visual de proyectos, sin encabezado visible, construido con HTML, CSS y JavaScript nativos. No necesita instalación de dependencias, compilación ni backend.

## Ejecutar y publicar

Desde el directorio `portfolio`:

```sh
python3 -m http.server 8000
```

Abre `http://localhost:8000/`. No abras `index.html` con `file://`: el navegador puede bloquear la carga de los JSON. Para publicar, copia todo el contenido de `portfolio/` a un directorio de tu servidor estático, por ejemplo `/portfolio/`. Las rutas de recursos son relativas. No se utilizan CDN ni servicios externos para representar la página.

## Organización

```
portfolio/
├── index.html
├── README.md
├── config/
│   ├── config.json
│   └── projects.json
├── css/styles.css
├── js/app.js
├── images/
└── tests/smoke.py
```

## Editar los proyectos

Añade o modifica objetos en `config/projects.json`, una lista JSON. Coloca las imágenes correspondientes en `images/`. Admite SVG, PNG, JPEG, WebP y otros formatos compatibles con el navegador. Se recomienda una imagen cuadrada de 320–640 px (o SVG); las imágenes rectangulares conservan su proporción con `object-fit: contain`. Si la imagen falla, se muestran las iniciales.

```json
{
  "id": "mi-proyecto",
  "title": "Mi proyecto",
  "description": "Descripción breve.",
  "image": "mi-proyecto.png",
  "url": "https://example.com/",
  "category": "apps",
  "visibility": "public",
  "active": true,
  "order": 100
}
```

- `id`: identificador único; `title` y `description`: textos visibles (se recomienda una descripción de una o dos líneas).
- `image`: nombre del archivo local, con extensión, sin ruta ni barras; `url`: enlace absoluto HTTP/HTTPS.
- `category`: identificador de categoría (cadena) o lista de identificadores (array de cadenas). Las categorías se generan automáticamente a partir de los proyectos activos y visibles. Usa identificadores como `apps`, `blogs`, `recursos`; `all` está reservado. Puedes definir etiquetas legibles en `categoryLabels` de `config.json`.
- `visibility`: `public` o `private`.
- `active`: booleano (`true`/`false`). Los inactivos jamás aparecen en la interfaz.
- `order`: número de orden ascendente. En caso de empate, se conserva el orden original del archivo.

Para eliminar un proyecto, retira su objeto. Para archivarlo sin borrarlo, usa `active: false`. Las entradas incorrectas o duplicadas se omiten con una advertencia de consola. Los errores globales de carga muestran un mensaje en pantalla.

Los iconos SVG incluidos son ilustraciones de demostración, no imágenes ni logotipos oficiales. Los proyectos con `https://example.com/` tienen enlaces de muestra que debes sustituir. EvalReport, El cuaderno de Ada y DéniaHoy tienen las direcciones facilitadas en el contexto del proyecto. Las entradas identificadas como ejemplos son ficticias.

## Proyectos con varias categorías

Ambos formatos son válidos y pueden coexistir en `projects.json`:

```json
"category": "apps"
```

```json
"category": ["apps", "edu", "tecnologia"]
```

El segundo ejemplo aparece al elegir cualquiera de las tres categorías. Puedes acceder directamente con `?category=apps`, `?category=edu` o `?category=tecnologia`. La interfaz sigue seleccionando una sola categoría cada vez. En Todos, cada proyecto aparece una sola vez; su orden, estado y visibilidad no cambian. Las categorías repetidas se eliminan automáticamente, y los espacios al principio y al final se ignoran. No se admiten listas vacías, valores no textuales ni el identificador reservado `all` dentro de una lista; esas entradas de proyecto se omiten con una advertencia.

Las categorías de proyectos privados solo se incorporan al filtro cuando existe un proyecto activo y visible que pertenezca a ellas. Con la vista privada habilitada, `?category=edu&access=TU_CLAVE` filtra tanto los proyectos públicos como los privados de esa categoría. No es necesario modificar las categorías existentes para actualizar la aplicación.

## Parámetros de URL

| Parámetro | Resultado |
|---|---|
| `/portfolio/` | Todos los proyectos públicos activos (configuración de fábrica). |
| `?category=apps` | Aplicaciones públicas activas. |
| `?category=blogs` | Blogs públicos activos. |
| `?access=TU_CLAVE` | Públicos y privados activos. |
| `?category=apps&access=TU_CLAVE` | Públicos y privados activos de apps. |
| `?access=incorrecta` | Solo públicos activos. |

Un filtro inválido vuelve a Todos. Cambiar de categoría actualiza el historial sin recargar la página y conserva `access` y otros parámetros. Atrás/adelante restauran la categoría. Si eliges Todos y el valor por defecto es `all`, se elimina `category` de la URL; en caso contrario se conserva `category=all`.

**Importante: visibilidad, no seguridad.** Los archivos `projects.json`, `config.json` y las imágenes son públicos. La clave `privateAccessKey` es un selector de vista, no una contraseña real; cualquiera puede leerla o inspeccionar los datos. No guardes allí información sensible, tokens, contraseñas ni URLs que por sí mismas den acceso a información confidencial. El parámetro puede quedar en el historial y en registros de servidor. Se establece `no-referrer` y los enlaces usan `noreferrer` para no transmitir la URL del portfolio a sus destinos. Para confidencialidad real, protege los proyectos y sus metadatos mediante autenticación y autorización del servidor. Una clave vacía deshabilita la vista privada.

## Configuración general

En `config/config.json`:

| Campo | Función |
|---|---|
| `privateAccessKey` | Valor del parámetro `access`. Cambia la clave de demostración. |
| `defaultCategory` | Categoría inicial si la URL no especifica una. |
| `openLinksInNewTab` | Abrir el proyecto en otra pestaña (`true`) o en la misma (`false`). |
| `infiniteCarousel` | Navegación circular o limitada a los extremos. |
| `showPositionIndicator` | Indicador inferior de posición y total. |
| `showCategoryFilter` | Mostrar u ocultar los botones de categoría. |
| `theme` | `auto`, `light` o `dark`. |
| `categoryLabels` | Diccionario opcional de identificadores a etiquetas. |
| `carousel.visibleItems` | Máximo de tarjetas en escritorio; número impar de 1 a 9, limitado por espacio disponible. |
| `carousel.centralItemScale` | Escala central. |
| `carousel.adjacentItemScale` | Escala de los primeros vecinos. |
| `carousel.outerItemScale` | Escala de los vecinos más alejados. |
| `carousel.animationDuration` | Duración de animación en milisegundos (0–1200). |

Las escalas se limitan a valores razonables y se ordenan de mayor a menor. El tamaño base se adapta al ancho de pantalla. Los colores, radios, espaciado y tipografía se editan en las variables y reglas de `css/styles.css`. El modo automático respeta `prefers-color-scheme`; las animaciones respetan `prefers-reduced-motion`.

## Navegación

Flechas laterales, teclado (←/→), gesto horizontal táctil y trackpad horizontal. Un clic sobre una tarjeta lateral la centra; un clic sobre la central abre el proyecto. Tab permite llegar a filtros, flechas y enlace central. Enter abre el proyecto cuando el carrusel o su enlace tienen el foco; también funciona desde el cuerpo de la página. No hay reproducción automática. Con un único proyecto no aparecen flechas, y no se duplican proyectos en categorías pequeñas.

## Pruebas opcionales

Las pruebas incluyen casos de categorías múltiples, categorías simples, visibilidad, orden y deduplicación. Los datos de prueba adicionales no modifican el archivo real de proyectos.

La aplicación no requiere Playwright; únicamente el script de pruebas de navegador lo utiliza. Con Python, Playwright y Chromium instalados, ejecuta desde la carpeta `portfolio`:

```sh
python3 tests/smoke.py
```

La prueba inicia y detiene su propio servidor local en un puerto libre. Si Chromium no está en `/usr/bin/chromium`, puedes especificar la variable `CHROMIUM_PATH` o instalar el navegador de Playwright (`python3 -m playwright install chromium`).

También puedes comprobar la lógica de filtrado, orden, acceso, geometría y parámetros URL sin instalar dependencias, con Node.js:

```sh
node tests/logic.cjs
```

Estado de verificación de esta actualización: sintaxis JavaScript, validez JSON/SVG y pruebas Node superadas, incluidas las categorías múltiples, los filtros, el acceso, la ordenación y los controles e indicadores con DOM simulado. Se intentó ejecutar las pruebas Chromium actualizadas, pero la navegación al servidor local está bloqueada por la política del entorno (`ERR_BLOCKED_BY_ADMINISTRATOR`). La comprobación visual y de gestos reales queda pendiente en un navegador sin esa restricción.
