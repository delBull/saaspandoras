# Programa de email de S'Narai

Preparado el 6 dic 2026. **Recortado el 10 dic 2026** a los pasos que pueden
enviarse hoy. Nada enviado, nada desplegado.

El contenido vive en
`packages/shared/src/email-engine/templates/narai/program.ts` y el envío en
`apps/dashboard/src/lib/email/sequence-runner.ts`. El programa se elige en
`projects.tenantRuntimeConfig.emailProgram`; sin configuración se usa
`narai_base`, que es este.

---

## 1. Reglas del programa

```text
cadencia     4 correos en 2 semanas (días 0, 3, 7 y 14)
ventana      09:00–19:00 CDMX
separación   nunca dos correos con menos de 3 días
parada       responde · pide baja · pasa a WhatsApp · firma
baja         enlace firmado en todos, un clic
datos        sólo lo que la persona dio; nada comprado
regla dura   ningún paso activo pide un recurso que el tenant no tenga
```

La última regla es la que motivó el recorte. Un paso con
`{{carruselUrl}}` y sin `carruselUrl` configurada no se envía: el runner lo deja
`FAILED` con `NOT_CONFIGURED` y el nombre de la clave. Eso ensuciaba
`email_sends` y frenaba la secuencia. La secuencia base ya no contiene ninguno
de esos pasos.

## 2. Secuencia activa (4 correos, 2 semanas)

| # | Día | ID | Asunto | Ángulo | Recurso |
|---|---|---|---|---|---|
| 1 | 0 | `narai_01_documento` | El documento, como pediste | entrega sin venta | `{{documentoUrl}}` |
| 2 | 3 | `narai_02_como_se_lee` | Cómo se lee un Título en 6 puntos | educativo | ninguno: los seis puntos van en el cuerpo |
| 3 | 7 | `narai_03_el_ano` | El año de un titular | calendario | `{{documentoUrl}}` |
| 4 | 14 | `narai_10_salida` | ¿Y si algún día quiero salir? | salida | `{{documentoUrl}}` |

`{{documentoUrl}}` es el único marcador de URL que usan y **siempre resuelve**:
se lee de `projects.extra_config.community.documentUrl` y, si el tenant no lo
declara, cae al dossier canónico (`DEFAULT_DOCUMENT_URL`). `{{nombre}}` es
opcional por diseño: sin nombre el saludo queda «Hola,».

Dos pasos se rescataron sin recurso externo:

- **`narai_02_como_se_lee`** explica los seis puntos (partes, qué se transmite,
  calendario, operación, límites y salida) en el propio correo y ya no manda a
  ningún carrusel.
- **`narai_03_el_ano`** explica el reparto del año en el cuerpo y enlaza al
  calendario **dentro del documento**, no a una página aparte.

`narai_10_salida` no cambió de copy: cambió de día (90 → 14) para cerrar la
secuencia corta. El `id` se conserva porque es la clave de idempotencia de
`email_sends`.

Ninguno de los cuatro dispara un término prohibido del humanizador (verificado
pasando el copy por `applyHumanizer` con umbral 60). Dos salen con veredicto
`REVIEW` por score —`narai_01` (46) y `narai_03` (43)—: un score bajo **no**
detiene el envío (queda registrado y sale), sólo un término prohibido lo haría.

## 3. Pasos pendientes de recursos (escritos, fuera del calendario)

No se borraron: viven en `SECUENCIA_PENDIENTE_RECURSOS`
(`templates/narai/program.ts`), con su step íntegro y su requisito.

