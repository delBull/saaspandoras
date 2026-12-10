# Prospección resiliente

> Estado del documento: **implementado y cableado** en el worker de prospección
> (`apps/dashboard/src/lib/prospecting/`). La última sección (herencia a
> tenants) es **especificación**, no implementación.

## 1. El problema medido

El job `8971c582-6c9b-42f8-ae55-2b41b7b2a04c` (*Village · family offices MX y
agendas de conferencias*) corrió una vez, terminó `DONE` y dejó la bandeja vacía.
La corrida era indistinguible de una sana: mismo estado, sin error, sin aviso.

Causas concretas, verificadas contra la base y los colectores:

| Causa | Evidencia |
| --- | --- |
| `keywords` sembradas (*family office, capital privado, private equity, hotel investment, director, head of acquisitions*) | `adv` exige coincidencia de palabra en el bloque de la firma y `sec` arma la consulta FTS con ellas: con 6 términos, la intersección es vacía |
| Consulta en forma de frase completa (`family office Mexico hotel investment conference agendas`) | Con `keywords` vacías, `adv` exige **todos** los tokens y `sec` busca la frase entrecomillada: ambos devuelven 0 por diseño |
| `targetUrls` = homepages de conferencia (`alisconference.com/`, `ihif.com/`, `meetthemoney.com/`) | Homepages no tienen listas de personas; además `meetthemoney.com` ya no existe (301 a `jeffer.com`) |
| `minConfidence 45` | La extracción por reglas sobre una lista de ponentes puntúa 35: todo lo real quedaba fuera |
| Un candidato por página | `directory` empujaba el texto completo de la página y el extractor devuelve **una** persona: una lista de 120 ponentes rendía 1 prospecto |

## 2. Qué hace el sistema solo

### Configuración con la que quedó el job `8971c582`

| Campo | Antes | Ahora | Motivo |
| --- | --- | --- | --- |
| `keywords` | 6 términos | `[]` | no filtrar por palabra en `adv`/`sec` |
| `spec.rules.minConfidence` / `min_confidence` | 45 | 35 | el umbral descartaba ponentes reales (puntúan 35) |
| `spec.query` | *family office Mexico hotel investment conference agendas* | *hotel investment* | ambos colectores tratan la consulta como frase literal: una oración garantiza 0 resultados |
| `targetUrls` | 3 homepages | `alisconference.com/program`, `ihifamericas.com/…/nyu-ihif-speakers`, `ihifasia.com/…/speakers` | páginas de ponentes verificadas (200 + nombres + `robots.txt` permite) |
| `maxItemsPerSource` | 15 | 8 | deja presupuesto para las tres fuentes en 40 s |

`https://www.meetthemoney.com/` se **quitó**: ya no existe como conferencia
(301 a `jeffer.com/global-hospitality-group.html`, una página de despacho, sin
lista de personas).

Todo esto vive en `apps/dashboard/src/lib/prospecting/health.ts` y se ejecuta al
final de **cada** corrida, desde `runProspectJob` (cron y botón "Ejecutar").

1. **Registra la salud por fuente.** Cada fuente queda `ok`, `warning` o
   `error` con su detalle literal (`HTTP 403`, `robots.txt prohíbe…`, `timeout`,
   `la fuente respondió pero no devolvió candidatos`). Se guarda en
   `nexus_prospect_jobs.stats.health` — columnas existentes, **sin tabla nueva**.
2. **Diagnostica.** `diagnose()` traduce la corrida a una causa probable y una
   acción concreta (§3).
3. **Auto-ajusta, acotado.** Si la corrida devuelve **cero candidatos con
   fuentes sanas**, la siguiente corre con `minConfidence − 5`, con piso **25**.
   El cambio se persiste en `min_confidence` **y** en `spec.rules.minConfidence`
   (la columna manda en la corrida, el spec mantiene la UI coherente) y queda
   registrado en `stats.health.tuned`. Si hubo candidatos, **no** se toca nada:
   el problema serían los filtros del operador, no la fuente.
4. **Declara el fallo.** Tres corridas improductivas seguidas (`ZERO` o `ERROR`)
   dejan el job en `FAILED` y escriben `last_error` con causa + acción.
5. **Avisa por Telegram** (`notifyTeamTelegram`): 0 resultados, el tercer fallo
   seguido y la primera corrida exitosa después de fallos. Nunca lanza: el
   evento ya ocurrió y el registro en base es la fuente de verdad.

