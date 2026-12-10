# Humanizador global · qué hace, dónde está cableado y qué no promete

> **Estado:** `IMPLEMENTED + WIRED` en las superficies de la tabla §2. Telegram
> (bot de tenant) y Discord siguen fuera.
> **Fuente de verdad:** `apps/dashboard/src/lib/content/humanizer-gate.ts` y
> `apps/dashboard/src/lib/content/humanize.ts`. Este documento **copia** el
> comportamiento; si discrepa del código, manda el código.
> Fecha: 10 dic 2026 · Ámbito: todos los emisores y generadores de copy del
> dashboard (outreach, email, X, Instagram, plantillas de mensajes).

---

## 1. Qué hace

Una sola puerta para todo texto que va a salir:

```text
texto
  → 1. lista de términos prohibidos   (si hay un hit: throw, no se envía)
  → 2. humanize()                      invisibles, tipografía, léxico de relleno
  → 3. scoreHuman()                    cinco checks, 0–100
  → 4. veredicto contra el umbral      PASS | REVIEW
```

Tres invariantes:

1. **La calidad no bloquea.** Un texto por debajo del umbral se devuelve
   humanizado con `verdict: "REVIEW"`; quien llama decide si lo manda a revisión,
   lo descarta o lo publica. Un generador no se queda sin texto por un score.
2. **El contenido sí bloquea.** Un término prohibido lanza
   `HumanizerBlockedError` (código `HUMANIZER_FORBIDDEN_TERMS`) con la lista de
   términos encontrados. Es la única excepción.
3. **Nada de reescritura de datos.** El humanizador no recorre tablas: sólo
   procesa el texto que cada emisor le entrega. Lo ya publicado no se toca.

### 1.1 API

```ts
import { applyHumanizer, humanizerStamp } from "@/lib/content/humanizer-gate";

const result = applyHumanizer(text, {
  org: "snarai",
  surface: "x",          // superficie declarada, va al log y al payload
  minScore: 60,          // opcional; default 60
  banned: ["fideicomiso"], // opcional; default FORBIDDEN_COPY_TERMS
});

result.text;      // texto limpio
result.score;     // 0–100
result.verdict;   // "PASS" | "REVIEW" (contra minScore)
result.changes;   // qué cambió: invisibles, tipografía, léxico, estructuras
result.changed;   // boolean
result.weakest;   // { check, score, detail } del check más débil
humanizerStamp(result); // { score, verdict, surface, minScore, weakest }
```

`applyHumanizer` es **puro**: no lee base de datos. El umbral del tenant se
resuelve aparte, una vez por corrida, con `resolveHumanizerPolicy(org)`.

---

## 2. Dónde está cableado

| Superficie | Archivo | Qué se procesa | Veredicto / efecto | Evidencia | Estado |
| --- | --- | --- | --- | --- | --- |
| Propuesta de outreach | `lib/outreach/composer.ts` | cuerpo completo (no el asunto: es copy fijo de la matriz) | `REVIEW` no rompe; término prohibido → `FORBIDDEN_TERMS` y la propuesta no se crea | `payload.humanizer` + evento `HUMANIZER_SCORE` si el correo tiene lead | `IMPLEMENTED + WIRED` |
| Secuencia de email | `lib/email/sequence-runner.ts` | asunto y cuerpo ya resueltos | score bajo envía igual; término prohibido → `email_sends.status = 'FAILED'` con el motivo | línea de log, tag `humanizer` del proveedor y evento si hay lead | `IMPLEMENTED + WIRED` |
| Posts de X | `lib/content/draft-generator.ts` | borrador del modelo | score bajo no entra a la cola si < 55; entre 55 y el umbral entra como `REVIEW` | `DraftSummary.drafts[].score/verdict` + log | `IMPLEMENTED + WIRED` |
| Captions de Instagram | `api/v1/admin/content/seed/route.ts` | caption que llega en el payload | término prohibido → HTTP 422; región incoherente → HTTP 422 | resumen `humanizer` de la respuesta + log | `IMPLEMENTED + WIRED` (sólo lo que entra; no reescribe filas ya cargadas) |
| Plantillas de mensajes | `lib/growth/messages.ts` (`renderMessage`) | mensaje ya renderizado (WhatsApp/Telegram) | score bajo no cambia el flujo; término prohibido lanza | log `[humanizer]` | `IMPLEMENTED + WIRED` |
| Bot de Telegram del tenant | `lib/telegram/tenant-bot.ts` | textos propios (`telegramWelcome`, `telegramDelivered`…) | — | — | `NOT WIRED` (superficie pendiente) |
| Discord | `lib/community/discord.ts` | sólo valida el enlace; no redacta | — | — | `NOT WIRED` (no hay copy que medir) |

