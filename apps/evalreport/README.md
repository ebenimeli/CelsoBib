# EvalReport · 1.4

Aplicación de analítica educativa y seguimiento de evaluaciones. HTML/CSS/JavaScript, sin backend, sin transmisión de archivos y con dependencias locales.

## Inicio rápido

1. Descomprime el ZIP en una carpeta.
2. Abre `index.html` con un navegador moderno (Chrome, Edge, Firefox o Safari reciente). Si el navegador bloquea archivos locales, ejecuta `python3 -m http.server 8000` desde esta carpeta y abre `http://localhost:8000`.
3. Crea un proyecto y completa los campos opcionales del centro, curso y grupo.
4. Carga uno, dos o tres Excel **.xlsx** (también .xls si contiene HTML u OOXML) en los espacios E1, E2 y E3. Revisa la hoja, la fila de cabecera y la asignación de columnas. Confirma la importación. Los archivos de ejemplo están en `examples/`.
5. Si tienes fotografías, carga un ZIP con nombres `alumno1.jpg`, `alumno2.jpg`, etc. Elige el listado original de referencia y confirma cada correspondencia.
6. Pulsa **Continuar al resumen general**. Usa la barra lateral para acceder a las tablas, las asignaturas, la comparativa o las fichas individuales. Puedes probar todo sin datos reales con el botón **Probar con datos ficticios**.
7. Guarda el proyecto mediante **Guardar**. Al volver, usa **Abrir**: no necesitas los Excel ni las fotos originales.

### Informe general y fichas

- **Informe general PDF** genera un único documento A4 horizontal con resultados de todas las evaluaciones, tablas paginadas, estadísticas y comparativas por pares, y evolución conjunta cuando hay tres evaluaciones.
- **Todas las fichas PDF** genera un único documento panorámico 16:9 (960 × 540 pt). Normalmente, una página por alumno de la última evaluación; cuando hay muchas materias, aparecen bloques complementarios. Las fichas PDF incluyen únicamente información individual, sin comparativas grupales ni seguimiento tutorial. El documento colectivo es de uso interno.
- **Ficha PDF** genera el documento del alumno que estás consultando. Desde Informes puedes exportar alumnos filtrados o una selección manual y ajustar las opciones de privacidad. El perfil para familias desactiva las fotografías; todas las fichas excluyen por diseño comparativas grupales y anexos internos. Los resúmenes PDF se calculan exclusivamente a partir de los datos individuales, no del texto editado.
- Los PDF se producen con un generador vectorial integrado (texto seleccionable, rectángulos, líneas y fotografías JPEG). No se capturan pantallas ni se requieren bibliotecas remotas.
- Desde las tablas se pueden descargar archivos XLSX y CSV.

### Importación de Excel

La estructura de referencia contiene `Alumnos/as`, `Pendientes`, `Nota media`, `Suspensos`, `Ausencias Par. Centro`, `Ausencias Tot. Centro`, `Ausencias Tot. Materia`, seguidas de materias variables. La identificación se basa en los encabezados, no en el número de filas o columnas. Con las siete cabeceras administrativas estándar, las columnas de materias sin notas se identifican automáticamente; en otros formatos pueden marcarse en la revisión de columnas.

El lector admite OOXML `.xlsx`, múltiples hojas, cadenas compartidas e inline, números y texto decimal con coma o punto. No interpreta fórmulas: utiliza su valor almacenado si existe. Admite también archivos `.xls` cuyo contenido sea una tabla HTML o un libro OOXML renombrado. No admite el formato binario antiguo `.xls` (BIFF/OLE); conviértelo a `.xlsx` antes de importar. No se ha probado un XLS real de GlobalEduca en esta revisión. Filas administrativas reconocidas se omiten, y el usuario revisa las columnas ambiguas. Los datos pueden corresponder a cualquier curso/grupo; cada proyecto sigue un grupo, no mezcla cursos distintos.

Las correspondencias se realizan por identificador académico si está disponible y por nombre normalizado en otro caso. En la revisión se puede seleccionar una correspondencia manual; no se utilizan las posiciones para relacionar notas entre evaluaciones. Las fotografías se vinculan al identificador interno tras su revisión.

### Reglas estadísticas

