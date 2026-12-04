# Plan de 60 días: qué se produce, cómo se publica y qué toca a un humano

Cierre del estado al 4 dic 2026 y el camino para tener 60 días de contenido con
las plantillas nuevas.

---

## 1. Regla de audio de Instagram (importante)

**La música de IG no se puede aplicar por API.** Meta sólo permite elegirla
dentro de la app, al publicar; el audio licenciado no viaja en el archivo. Por
eso:

| Qué | Automático | Humano |
|---|---|---|
| Voz y bed propio en el MP4 | sí | — |
| Canción de IG (jazz, piano, violín) | **no** | elegirla en la app al publicar |
| Programación de la pieza | sí (publicador local) | — |
| Subir la canción después de programada | **no** | abrir IG y asignarla |

En el manifiesto cada pieza lleva `igAudio` con el estilo sugerido
(`piano-jazz`, `jazz-suave`, `violin-cálido`). El portal debe mostrarlo como
**paso humano pendiente** hasta que se asigne.

Recomendación de estilo (nicho inmobiliario, público 35–60): jazz suave con
piano, sin batería marcada, 70–90 BPM. El violín funciona para las piezas de
lugar; evitarlo en las de documento.

## 2. Lo producido

| Pieza | Tipo de guion | Duración | Estado |
|---|---|---|---|
| 01 · Qué es un Título | narrativo | 23 s | **publicado** |
| 02 · A pasos del mar | narrativo | 24 s | **publicado** |
| M1 · Un derecho con calendario | cronología | 40 s | programado 8 dic |
| 10 · Mito / Dato | mito-dato | 21.6 s | programado 6 dic |
| 08 · Quién administra | pregunta directa | 28.3 s | programado 10 dic |
| **07 · Cuatro niveles** | dos caminos | 34.5 s | programado 22 dic |
| **09 · Temporada** | lugar | 31.4 s | programado 24 dic |
| **11 · Cierre de año** | cronología | 31.1 s | programado 27 dic |
| **C2 · Cómo se lee un Título** | carrusel editorial | — | programado 12 dic |
| **C3 · El año completo** | carrusel editorial | — | programado 19 dic |
| **C4 · Cuatro niveles** | carrusel minimal | — | programado 26 dic |
| **C5 · El plano** | carrusel ficha | — | programado 2 ene |
| **12 · Cómo se lee un contrato** | documento | 29.9 s | programado 29 dic |
| **13 · ¿Es una renta?** | pregunta | 30.1 s | programado 31 dic |
| **14 · El plano** | plano | 29.9 s | programado 3 ene |
| **15 · La escala** | dos caminos | 29.9 s | programado 5 ene |
| **16 · Quién responde** | prueba | 29.9 s | programado 7 ene |
| **17 · La operación** | cronología | 29.9 s | programado 10 ene |
| **18 · El mito del vacío** | mito / dato | 28.0 s | programado 12 ene |
| **19 · La salida** | pregunta | 29.9 s | programado 14 ene |
| Historias 01–05 | ancla visual | 10–14 s | programadas 5–13 dic |
| **Historias SV-01..12** | video 9:16, 12 s | — | 14–25 dic |
| Historias SER | slides de los carruseles | PNG 9:16 | 26 dic–9 ene |

## 3. Tandas hasta 60 días

Cada tanda se produce sin voz primero sólo si el lenguaje visual es nuevo; ya
validado el kit, se produce directo con voz.

| Tanda | Piezas | Tipos de guion | Fechas |
|---|---|---|---|
| **B** ✅ | 08, 10, M1 | pregunta, mito/dato, cronología | 6–10 dic |
| **C** ✅ | 07 Cuatro niveles · 09 Temporada · 11 Cierre de año | dos caminos, lugar, cronología | 22–27 dic |
| **D** ✅ | 12 Contrato · 13 ¿Es una renta? | documento, pregunta | 29–31 dic |
| **E** ✅ | 14 Plano · 15 Escala · 16 Quién responde | plano, dos caminos, prueba | 3–7 ene |
| **F** ✅ | 17 Operación · 18 Mito del vacío · 19 Salida | cronología, mito, pregunta | 10–14 ene |

Regla: **dos piezas seguidas no comparten tipo de guion**.

## 4. Qué falta para que el portal lo haga solo

1. Tabla `content_publications` (hoy `schedule.json` local).
2. Campo `ig_audio` por pieza + checklist humano en la UI.
3. Worker de publicación con token del tenant.
4. Botón “marcar audio asignado” para no publicar sin él.
5. Carruseles: el publicador local ya crea los contenedores hijos y el padre
   (`media_type=CAROUSEL`), y publica historias con imagen (`STORIES`). Falta
   ejecutarlo contra Meta en la primera fecha real.

## 5. Ritmo de publicación

- Reels: máximo 3 por semana (mar/jue/dom 20:00).
- Historias: cada 48 h hasta tener 30 piezas, luego diarias.
- Un macro al mes.

## 6. Criterio de aprobación por tanda

1. ¿La pieza tiene al menos un objeto en movimiento?
2. ¿El tipo de guion es distinto al de la pieza anterior?
3. ¿El cierre pide lo mismo que responde el DM?
4. ¿Tiene audio de IG asignado (o está marcado como pendiente)?
5. **¿Algún chip, etiqueta o badge se encima con el subtítulo?** (ver regla 6.1)

### 6.1 Regla de zona del subtítulo

En el kit del estudio la banda del subtítulo ocupa **316–532 px**. Dentro de
esos píxeles no se dibuja nada más: ni chips, ni etiquetas de tipo, ni badges.

Los elementos de contexto (pregunta guía, etiqueta MITO/DATO, serie) van con
`TitleChip`, que los coloca a 206 px, siempre **por encima** del texto.

Origen del defecto: la etiqueta de la 08 estaba a 430 px y el subtítulo de tres
líneas la tapaba. Corregido en la 08 y en la 10 el 4 dic 2026.