El detalle de la matriz aplicada a X/Instagram (idioma, región, ángulo, cierre y
`regionConflicts`) vive en `docs/COPY-ADAPTADO.md` §7.

---

## 3. Umbral por tenant y herencia

Fuente de verdad:

```json
{
  "tenantRuntimeConfig": {
    "humanizer": { "minScore": 60 }
  }
}
```

- **Default de la casa:** `60` (`DEFAULT_HUMANIZER_MIN_SCORE`).
- **Rango válido:** 0–100. Se redondea y se recorta; un valor fuera de rango no
  se acepta tal cual.
- **Configuración ausente:** se usa 60 y se reporta `source: "default"`.
- **Valor inválido** (`"alto"`, `120`, `null`): se usa 60, se marca `default` y se
  deja una línea de error. No se hereda el valor de otro tenant.
- **Fallo de lectura de `projects`:** se usa 60 y se reporta; nunca se inventa una
  configuración.
- **Herencia:** no hay cascada entre tenants. Cada organización resuelve su
  propio umbral; un tenant sin bloque usa el de la casa. El cron de outreach y el
  runner de email lo resuelven **una vez por corrida**, no por mensaje.

Dos veredictos distintos, a propósito:

| Verdict | Quién lo calcula | Umbral |
| --- | --- | --- |
| `PASS` / `REVIEW` | `applyHumanizer` | `minScore` del tenant (default 60) |
| `PASS` / `REVIEW` / `FLAGGED` | `scoreHuman` | fijo: PASS ≥ 70 y ningún check < 55; REVIEW ≥ 50 |

El generador de X usa además un **piso de cola** de 55: por debajo no entra; entre
55 y el umbral entra marcado `REVIEW`. Es una decisión del generador, no de la
puerta.

---

## 4. Qué mide el score (y qué no promete)

`scoreHuman` calcula cinco checks locales, 0–100 (100 = más humano):

| Check | Qué mide |
| --- | --- |
| `BURSTINESS` | variación de longitud entre frases (la máquina escribe parejo) |
| `SPECIFICITY` | números, porcentajes, nombres propios por 100 palabras |
| `SLOP DENSITY` | densidad del léxico de relleno (`SLOP_LEXICON`) |
| `FINGERPRINT` | invisibles, em dash, comillas curvas, elipsis, espacios duros |
| `VOICE` | contracciones, pronombres personales, señales estructurales; en español, coherencia tú/usted y muletillas |

`overall = 60 % media + 40 % check más débil` (el más débil arrastra).

**Señales de español MX (nuevas).** `VOICE` ya no se calibra sólo con
contracciones inglesas: cuando el texto tiene densidad suficiente de español mide

- coherencia de trato (todo tú o todo usted; mezclar resta),
- muletillas de habla (`o sea`, `la verdad`, `en realidad`, `básicamente`…),
- frases de folleto (`en el mundo de`, `sumérgete`, `descubre cómo`, `no solo… sino`).

**Lo que NO promete:**

- **No es un detector de IA.** No dice si escribió un modelo; mide señales de
  forma. Un texto humano puede quedar en `REVIEW` y uno generado puede pasar.
- **No garantiza calidad, veracidad ni adecuación comercial.** No sustituye la
  aprobación humana ni la revisión legal.
- **No conoce el contexto.** Un texto corto (menos de 25 palabras) devuelve 50 en
  los checks que necesitan muestra: «demasiado corto para juzgar» no es una nota.
- **No entiende todas las lenguas.** El español se detecta por marcadores; otros
  idiomas caen en el cálculo inglés.