- Aprobado: nota numérica >= 5; suspenso: nota numérica < 5. Rango válido 0–10; el cero es una nota válida.
- Una celda vacía, un código administrativo o un dato inválido no cuenta como aprobado ni suspenso y no se incluye en medias. Conserva el valor bruto y su estado. `nc`, `CV` y otros códigos tienen significado configurable.
- La media global es la suma de las notas numéricas dividida entre su número, no la media simple de las medias individuales. La media individual y por materia usa las notas válidas de cada conjunto. La desviación típica es poblacional. El redondeo es solo visual.
- Las tasas de aprobado se calculan sobre notas numéricas válidas. Las proporciones de alumnado se calculan sobre alumnos presentes. Los recuentos de suspensos son los registrados; la cobertura incompleta es una dimensión adicional y puede solaparse con ellos. Un alumno sin todas sus notas no se clasifica como «aprueba todo» salvo que las restantes materias estén confirmadas como no cursadas/exentas/convalidadas.
- La cobertura utiliza las posiciones previstas menos los estados no cursada/exenta/convalidada configurados. Sin matrícula individual confirmada, es orientativa.
- La comparación descriptiva utiliza los conjuntos de cada evaluación. La comparación equivalente usa exclusivamente pares alumno-materia con notas numéricas válidas en ambos periodos. Recuperación: pasa de < 5 a >= 5. Nuevo suspenso: transición inversa. Persistente: ambas < 5. Tasa de recuperación: recuperaciones / suspensos previos con dato posterior comparable.
- Pendientes y cada categoría de ausencia se mantienen independientes. No se calcula absentismo sin denominador. La nota media importada se conserva de forma separada.

### Formato técnico del proyecto (para desarrolladores)

`format: "EvalReport"`, `schemaVersion: 1`. Contiene `metadata`, `students`, `subjects`, `evaluations`, `photos`, `tutorialRecords`, `academicSummaries`, `importMappings`, `settings`, `reportSettings` y `uiState`. Las evaluaciones tienen claves `1`, `2`, `3`, sus propias listas de alumnos y materias, y `records` indexados por identificadores. Cada registro contiene `grades` y `admin`; cada nota contiene `raw`, `value` (número o null) y `state`. Las fotos están codificadas en Base64 como JPEG, limitadas a 640 px de lado mayor. Los cálculos se rehacen al importar. Solo se admite el esquema 1 actualmente; futuras versiones deberán migrar explícitamente el formato. No almacena los binarios originales de Excel ni ZIP, sino sus datos necesarios para continuar.

### Privacidad y límites

La aplicación no requiere Internet. Los archivos personales permanecen en la memoria del navegador; solo se conserva localmente la preferencia del tema, no los datos personales. El archivo de proyecto y los PDF no están cifrados. No deben compartirse con personas no autorizadas. Base64 no protege las fotografías. La privacidad local no sustituye los procedimientos de protección de datos del centro.

Esta versión implementa los flujos principales, pero no todos los detalles opcionales de la especificación extensa. La configuración de informes generales por secciones y orientaciones mixtas, la edición de la paleta cromática, la migración de versiones futuras, la cancelación de exportaciones, los controles de acceso y una auditoría WCAG completa quedan pendientes. El PDF usa tipografía Helvetica/WinAnsi integrada; los nombres con caracteres fuera de esa codificación pueden necesitar transliteración en el PDF, aunque la interfaz y el JSON conservan Unicode. Las celdas vacías se conservan como ausentes; los estados administrativos se configuran por código. No se ha certificado compatibilidad con todos los formatos de exportación Excel posibles ni con todos los navegadores.

## Estructura

- `index.html`, `css/styles.css`: interfaz.
- `js/core.js`: modelo, normalización, estadísticas y comparativas.
- `js/importer.js`: lectura OOXML/ZIP, imágenes, exportación XLSX.
- `js/pdf.js`: generador PDF vectorial y plantillas.
- `js/app.js`: pantallas, controles, navegación y gestión de proyecto.
- `libs/jszip.min.js`: JSZip incluido localmente, con licencia adjunta.
- `examples/`: datos ficticios, tres Excel y un JSON listo para abrir.
- `tests/statistics.test.js`: pruebas automáticas sin dependencias; ejecutar `node tests/statistics.test.js`.

## Verificación realizada

- Prueba estadística de 3 alumnos/3 asignaturas con notas de 0 y ausentes: 7 notas válidas, 2 ausentes, 5 aprobados, 2 suspensos y media global 5,57.
- Importación del Excel de referencia: 30 alumnos, 11 materias, 322 notas válidas, 8 códigos no numéricos, 79 suspensos, media 6,57. Los datos reales no se incluyen en esta distribución.
- Prueba de interfaz en Chromium: importación, panel general, ficha, descarga PDF, guardado del proyecto, reapertura y comparativa de tres evaluaciones ficticias. PDF general de 24 páginas (puede variar por paginación) y PDF colectivo de 12 fichas panorámicas. 

### Novedades de 1.1

