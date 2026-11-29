# Pruebas EvalReport 1.4

- Sintaxis de Bash y JavaScript, pruebas estadísticas y compilación completa de `dist/`: superadas.
- Chromium / Playwright, código fuente: suites `browser-regression.py`, `interface-regression.py`, `v13-regression.py` y `v14-regression.py` superadas. Incluyen importación de tres evaluaciones, proyectos anteriores, privacidad PDF, modo oscuro, plantilla, correlaciones y panel fijo.
- Código minificado y ofuscado: `v13-regression.py` y `v14-regression.py` superadas.
- Nueva suite: menú, Markdown (títulos, listas, tablas, citas, código y bloqueo de HTML y enlaces javascript), contenido integrado sin conexión, modal, copia simulada con éxito y fallo, selección manual, recuperación de foco, ampliación de foto ficticia a 2,5×, relación de aspecto, ausencia de reflujo, cierre con ratón/teclado, desplazamiento en presentación, cambio de alumno, presentación alternativa y límites en ventana reducida; modo privacidad. No se detectaron peticiones HTTP externas ni errores JavaScript en estas pruebas.
- Límites de validación: el navegador del entorno bloquea navegación real a HTTP local, HTTPS y file://. Los ensayos se realizaron integrando recursos en una página de prueba, con almacenamiento y portapapeles simulados; no se verificó la carga real de `about.md` por HTTP, el portapapeles del sistema, Safari/Firefox ni dispositivos táctiles físicos. La compatibilidad con los formatos XLS binarios antiguos sigue sin implementarse.

## Resultados de la versión anterior

# Pruebas EvalReport 1.3

- Node.js: sintaxis de los cuatro módulos y pruebas estadísticas (Pearson, extremos, cero, nulo, pares válidos) superadas.
- Chromium / Playwright: regresión de interfaz 1.2, importación de tres evaluaciones, guardado de proyecto antiguo, generación de PDF y comprobación de privacidad: superadas.
- Pruebas 1.3: descarga de plantilla 10/3 materias, cabeceras, estilos, inmovilización, reimportación con cero y columna vacía; correlaciones negativas y nulas, foco, navegación, panel fijo, cambio de alumno, modo alternativo, ventana pequeña y XLS HTML sintético: superadas en fuente y dist ofuscado.
- min.sh: compilación completa y comprobación de referencias locales superadas con las dependencias incluidas por el usuario.
- Limitaciones: Chromium se ejecutó con HTML y recursos integrados para las pruebas, porque la navegación file:// está bloqueada en el entorno. No se verificaron Safari/Firefox, archivo XLS binario ni una exportación XLS real de GlobalEduca. La matriz de Pearson no estaba incluida en el informe general previo y permanece en la interfaz.
