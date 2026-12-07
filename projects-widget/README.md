# Projects Widget · 1.0

Aviso flotante autónomo para promocionar el portfolio de proyectos. JavaScript nativo, Shadow DOM, sin bibliotecas, analítica ni cookies. El script incluye el HTML y CSS del componente. El editor es independiente y no se carga en las páginas anfitrionas.

## Instalación

1. Publica el contenido de este directorio en `https://www.ebenimeli.org/widgets/projects/` (o en otra ruta).
2. Añade esta única línea al HTML de cada aplicación, preferiblemente en `<head>` con `defer`:

```html
<script src="https://www.ebenimeli.org/widgets/projects/projects-widget.js" defer></script>
```

3. Cambia `config.json` en el servidor para actualizar centralizadamente el widget. Los cambios se aplican al cargar de nuevo las páginas; configura la caché del servidor para que pueda revalidar el JSON y el script.

La fotografía adjunta se incluye como `avatar.png` (256 × 256 px). Sustitúyela por otra fotografía cuadrada o cambia `content.image`. No hace falta modificar el JavaScript. Las rutas relativas del JSON, incluidas las imágenes y enlaces, se resuelven desde la ubicación del script.

## Prueba local y editor

Desde el directorio del widget:

```sh
python3 -m http.server 8000
```

Abre `http://localhost:8000/`. El editor permite cambiar todos los parámetros, seleccionar una fotografía, previsualizar el aviso en un iframe, simular su comportamiento temporal, importar/exportar JSON y copiar el código de integración. El editor no escribe automáticamente en el servidor: reemplaza `config.json` por el archivo exportado. Las fotografías importadas desde el editor se incluyen como data URL PNG de 256 px; también puedes alojar el archivo por separado. Los botones Mostrar/Ocultar sirven para probar las transiciones; Simular tiempos aplica los límites con estado en memoria, sin afectar a las sesiones reales.

`examples/basic.html` contiene la integración mínima. `examples/custom.html` muestra personalización individual y repetición. No abras los HTML con `file://`: el navegador puede bloquear la carga del JSON.

## Configuración

Los valores predeterminados están en `config.json` y también en el script como fallback. Prioridad: predeterminados < JSON remoto < atributos `data-*`. Los campos desconocidos se ignoran, los tipos incorrectos conservan su valor anterior y los números se limitan a rangos razonables. `enabled: false` desactiva el aviso (salvo una sobreescritura local explícita).

| Grupo | Parámetro | Valor / unidad |
|---|---|---|
| raíz | enabled | booleano |
| content | message, subtitle | texto; subtitle puede ser vacío |
| content | url, image | URL HTTP(S) o ruta relativa; la imagen admite data URL PNG/JPEG/WebP/GIF |
| content | openInNewTab, showLinkIcon, showCloseButton | booleanos |
| position | corner | top-left, top-right, bottom-left, bottom-right |
| position | offsetX, offsetY | píxeles, 0–200; el margen horizontal se reduce en ventanas estrechas |
| position | zIndex | entero positivo o cero; nivel de superposición |
| appearance | theme | auto, light, dark |
| appearance | background, textColor, borderColor | colores CSS del tema claro |
| appearance | darkBackground, darkTextColor, darkBorderColor | colores CSS del tema oscuro |
| appearance | fontFamily | familia tipográfica CSS |
| appearance | fontSize, imageSize, borderRadius, padding, maxWidth | píxeles |
| appearance | fontWeight | 100–900 |
| appearance | shadow | booleano |
| appearance | opacity | 0.2–1 |
| timing | mode | once, repeat, session, daily, persistent |
| timing | initialDelay | segundos desde carga completa (y disponibilidad de configuración) |
| timing | visibleDuration | segundos visibles; 0 = indefinido |
| timing | repeatInterval | segundos desde la desaparición hasta el próximo aviso; mínimo 1 |
| timing | maxAppearancesPerPage, maxAppearancesPerSession | enteros; 0 = sin límite |
| timing | minVisitInterval | segundos desde la última aparición para permitir otra en una nueva carga; 0 = sin restricción |
| timing | pauseOnHover | booleano; el foco por teclado pausa siempre |
| animation | entrance, exit | fade, slide, scale, slide-fade, none |
| animation | duration | milisegundos (400 = 0.4 s) |
| animation | easing | curva CSS, p. ej. ease-out o cubic-bezier(.2,.8,.2,1) |
| animation | hoverEffect | booleano |
| dismiss | mode | page, session, hours, repeat |
| dismiss | durationHours | horas; solo se aplica con hours |

