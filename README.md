# My Chess Academy

Aplicación web con **React, TypeScript y Vite** que consulta partidas públicas de Chess.com y las analiza con **Stockfish 19 Lite**, ejecutado como WebAssembly en un **Web Worker**. No necesita cuentas, base de datos ni un backend propio.

## Qué hace

- Busca hasta 10 partidas recientes del archivo público de un usuario de Chess.com.
- Importa hasta 10 partidas en PGN, pegadas o desde un archivo, y las analiza igual que las de Chess.com.
- Analiza las posiciones con Stockfish 19 Lite a profundidad 12, comparando MultiPV y evaluando la jugada realizada de forma independiente.
- Muestra precisión aproximada, pérdida media, imprecisiones, errores y errores graves.
- Incluye una revisión guiada con tablero, barra y gráfica de evaluación, línea principal, mejor jugada, navegación y explicación de cada error.
- Crea un informe agregado con patrones recurrentes, fase más vulnerable, color más sólido y evidencia clicable.
- Genera un plan semanal personalizado con prioridades, sesiones, objetivos medibles y progreso guardado localmente.
- Guarda sesiones de análisis y compara precisión, pérdida, errores, resultados y entrenamiento a lo largo del tiempo.
- Recuerda el último usuario, restaura sus análisis guardados y propone el próximo ejercicio al abrir la app.
- Permite jugar partidas locales contra Stockfish con varios niveles, pistas graduales opcionales, historial, deshacer y exportación PGN.
- Compara la posición anterior con la jugada realizada y propone un ejercicio concreto para entrenarla.
- Distingue mates forzados, piezas colgadas, jaques/ataques, capturas desaprovechadas, seguridad del rey, pérdidas de tiempo y coordinación.
- Informa el progreso por posición y partida sin bloquear la interfaz.
- Guarda hasta 60 análisis en `localStorage` durante 120 días para no repetirlos.
- Permite cancelar el análisis y borrar la caché local.
- No envía ni almacena credenciales; el motor se descarga desde el propio despliegue.

> Los porcentajes son una estimación didáctica basada en pérdida de centipeones. No representan las métricas privadas ni exactas de Chess.com.

## Requisitos

- Node.js 22 o posterior.
- npm 10 o posterior.
- Un navegador moderno con WebAssembly y Web Workers (Chrome, Edge, Firefox o Safari actual).
- Conexión a la API pública de Chess.com al consultar partidas.

## Instalación

```bash
git clone https://github.com/retr0zer07/My_Chess_Academy.git
cd My_Chess_Academy
npm install
```

El proyecto usa `scripts/copy-stockfish.mjs` para copiar solamente la variante `stockfish-19-lite-single` (`JS` + `WASM`, unos 1,7 MB) desde el paquete instalado a `public/stockfish`. Esto ocurre automáticamente antes de `npm run dev` y `npm run build`.

## Desarrollo

```bash
npm run dev
```

Abre la URL indicada por Vite. Introduce un nombre de usuario público de Chess.com y pulsa **Analizar partidas**.

No se necesitan cabeceras `Cross-Origin-Opener-Policy` ni `Cross-Origin-Embedder-Policy`: la variante elegida es monohilo y no depende de `SharedArrayBuffer`.

## Pruebas

```bash
npm test
```

Para modo continuo:

```bash
npm run test:watch
```

La suite cubre paginación y límite de partidas, errores de red/CORS, clasificación de pérdidas, perspectiva de evaluación, lectura UCI y generación de lecciones.

## Verificación y build de producción

```bash
npm run build
npm run preview
```

El build ejecuta primero TypeScript y genera `dist/`. El motor queda disponible como archivos estáticos junto al sitio.

## Despliegue

Esta aplicación es compatible con cualquier alojamiento de archivos estáticos.

### Netlify, Vercel o Cloudflare Pages

1. Conecta el repositorio.
2. Usa `npm ci` como instalación.
3. Usa `npm run build` como comando de build.
4. Publica el directorio `dist`.

El hosting debe servir `.wasm` con `application/wasm` y los archivos JavaScript con un MIME de JavaScript. Los proveedores anteriores lo hacen normalmente.

### GitHub Pages

El repositorio incluye `.github/workflows/deploy-pages.yml`. En **Settings → Pages → Build and deployment**, selecciona **GitHub Actions**. Cada push a `main` compilará la app y publicará `dist/` automáticamente.

Vite usa rutas relativas (`base: './'`), así que el despliegue funciona bajo la URL del repositorio. No configures la rama como fuente directa: Pages solo debe publicar el artefacto generado.

## CORS y red

El cliente intenta consultar directamente `https://api.chess.com/pub/`, sin proxy. Si Chess.com está accesible pero el navegador muestra `Failed to fetch` o un error CORS, un sitio estático no puede resolverlo desde JavaScript. Hace falta una de estas alternativas:

1. desplegar un **proxy pequeño** que solicite los dos endpoints de Chess.com y añada la política CORS del dominio web;
2. usar una **función serverless** o el endpoint del hosting que retransmita las respuestas;
3. desplegar un backend mínimo.

Un proxy para esta app solo debe permitir:

- `GET /pub/player/{usuario}/games/archives`
- `GET /pub/player/{usuario}/games/{año}/{mes}`

También debería aplicar `User-Agent` descriptivo, aceptar solo usuarios bien formados, limitar peticiones, respetar los códigos `429` y no aceptar URLs arbitrarias para evitar que sea un proxy abierto.

La UI distingue errores `404`, `429`, problemas HTTP, respuestas inválidas y fallos de red. Los fallos de red explican la posible restricción CORS y la necesidad del proxy.

## Arquitectura

```text
src/
  App.tsx                 UI y orquestación
  components/
    GameReview.tsx        tablero y revisión guiada
  lib/
    chessCom.ts           API pública y errores
    stockfish.ts          protocolo UCI sobre Web Worker
    analyze.ts            PGN, posiciones, métricas y resúmenes
    storage.ts            caché versionada en localStorage
    review.ts             explicación y conversión de jugadas UCI/SAN
scripts/
  copy-stockfish.mjs     copia los archivos estáticos del motor
```

## Limitaciones

- Solo se consultan partidas con PGN público; los datos privados o embargados no son accesibles.
- Para mantener tiempos razonables se analizan como máximo los primeros 180 semimovimientos de cada partida.
- La fuerza es la de la red ligera de Stockfish 19, monohilo y profundidad fija 12.
- La lista se limita a 12 archivos mensuales recientes; usuarios con muchas brechas mensuales pueden devolver menos partidas que las disponibles en años anteriores.
- `localStorage` es local a navegador/origen y puede ser limpiado por el usuario o el propio navegador.

## Licencias

- Stockfish y Stockfish.js: GPL-3.0.
- Chess.com es una marca de Chess.com; este proyecto no está afiliado a Chess.com.