- **Penaliza la ausencia de cifras.** `SPECIFICITY` sube con números y nombres
  propios. El copy de S'Narai prohíbe cifras del activo a propósito: por diseño,
  una pieza correcta puede sacar `SPECIFICITY` bajo. Es una tensión conocida, no
  un defecto del copy.
- **No reescribe hechos.** `humanize` sólo limpia forma (invisibles, tipografía,
  léxico de relleno); no arregla una afirmación floja ni una estructura repetida.
  Las señales estructurales se **reportan** en `changes.structures`.

---

## 5. Medición del corpus real (10 dic 2026)

Comando (desde `apps/dashboard`, con `DATABASE_URL`):

```bash
bun run scripts/score-copy-corpus.ts
```

Mide el copy **tal como está**, sin humanizar y sin escribir en base. Corpus:
78 `x_posts`, 17 pasos de email (`narai_base` + `pandoras_saas`), las 72 celdas de
`COPY_MATRIX` y los 5 mensajes base del documento de primer contacto.

### 5.1 Totales

| Corpus | n | media | mínimo | máximo | PASS | REVIEW | FLAGGED |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `x_posts` | 78 | 55.4 | 30.0 | 68.0 | 0 | 58 | 20 |
| Email (`narai_base` + `pandoras_saas`) | 17 | 46.9 | 30.8 | 75.2 | 2 | 3 | 12 |
| Matriz de outreach (72 celdas) | 72 | 67.2 | 59.4 | 87.1 | 12 | 60 | 0 |
| Documento de primer contacto | 5 | 79.8 | 68.1 | 85.1 | 4 | 1 | 0 |
| **Todo el corpus** | **172** | **60.2** | **30.0** | **87.1** | **18** | **122** | **32** |

### 5.2 Los 10 peores del corpus

| # | Corpus | id | score | Veredicto | Check más débil | Motivo |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `x_posts` | `pandoras/X14` | 30.0 | FLAGGED | FINGERPRINT (0) | 2 comillas curvas; 0 em dash |
| 2 | `email:narai_base` | `narai_12_llamada` | 30.8 | FLAGGED | SPECIFICITY (0) | 0 marcas concretas |
| 3 | `x_posts` | `pandoras/tanda-c-02-dinero-quieto` | 33.0 | FLAGGED | SPECIFICITY (0) | 0 marcas concretas |
| 4 | `email:pandoras_saas` | `saas_01_operador` | 34.4 | FLAGGED | SPECIFICITY (0) | 0 marcas concretas |
| 5 | `x_posts` | `pandoras/tanda-c-post-14` | 34.6 | FLAGGED | SPECIFICITY (0) | 0 marcas concretas |
| 6 | `x_posts` | `pandoras/x-manual-09-mito-no-lo-usas` | 34.9 | FLAGGED | SPECIFICITY (0) | 0 marcas concretas |
| 7 | `x_posts` | `pandoras/tanda-c-04-comparar` | 34.9 | FLAGGED | SPECIFICITY (0) | 0 marcas concretas |
| 8 | `x_posts` | `pandoras/tanda-c-post-01` | 34.9 | FLAGGED | SPECIFICITY (0) | 0 marcas concretas |
| 9 | `x_posts` | `pandoras/tanda-c-post-06` | 34.9 | FLAGGED | SPECIFICITY (0) | 0 marcas concretas |
| 10 | `x_posts` | `pandoras/tanda-c-post-07` | 34.9 | FLAGGED | SPECIFICITY (0) | 0 marcas concretas |

### 5.3 Efecto de humanizar el mismo corpus (sin escribir en base)

| Corpus | media antes | media después | PASS antes | PASS después |
| --- | --- | --- | --- | --- |
| `x_posts` | 55.4 | 55.8 | 0 | 0 |
| Email `narai_base` | 50.4 | 51.4 | 2 | 2 |
| Email `pandoras_saas` | 38.5 | 38.5 | 0 | 0 |
| Matriz de outreach | 67.2 | 71.8 | 12 | 24 |
| Documento de primer contacto | 79.8 | 79.8 | 4 | 4 |

### 5.4 Lectura