| ID | Día original | Marcador | Clave a declarar | Qué URL hace falta |
|---|---|---|---|---|
| `narai_04_niveles` | 14 | `{{nivelesUrl}}` | `nivelesUrl` | página con los cuatro niveles y su calendario |
| `narai_05_quien_opera` | 21 | `{{operacionUrl}}` | `operacionUrl` | página de operación: administración, mantenimiento y a quién se reclama |
| `narai_06_el_plano` | 30 | `{{planoUrl}}` | `planoUrl` | plano del edificio con el contenido de cada nivel |
| `narai_07_bucerias` | 45 | `{{lugarUrl}}` | `lugarUrl` | página del lugar: Bucerías por mes, cómo llegar, qué hay alrededor |
| `narai_08_renta` | 60 | `{{faqUrl}}` | `faqUrl` | preguntas frecuentes con la respuesta larga **+ reescritura de copy** |
| `narai_09_mito` | 75 | `{{calendarioUrl}}` | `calendarioUrl` | calendario anual navegable |
| `narai_11_decidir` | 105 | `{{contactoUrl}}` | `contactoUrl` | contacto directo con el equipo |
| `narai_12_llamada` | 120 | `{{agendaUrl}}` | `agendaUrl` | agenda de llamadas (Cal.com, Calendly u equivalente) |

Las claves van en `projects.extra_config.community`: cualquier clave que termine
en `Url`/`Href` con una URL http(s) válida se expone como variable de plantilla,
así que **no hay que tocar código** para que el marcador resuelva.

### Cómo se reactiva un paso

1. Declarar la URL en `projects.extra_config.community` con la clave de la tabla.
2. Mover la entrada de `SECUENCIA_PENDIENTE_RECURSOS` a `SECUENCIA_BASE` y
   elegir su `day` (el de la tabla es el del calendario largo original, no el de
   la secuencia corta).
3. Si el paso ya tiene fila `FAILED` en `email_sends`, el runner la reabre sola
   —un fallo `NOT_CONFIGURED` se reintenta cada 6 h—; no hace falta limpiar nada.
4. Comprobar con la corrida en seco (§6) que compone sin `{{` antes de dejarlo
   en el calendario.

`narai_08_renta` necesita además **reescritura**: su asunto y su cuerpo usan
«renta» y «noches», que el humanizador bloquea (`lib/outreach/variants.ts`). Con
sólo configurar `faqUrl` quedaría `FAILED` por término prohibido, no por
configuración.

## 4. Disparadores (por acción, no por calendario)

| ID | Se dispara cuando | Qué manda | Límite |
|---|---|---|---|
| `TRG_DOC` | comenta SNARAI o pide el documento | el documento + qué es | inmediato, 1 vez |
| `TRG_PLANO` | pide el plano | plano + cómo se lee | inmediato, 1 vez |
| `TRG_PRECIO` | pregunta precio | «no publicamos precio; se revisa con el equipo» + enlace | 1 vez por conversación |
| `TRG_VISITA` | tras una llamada o visita | resumen de lo hablado + siguiente paso | 24 h, 1 vez |
| `TRG_INACTIVO` | 45 días sin abrir | una sola pregunta: «¿sigue en pie?» | 1 sola vez |
| `TRG_FIRMA` | firma | bienvenida operativa: calendario, contacto, qué sigue | inmediato |

Estado real: **SPECIFICATION ONLY**. El runner consume `programa.steps`; los
disparadores no tienen caller. Además, cuatro de ellos
(`trg_plano`, `trg_precio`, `trg_visita`, `trg_firma`) piden marcadores que hoy
no están configurados (`planoUrl`, `agendaUrl`, `resumenUrl`, `portalUrl`); antes
de cablearlos hay que declararlos o reescribir el CTA.

Un disparador **cancela** el siguiente paso de la secuencia base si coinciden en
la misma semana.

## 5. Noticias y especiales (aparte)

| ID | Cuándo | Qué |
|---|---|---|
| `NEW_ETAPA` | se abre una etapa o nivel nuevo | qué cambia y a quién afecta |
| `NEW_EVENTO` | evento en el proyecto | invitación con fecha y cupo |
| `NEW_TEMPORADA` | cambio de temporada | qué meses quedan y cómo se reservan |
| `NEW_CIERRE` | cierre de año | resumen + calendario del año siguiente |

Se envían **sólo a quien ya está en la lista** y cuentan contra el límite
semanal. Estado: **SPECIFICATION ONLY**, igual que los disparadores.

## 6. Cómo se comprueba sin enviar

