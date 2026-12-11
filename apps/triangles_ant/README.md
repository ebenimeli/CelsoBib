# Triangle Game — actualización

## Instalación

Copiar `index.html`, `styles.css`, `rules.js` y `script.js` al mismo directorio del servidor web. No necesita instalación de paquetes, backend ni servicios externos. La interfaz se mantiene en inglés.

## Reglas y modalidades

- Player vs player / Player vs computer, con o sin relojes independientes.
- Cada triángulo cerrado suma un punto y concede un turno adicional, como en la versión anterior. Si una jugada cierra varios triángulos, suma todos ellos. Se contabilizan los ciclos no colineales de tres lados, incluidos los que contienen otros puntos, siguiendo el criterio original.
- Los segmentos no pueden cruzarse, solaparse, duplicarse ni atravesar otro punto; sí pueden compartir extremos. Una jugada inválida no consume el turno.
- La partida termina cuando no quedan conexiones válidas o cuando ambos relojes se agotan. Si se agota un reloj, el otro jugador continúa solo. Gana quien tenga más puntos; con igualdad hay empate.
- Se conserva el comienzo del reloj al seleccionar el primer punto. En modo contra máquina, el humano juega en azul y empieza.
- Restart conserva tablero y configuración; New game usa los controles superiores para crear un tablero; Play again conserva configuración y genera otro tablero. Change settings permite regresar al diálogo de configuración.

## Implementación

- `rules.js`: geometría sobre coordenadas normalizadas, registro de conexiones legales, cálculo de triángulos y heurística de la máquina. Tras cada movimiento se eliminan del conjunto de candidatos las conexiones incompatibles.
- `script.js`: estado, turnos, temporizadores, interacción, renderizado y planificación de la máquina. Las evaluaciones de candidatos se dividen en bloques breves; los reinicios y las expiraciones cancelan las tareas pendientes.
- `index.html` y `styles.css`: selector, diálogo inicial, estados de reloj, marcador y resultados.

La máquina prioriza la cantidad de triángulos cerrados inmediatamente. Si conserva el turno, favorece oportunidades de captura posteriores; cuando cede el turno, minimiza primero la máxima captura inmediata del rival y después la suma de oportunidades. Desempata aleatoriamente. Es una heurística de una jugada posterior, no un algoritmo que garantice juego óptimo. No se impone un máximo nuevo de puntos, pero los tableros muy grandes requieren más tiempo y memoria.

## Comprobaciones realizadas

- Node.js: sintaxis, geometría (cruces, superposición, extremos comunes, puntos intermedios), duplicados, captura ofensiva y decisión defensiva; 50 partidas aleatorias completas con contraste de las conexiones y predicciones de la heurística.
- Chromium automatizado: diálogo inicial, jugadas humanas, turno y bloqueo de interacción de la máquina, reinicio durante su turno, captura múltiple, empate, victoria por puntuación, cambio de turno por expiración, juego en solitario de cada participante, doble expiración y fin por ausencia de líneas válidas.
- Dimensiones comprobadas: 1280×800, 768×1024, 390×844, 320×568 y 844×390. Sin excepciones JavaScript en las pruebas.
- El entorno de pruebas bloqueaba la navegación a archivos/servidor local, por lo que se cargó en Chromium el HTML con el contenido de sus CSS y JavaScript incorporado para las pruebas. No se verificó un despliegue en un servidor externo ni dispositivos físicos/Safari/Firefox.