### Modos temporales

- `once`: como máximo una aparición por carga.
- `repeat`: vuelve a aparecer tras desaparecer, si lo permiten los límites. **Para que se repita, sube `maxAppearancesPerPage` a 2 o más (o 0)**. Para permitir repeticiones tras cierre manual selecciona `dismiss.mode: "repeat"`.
- `session`: máximo una aparición en la sesión de la pestaña.
- `daily`: máximo una aparición por día local, en el mismo origen.
- `persistent`: una aparición por carga, sin desaparición automática. Mantén activado el botón de cierre para permitir al visitante ocultarla.

Los máximos por página y sesión se aplican a todos los modos. El cierre `page` impide nuevas apariciones hasta recargar, `session` hasta finalizar la sesión de pestaña, `hours` durante el plazo indicado (en visitas posteriores; si se cierra, no se reprograma automáticamente al vencer el plazo en la misma página) y `repeat` permite reapariciones en modo repetitivo. El modo `once` no se repite aunque el cierre sea `repeat`.

El almacenamiento se realiza en el origen de la página anfitriona: aplicaciones bajo `https://www.ebenimeli.org` comparten localStorage y, en una misma pestaña, sessionStorage. Dominios, protocolos y puertos distintos tienen almacenamientos distintos. Si el almacenamiento está bloqueado, los límites persistentes se degradan sin impedir el uso de la página. No se envían datos de navegación al servidor. En SPA, el aviso se inicializa una sola vez por documento y no se reinicia al cambiar de ruta interna.

## Ajustes específicos de una aplicación

```html
<script src="https://www.ebenimeli.org/widgets/projects/projects-widget.js"
        data-position="top-right" data-delay="10"
        data-message="Descubre más proyectos" defer></script>
```

Atajos disponibles: `data-enabled`, `data-position`, `data-delay`, `data-message`, `data-subtitle`, `data-url`, `data-image`, `data-mode`, `data-duration` (segundos visibles), `data-interval`, `data-theme`, `data-animation`, `data-open-in-new-tab`, `data-offset-x`, `data-offset-y`, `data-show-close-button`, `data-show-link-icon`.

Todos los campos de los grupos admiten además la forma `data-GRUPO-CAMPO` en kebab-case, p. ej. `data-appearance-font-size="16"`, `data-animation-duration="250"` (ms), `data-timing-max-appearances-per-page="3"`, `data-dismiss-mode="repeat"`. La forma completa prevalece si se especifica también el atajo. Booleanos: `true` o `false`.

## Compatibilidad y seguridad

Se utiliza Shadow DOM para aislar estilos internos, posicionamiento fijo, enlace nativo y botón de cierre separado. No se roba el foco ni se insertan elementos en el flujo normal. Escape cierra cuando el foco está en el widget y el cierre está habilitado. Se respetan las preferencias de movimiento reducido. La configuración y la imagen se cargan desde el alojamiento del módulo. Si el JSON falla, se usan valores predeterminados; si la imagen falla, se muestra un símbolo. Los enlaces no HTTP(S) se rechazan. El script no crea múltiples instancias aunque se incluya dos veces.

Para integración en otros orígenes, el servidor del widget debe permitir CORS para `config.json` (por ejemplo `Access-Control-Allow-Origin: *` para este JSON público). Las políticas CSP de la aplicación deben permitir el script, fetch al servidor del widget, imágenes y estilos del Shadow DOM; una CSP estricta puede impedir los estilos inline. Para data URL de imagen se necesita `img-src data:`. En el mismo origen no se requiere CORS. El editor usa un iframe del mismo origen. El módulo está diseñado para navegadores modernos con Shadow DOM; no se garantiza compatibilidad con navegadores antiguos ni con todas las políticas CSP o superposiciones de aplicaciones anfitrionas. Evita poner el aviso sobre controles esenciales.

## Pruebas

```sh
node tests/logic.cjs
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/smoke.py
```

Las pruebas de lógica Node y la comprobación de sintaxis JavaScript se han superado en el entorno de creación. La prueba Chromium intenta servir los archivos mediante interceptación local, pero no se pudo completar en ese entorno por `ERR_BLOCKED_BY_ADMINISTRATOR`. Ejecuta las pruebas de integración en tu equipo y comprueba también Safari/Firefox y dispositivos móviles antes del despliegue. No se han certificado esos navegadores.