Clasificación del resultado de una corrida: `OK` (insertó), `DUPLICATE` (todo
ya estaba en la bandeja: el job funciona, no es un fallo), `ZERO` (nada
utilizable) y `ERROR` (todas las fuentes fallaron).

Además, dos cambios de recolección que atacan la causa raíz del cero:

- **`sources/speakers.ts`**: segmentación de listas de personas. Un tramo por
  persona, con el texto literal de la fuente (nombre / cargo / empresa). Sólo
  se emite si hay nombre seguido de cargo reconocible; nada se reconstruye.
- **Regla dura del directorio**: un candidato de `directory` sin persona
  identificada se descarta con motivo visible (`directorio sin persona
  identificada`). Una URL no es un prospecto.
- **Orden de fuentes**: `corporate → directory → adv → sec → press → search`.
  Las URLs que el operador señaló van antes que los feeds masivos, que compiten
  por el mismo presupuesto de 40 s.

## 3. Diagnóstico: código → causa → acción

| Código | Cuándo | Acción que propone |
| --- | --- | --- |
| `SOURCE_FORBIDDEN` | 401/403 en las fuentes | cambiar a página pública permitida o pedir acceso; no se insiste |
| `ROBOTS_BLOCKED` | `robots.txt` prohíbe la ruta | cambiar de URL; el colector no fuerza robots |
| `TIMEOUT` | todas las fuentes agotan el presupuesto | bajar `maxItemsPerSource` o las URLs |
| `BUDGET_EXHAUSTED` | el tiempo se agotó a mitad de corrida | reducir volumen y reintentar |
| `PROVIDER_NOT_CONFIGURED` | falta una variable de proveedor (`ADV_FEED_URL`) | configurarla antes de reintentar |
| `ZERO_MATCHES` | fuentes sanas, cero candidatos | revisar términos; si hay `keywords`, quitarlas |
| `NO_TARGETS` | `directory` sin `targetUrls` | agregar páginas de ponentes verificadas |
| `FILTERS_TOO_STRICT` | hubo candidatos y ninguno pasó la confianza | bajar el umbral o exigir menos evidencia |
| `ALREADY_SEEN` | todo ya estaba (dedupe) | ampliar targets; no es un fallo |
| `SOURCE_ERROR` | fallas mixtas sin causa dominante | revisar el detalle por fuente |
| `OK` | insertó prospectos | nada: la bandeja espera revisión humana |

## 4. Límites del auto-ajuste (por qué no es "bajar todo hasta que entre")

- Sólo se mueve `minConfidence`, nunca `keywords`, `targets` ni las reglas de
  evidencia (correo literal, URL de origen, persona identificada).
- Sólo baja, de 5 en 5, con piso **25** y **sólo** con cero candidatos y fuentes
  sanas. Nunca se relaja para tapar un 403, un timeout o un feed roto.
- No sube sola: volver a un umbral más alto es decisión del operador o de
  Hermes (propuesta), no del sistema.
- Cada ajuste queda en `stats.health.tuned` (`from`, `to`, motivo) y en el
  historial de 10 corridas de `stats.health.history`.
- Un `DUPLICATE` no cuenta como fallo: si todo lo encontrado ya estaba, la
  prospección está funcionando y no hay nada que relajar.

## 5. Qué hace Hermes

Hermes **propone**, no autoriza ni contacta:

1. **Diagnosticar** la corrida: lee `stats.health` (por fuente, código, racha) y
   explica en lenguaje natural qué pasó.
2. **Proponer fuentes**: páginas de ponentes/directorio reales, verificadas a
   mano — responden 200, contienen nombres y su `robots.txt` permite la ruta.
   Es trabajo con evidencia, no una lista de deseos.
3. **Relajar filtros con límite**: propone bajar `minConfidence`, quitar
   `keywords`, ampliar `maxAgeDays` — dentro del piso 25 y dejando rastro.
4. **Proponer el siguiente paso** cuando el job quedó `FAILED` (cambiar de
   fuente, pedir acceso, pausar).

Hermes **no** puede: crear prospectos, marcar correos como verificados, aprobar
prospectos, enviar el primer contacto ni saltarse el gate de aprobación humana.

## 6. Reglas duras

1. **Nunca se inventan prospectos.** Sin `source_url` verificable no hay fila;
   sin evidencia literal no hay nombre, cargo ni correo. El tramo de una lista de
   ponentes se guarda tal como la fuente lo publica.
2. **Nunca se contacta sin aprobación.** El pipeline termina en la bandeja
   (`status = NEW`). Aprobar (`APPROVED`) y contactar es acto humano.