- Modo oscuro aplicado a la raíz del documento; superficies, formularios, mensajes, gráficos y cuadros adaptados. La única preferencia persistente fuera del proyecto es el tema visual, cuando el navegador permite almacenamiento local.
- Pantalla de bienvenida de cinco segundos, con el nombre de la aplicación y del autor.
- Acciones Abrir y Guardar; el formato de proyecto sigue siendo compatible con la versión 1.0.
- Retirada de los formularios tutoriales; los registros históricos permanecen en proyectos antiguos, pero no se visualizan ni exportan a las fichas.
- Fichas PDF individuales y colectivas sin estadísticas de grupo, ni textos editados o tutoriales; el resumen exportado se genera desde las notas individuales. Aviso antes de descargar un PDF con varios alumnos.

Pruebas: `node tests/statistics.test.js`; `python tests/browser-regression.py` (requiere Playwright, Chromium y PyMuPDF). El entorno de prueba carga los recursos como HTML integrado y simula únicamente el almacenamiento de la preferencia del tema porque bloquea la navegación a archivos locales y sitios de prueba. No se ha realizado una auditoría completa en Safari o Firefox.

### Novedades de 1.2

- Bienvenida con barra de progreso temporal sincronizada con los cinco segundos de presentación (no representa la carga efectiva de archivos).
- Botón de pantalla completa en Fichas individuales. Oculta menús, cabecera y filtros, y utiliza todo el espacio disponible. Si el navegador no permite pantalla completa nativa, se activa el modo de presentación mediante CSS.
- Navegación flotante: primer alumno, anterior, posición actual, siguiente y último. Atajos: ←, →, Inicio, Fin y Esc. Se mantiene el filtro y el orden activos; el alumno seleccionado se conserva al salir.
- Selector rápido de tema en la barra superior y durante la presentación, sincronizado con Configuración.
- Alineación uniforme de selectores y botones de cabecera, con adaptación a pantallas estrechas.
- Pruebas adicionales: `python tests/interface-regression.py` (Playwright y Chromium). Los documentos PDF y las reglas de cálculo de 1.1 permanecen sin cambios.

### Novedades de 1.3

- Descarga la plantilla Excel vacía desde Datos y archivos; elige el número de materias (10 por defecto). Conserva siete cabeceras administrativas, encabezados A1…An, formato y fila congelada. Puedes renombrar las materias y añadir alumnos.
- Icono vectorial integrado en la bienvenida y favicon.
- En Asignaturas, matriz Pearson con escala fija azul–neutro–naranja, valores y número de pares válidos; aviso orientativo si n < 10. Celdas no calculables se distinguen con trama. La matriz no forma parte del informe general actual.
- En pantalla completa, el primer panel permanece fijo durante el desplazamiento del área principal. Si no queda suficiente altura útil, se permite desplazar toda la ficha; en pantallas bajas se compacta primero.
- Distribución: ejecuta `./min.sh` para regenerar `dist/`; el favicon se copia mediante la regla existente. Publica exclusivamente `dist/`. No se distribuyen dependencias de compilación ni datos privados.


### Novedades de 1.4

- En las fichas individuales, la fotografía se amplía al pasar el ratón, hasta 2,5 veces su tamaño visible. La imagen flotante conserva sus proporciones, se mantiene dentro del área visible y funciona también en presentación. En dispositivos táctiles se activa mediante pulsación; con teclado, mediante Enter o Espacio y Escape para cerrar.
- El menú lateral incorpora «Acerca de…» y «Recomendar», incluso antes de importar un grupo.
- `about.md` es la fuente editable de la página de información. En servidor se lee el archivo de la misma ubicación; en modo local se utiliza una copia integrada en `index.html`. Después de editar el Markdown, ejecuta `./min.sh` para actualizar la copia integrada y el archivo público en `dist/`. No es necesario editar HTML o JavaScript. La versión autónoma se genera a partir de la distribución; una copia autónoma anterior no se actualiza automáticamente.
- Markdown se interpreta con Marked 4.0.19 local (licencia en `libs/Marked-LICENSE.md`); se deshabilitan HTML incrustado e imágenes Markdown y se reconstruye únicamente un conjunto permitido de elementos y enlaces HTTP/HTTPS.
- «Recomendar» abre una ventana modal que copia exclusivamente la URL oficial. Si el navegador no permite la copia automática, se selecciona el enlace para copiarlo manualmente.
- La ampliación no altera los informes PDF ni el esquema del archivo de proyecto. Se conserva `min.sh` y su gestión de visibilidad de `dist/` en macOS.

Pruebas: `node tests/statistics.test.js`, `python tests/browser-regression.py`, `python tests/interface-regression.py`, `python tests/v13-regression.py`, `python tests/v14-regression.py`. Las pruebas de navegador requieren Chromium, Playwright y, para las pruebas de PDF y fotografía ficticia, PyMuPDF y Pillow. Consulta `TESTS.md` para los resultados y límites de la validación.
