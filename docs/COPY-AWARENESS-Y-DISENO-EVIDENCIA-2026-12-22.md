# Propuesta de Copy (Eugene Schwartz) y Diseño visual — para aprobar antes de producir

Estado: implementado localmente el 2026-12-22 (pendiente commit/push/deploy): `copy-brief.ts` + briefs R01–R04 en `publish_config`, y template `PandoraEvidenceOS` con demo `out/pandoras/evidence-demo.mp4`.

## 1. Copywriting: 5 niveles de conciencia

### Qué vamos a ADICIONAR

1. **Campo `awareness_level` (1–5)** por pieza en Content Studio/calendario:
   - 1 · No ve el problema
   - 2 · Siente el problema
   - 3 · Busca solución
   - 4 · Te compara
   - 5 · Listo para comprar
2. **Brief obligatorio por pieza** (aunque sea corto):
   - nivel de conciencia y temperatura (frío/templado/caliente);
   - audiencia y contexto;
   - una sola tesis/claim respaldado;
   - hook de 3 s;
   - prueba/evidencia verificable;
   - objeción principal;
   - CTA único + landing;
   - métrica objetivo: Hook rate (frío), CTR (templado), conversión (caliente);
   - siguiente paso de retargeting.
3. **Etiquetas de medición**: `utm_content` / `series` deben permitir separar por nivel; agregar `awareness_level` al reporte semanal y a `content_metrics`/`x_metrics` como dimensión derivada de la pieza (sin tabla paralela).
4. **Escalera de retargeting**:
   - Nivel 1–2 → contenido de problema/contraste.
   - Nivel 3 → mecanismo/explicación.
   - Nivel 4 → prueba, proceso, comparación honesta.
   - Nivel 5 → oferta/landing con menos pasos.
5. **Storytelling obligatorio**: dolor → tensión → mecanismo → evidencia/límite → CTA. No usar historias inventadas; usar hechos verificados y casos permitidos.

### Qué vamos a MODIFICAR

- Los hooks actuales dejarán de elegirse sólo por intuición: cada uno se etiqueta por nivel y se mide con su métrica.
- Evitar repetir el mismo bloque de bullets en X y LinkedIn: misma tesis, distinto ángulo/evidencia/formato.
- Separar en el calendario las piezas de “frío” (mayoría del presupuesto) de las de “listo para comprar” (menos piezas, CTA directo).

### Matriz de triangulación por canal (misma verdad, distinto ángulo)

| Canal | Ángulo | Prueba | Métrica |
|---|---|---|---|
| IG Reel | tensión visual / contraste | escena + una idea | Hook rate / retención |
| X | tesis corta o hilo | dato o mecanismo | impresiones / CTR |
| LinkedIn página | argumento institucional | caso/proceso/evidencia | CTR / leads |
| LinkedIn founder | build-in-public | aprendizaje real | comentarios / leads |
| HN | writeup técnico | medición reproducible | respuesta técnica |

## 2. Diseño visual: template `PandoraEvidenceOS` (propuesta)

### Qué ADICIONAR

Nuevo template en ReelsStudio orientado a evidencia/proceso, inspirado en el lenguaje visual del video de referencia:

- Fondo `#09090b` / `#0b1020` con gradiente sutil y grid.
- Acentos: menta `#10b981`, cian `#38bdf8`, violeta `#8b5cf6`; tipografía grande, bold, kinetic.
- Escenas:
  1. **Hook** (0–3 s): frase de 3–5 palabras + badge de paso.
  2. **Problema/contraste**: dos tarjetas lado a lado (sin nombres de competidores).
  3. **Mecanismo**: tarjeta UI/diagrama real de Pandora's (Hermes/Growth/RWA), sin datos inventados.
  4. **Evidencia/límite**: checklist o mini-tabla con fuentes/reglas reales.
  5. **CTA**: landing y keyword/caption.
- Badges numéricos de paso (“Paso 1”, “Paso 2”), etiquetas de proceso y transiciones rápidas.
- Safe zones Instagram 9:16 y subtítulos legibles.

### Qué MODIFICAR

- Reutilizar tokens de diseño de `PandoraBlueprintCards` / `PandoraDrawerCards` para no duplicar sistema.
- No usar métricas, logos de competidores ni capturas falsas; si se muestra una comparación, debe ser conceptual y verificable.

### Qué REEMPLAZAR

- Sustituir el lenguaje de “teardown de competidor” por “**evidencia de problema → cómo lo resolvemos**”.
- Reemplazar cualquier mockup con cifras inventadas por diagramas de flujo, estados y ejemplos del proceso real.

## 3. “Reel de prueba / borrador” (Trial Reel)

- **No automatizable con la Content Publishing API actual del proyecto**; `publisher.ts` sólo publica REELS/STORIES/CAROUSEL normales.
- Propuesta: piloto **manual** en Content Studio con dos variantes diferenciadas (hook/portada/ángulo), medir alcance a no seguidores vs seguidores y no prometer “2x”.
- Si Meta expone Trial Reels en API, se integra como parámetro opcional con feature flag; no ahora.

## 4. Decisión pendiente

- Aprobar o ajustar: campos de awareness/brief, matriz de triangulación, template `PandoraEvidenceOS`.
- Después de aprobar, se implementa y recién entonces se retoma el contenido pendiente (stories, variantes, FB reels, lanzamientos vencidos).