1. **El copy no está «sucio»: está poco específico.** El check que más hunde al
   corpus es `SPECIFICITY` (0 marcas concretas), no el relleno. Humanizar sube la
   matriz (+4.6 y duplica los PASS) porque limpia tipografía y relleno, pero no
   mueve X ni email: ahí falta dato, no limpieza.
2. **Los FLAGGED de `x_posts` son de forma, no de sustancia.** 20 de 78 caen por
   comillas curvas o em dash; el resto por falta de números/nombres. Una pieza
   corta no tiene espacio para tres marcas concretas, y el check no distingue.
3. **La matriz es el corpus más sano.** Ninguna celda FLAGGED; 24 PASS después de
   humanizar. Tiene región, hecho de fuente y cierre: lo que le falta a un post.
4. **El documento de primer contacto es el mejor copy que tenemos** (media 79.8, 4
   de 5 PASS). El mensaje de `MX_FAMILY` queda en REVIEW por especificidad (2.7
   marcas por 100 palabras), no por relleno.

**Respuesta a la pregunta:** el copy **no sale tal cual**; necesita más
concreción (nombres, fechas, una cifra permitida del propio destinatario) en X y
en email. El humanizador **no reescribe el corpus**: aplica desde la siguiente
tanda a lo que se genere o se cargue, y en la matriz ya mejora el score. No se
tocan textos ya publicados.

---

## 6. Evidencia de esta entrega

| Afirmación | Evidencia | Sello | Estado |
| --- | --- | --- | --- |
| La puerta no bloquea por calidad | `bun x vitest run src/lib/content` → `un texto de relleno queda en REVIEW y devuelve el texto humanizado` | [NUEVO] | Verificado |
| La puerta bloquea términos prohibidos | mismo comando → `lanza con la lista de términos encontrados y no devuelve texto` | [NUEVO] | Verificado |
| Español MX: trato coherente > mezclado | mismo comando → `el trato coherente (tú) puntúa más que el trato mezclado` | [NUEVO] | Verificado |
| Frases de folleto se limpian | mismo comando → `Sumérgete en el mundo de…` → `Entra en…` | [NUEVO] | Verificado |
| Outreach y email siguen en verde con la puerta | `bun x vitest run src/lib/outreach src/lib/content src/lib/email src/lib/growth src/lib/prospecting` → 15 archivos, 217 passed, 4 skipped | [NUEVO] | Verificado |
| País/estado se guardan al insertar | `nexus_prospects.country/state` + `runner.ts` (`candidate.country/state`) + `0114_prospects_geo.sql` | [NUEVO] | `IMPLEMENTED + WIRED` |
| Filas existentes con país | `psql`: `count(country)=0` de 42; `raw` no contenía la clave. Quedan nulas, no se inventan | [INSPECCIÓN] | Verificado |
| Matriz aplicada a X/Instagram | `socialCopy` + `regionConflicts` en `draft-generator.ts` y `content/seed` | [NUEVO] | `IMPLEMENTED + WIRED` |
| Telegram (bot de tenant) y Discord | §2: sin puerta | — | `NOT WIRED` |

---

## 7. Límites conocidos

- **El asunto del outreach no se humaniza.** Es copy fijo de la matriz y el test
  de composición lo compara literal; el cuerpo sí pasa por la puerta. Si se
  quisiera humanizar, habría que aceptar que la raya del asunto se vuelva coma.
- **El score no distingue «breve» de «vacío».** Un post de 15 palabras devuelve
  50 en los checks que piden muestra; el veredicto global puede parecer mejor o
  peor de lo que es.
- **La lista de términos es por llamador.** Outreach usa
  `FORBIDDEN_COPY_TERMS`; el generador de X usa `FORBIDDEN_TERMS` del banco de
  temas. Un término nuevo hay que declararlo en su lista; no hay una lista
  universal.
- **`marketing_lead_events` exige lead.** Si el correo no tiene lead, el score
  queda sólo en el log del proceso (`[humanizer] …`), no en base.
- **La puerta no mide el canal.** Un mismo texto puntúa igual en email que en X;
  el `surface` se registra, no cambia el cálculo.