3. **Ningún fallo se convierte en cero silencioso.** Una fuente caída es `error`
   con su mensaje; un cero con fuentes sanas es `ZERO_MATCHES` con acción.
4. **No se insiste contra un bloqueo.** 401/403 o `robots.txt` cierran esa ruta
   hasta que un humano decida otra cosa.
5. **El auto-ajuste no es una excusa para llenar la bandeja de ruido**: piso 25,
   de 5 en 5, sólo por ausencia de candidatos.
6. **Un aviso caído no rompe la corrida, pero no se finge enviado:**
   `alerts[].sent` registra cuántos mensajes salieron de verdad.

## 7. Qué falta para heredarlo a tenants (especificación, no implementado)

Hoy la prospección es del ecosistema: el cron recorre jobs de cualquier
`canonical_org_id` y los avisos salen por `notifyTeamTelegram` (equipo interno).
Heredarla a un tenant requiere cuatro decisiones, ninguna de ellas una tabla
nueva:

1. **Puerta de entrada.** La API ya está aislada por `canonicalOrgId` vía
   `requirePodActor()` (`/api/nexus/prospects/*`). Para tenants falta una puerta
   propia (`/api/v1/prospects/*`) que exija **capability** explícita
   (`prospecting.jobs.read` / `.write` / `.run`) y resuelva el `orgId` del
   servidor — nunca del body. Mismo worker, distinta puerta.
2. **Configuración.** Lo natural es `projects.tenantRuntimeConfig.prospecting`
   (el manifiesto que ya usa Hermes por proyecto): `{ enabled, sources,
   targetUrls, keywords, minConfidence, floor, schedule, alertChatScope }`. Sin
   columnas nuevas: `spec`, `stats.health` y `min_confidence` ya son por job.
3. **Permisos y cuotas.** El tenant no puede consumir el presupuesto del
   ecosistema: cupo de jobs activos, `maxItemsPerSource` y `budgetMs` por
   organización, más rate limit por `canonical_org_id`. Los avisos deben salir
   por `notifyTenantTelegram(orgSlug)` (ya existe) para no filtrar datos de un
   tenant a otro.
4. **Datos y secretos.** `nexus_prospects` / `nexus_prospect_jobs` ya llevan
   `canonical_org_id`: falta política de retención por tenant y que las llaves
   del proveedor de extracción sean por organización (`OLLAMA_<ORG>_*`, que el
   cliente de IA ya soporta). Un tenant con su propia llave no comparte cuota.

Lo que **no** cambia al heredar: las reglas duras de §6. Un tenant tampoco puede
inventar prospectos ni contactar sin aprobación.

## 8. Cómo verificarlo

```bash
# tipos (0 errores en los archivos de prospección)
bun x tsc --noEmit -p apps/dashboard/tsconfig.json

# corrida manual del job (worker)
curl -H "Authorization: Bearer $CRON_SECRET" \
  "https://dash.pandoras.finance/api/cron/prospects?jobId=<id>&orgId=pandoras&budgetMs=40000"

# salud guardada de la última corrida
#   stats.health.perSource[].status · stats.health.diagnosis · stats.health.tuned
```

## 9. Estado de la entrega

| Afirmación | Evidencia | Sello |
| --- | --- | --- |
| `health.ts` con `recordRun` y `diagnose` | `apps/dashboard/src/lib/prospecting/health.ts` | NUEVO |
| Cableado a toda corrida (cron y botón) | `runProspectJob` llama `recordRun`; `summary.health` en la respuesta | NUEVO |
| Auto-ajuste 35→30→25, techo de 3 fallos → `FAILED`, aviso de recuperación | corrida de verificación con job temporal (5 pasos, 0 fallos), fila borrada al terminar | NUEVO |
| Avisos por Telegram | `notifyTeamTelegram` en los 3 casos; `alerts[].sent` real | NUEVO |
| Segmentación de listas de personas | `sources/speakers.ts` + `directory.ts` | NUEVO |
| Regla "directorio sin persona no entra" | `runner.ts` (`skipReasons`) | NUEVO |
| Job `8971c582` con `keywords` vacías, `minConfidence 35`, consulta-frase útil y 3 páginas de ponentes verificadas | base de datos + corrida local (§2) | NUEVO |
| 12 prospectos nuevos en el job (6 `directory`, 5 `sec`, 1 `adv`) tras el arreglo | `nexus_prospects` filtrado por `job_id` | NUEVO |
| Aviso al tenant por organización | `notifyTenantTelegram` existe, no se usa aún aquí | PREEXISTENTE |
| Herencia a tenants | este documento (§7) | SPECIFICATION ONLY |