```bash
# composición de los 4 pasos, sin base de datos
cd apps/dashboard && bunx vitest run src/lib/email

# reglas del programa (ids, días, marcadores, pendientes)
cd packages/shared && bunx vitest run src/email-engine/__tests__/programs.test.ts

# corrida en seco contra el tenant real: no escribe ni envía
curl -s "https://dash.pandoras.finance/api/cron/email-sequence?org=snarai&dry=1&force=1" \
  -H "Authorization: Bearer $CRON_SECRET"
```

La corrida en seco cuenta `sent`/`failed` sin tocar `email_sends`. El `summary`
incluye `retired`: pasos con fila en la tabla que ya no están en el programa.
Esos no se envían, no se reintentan y **no cuentan como fallo**.

## 7. Cómo se mide

| Momento | Qué |
|---|---|
| apertura | a las 24 h |
| clic | a las 24 h |
| respuesta | continua |
| baja | continua |
| lead creado | 72 h |

Umbrales: si una carta baja de 25 % de apertura, se cambia el asunto, no el tema.
Si la baja pasa de 1 % en un envío, se detiene el programa y se revisa.

## 8. En el portal

| Vista | Dónde |
|---|---|
| Programa y próximos envíos | **Growth OS** → organización → Email |
| Estado por contacto (en secuencia, detenido, baja) | **Growth OS** |
| Alta y baja de la lista | **portal del tenant** |
| Plantillas y vista previa | ambos |

## 9. Lo que falta para que salga

| Pieza | Estado |
|---|---|
| Tablas `email_consents` y `email_sends` | existen (`ensureEmailSchema` las crea si faltan) |
| Runner idempotente | existe: `/api/cron/email-sequence` (`0 0,15-23 * * *`) |
| Baja con token firmado | existe: `/api/email/unsubscribe` |
| HTML del correo | existe: `renderEmailHtml` (sin plantillas React por paso) |
| Programa sin marcadores sin configurar | hecho el 10 dic 2026 |
| Dominio de envío de S'Narai verificado en Resend | **UNKNOWN** — no verificado en este cambio |
| URLs de los 8 pasos pendientes | **NOT_CONFIGURED** — ver §3 |
| Disparadores y especiales cableados | **SPECIFICATION ONLY** |
| `email_sends` acepta la forma que el runner escribe | **BLOCKED en la base verificada** — ver §9.1 |

### 9.1 Divergencia de esquema en `email_sends`

Detectada el 10 dic 2026 al preparar la corrida en seco. La base
`neondb@ep-spring-mountain-awqc41zk` tiene la tabla tal como la creó
`packages/db/sql/2026-12-content.sql`:

```text
email_sends_sequence_check  CHECK (sequence in ('base','trigger','special'))
email_sends_status_check    CHECK (status in ('pending','sent','failed','skipped'))
```

El runner escribe `sequence = <id de programa>` (`narai_base`) y estados en
mayúsculas (`SENDING`, `SENT`, `FAILED`), que es la forma que también lee
`/api/cron/weekly-digest` (`s.status = 'SENT'`). Contra esta base, el `insert`
del runner falla con violación de restricción **antes** de registrar nada:

```text
ERROR: new row for relation "email_sends" violates check constraint "email_sends_sequence_check"
DETAIL: Failing row contains (…, narai_base, __probe__, …).
ERROR: new row for relation "email_sends" violates check constraint "email_sends_status_check"
```

Es decir: en esta base no hay filas `NOT_CONFIGURED` porque no hay filas —
`email_sends` tiene 0 registros. El runner sí funciona sobre una tabla creada por
`ensureEmailSchema` (idéntica en columnas, sin `check`). En qué entorno se
midieron las filas `FAILED` con `NOT_CONFIGURED`: **NOT VERIFIED**.

**No se corrigió aquí**: relajar restricciones en la base de datos es un cambio
de esquema con blast radius alto y necesita autorización explícita. La propuesta
mínima está en el reporte del cambio; antes de aplicarla hay que confirmar, con
`\d email_sends` sobre la base que usa el cron, que comparte estas restricciones.
