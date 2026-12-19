# Pandora's como plataforma: a quién se le vende y por dónde entra

Documento de trabajo. 9 dic 2026. Complementa `docs/PROSPECTOS-FONDOS-GROWTH.md`
(capital) y `docs/SNARAI-MAQUINA-DE-LEADS.md` (el embudo que ya existe para S'Narai).
Aquí el producto es **la plataforma**, no el activo.

Alcance: comprador, problema, tres paquetes sin cifras, embudo con piezas existentes y
lo que falta. **Inspección de código y documentación; sin deploy, sin cambios.**

---

## 1. Quién compra la plataforma

No es el mismo comprador que el de S'Narai. El de S'Narai busca un inmueble; este busca
**dejar de operar con WhatsApp, Excel y un Drive**. Cuatro perfiles, con la señal que los
delata:

| Perfil | Cómo se reconoce | Qué compra primero | Qué lo descalifica |
|---|---|---|---|
| **Operador inmobiliario** (5–50 unidades, 1–3 proyectos) | Publica en redes, contesta por WhatsApp, tiene a una persona haciendo «todo lo demás» | Piloto: captura, bandeja y una secuencia de correo | No tiene ni un activo en operación; pide «probar» sin dar acceso a nada |
| **Desarrollador** (obra en marcha, sin operación todavía) | Renders sin fotos reales; equipo de ventas externo | Piloto con Deal Room y captura por proyecto | No tiene permiso de uso de marca ni material aprobado |
| **Fondo / family office con activos operados** | Varios activos, un administrador por activo, reporteo manual a comité | Operación: roles, reportes, auditoría | No puede dar acceso a datos por confidencialidad; exige on-premise |
| **Broker que quiere digitalizar su operación** | Cartera de clientes en hoja de cálculo, mandatos dispersos | Operación: CRM, radar de prospectos, secuencias | Quiere la plataforma «para revender» sin mandato del operador |

Evidencia de que estos roles existen en el producto: el portal ya tiene roles
`owner / admin / operator / viewer` y `viewer` sólo lee
(`docs/PRODUCTION-VERIFICATION-2026-12.md`, líneas 177–190), y una pantalla de
colaboradores en `/portal/<slug>/colaboradores`. Que el producto sepa distinguir un
operador de un administrador es exactamente lo que este comprador pregunta en la segunda
reunión.

---

## 2. El problema, en una frase que un operador reconozca

> **Cada prospecto que llega por WhatsApp se pierde en un chat, y cada activo se explica
> distinto cada vez que alguien pregunta por él.**

Tres consecuencias que el operador ya vive (y que por eso no hay que explicarle):

1. **Sin atribución.** No sabe qué publicación trajo al interesado. En la base de S'Narai,
   37 de 76 leads no tienen origen (`docs/SNARAI-MAQUINA-DE-LEADS.md`, §1) — es el mismo
   problema, medido.
2. **Sin expediente.** Cada persona del equipo manda un PDF distinto con una explicación
   distinta.
3. **Sin memoria.** El interesado de marzo no recibe nada en abril porque nadie se acordó.

La plataforma no resuelve «vender más». Resuelve **que la operación deje rastro**.

---

## 3. Tres paquetes

Sin cifras: donde falta la decisión de negocio va `{{precio}}`. La estructura de cada
paquete sale de piezas que existen (columna «base»), no de una lista de deseos.

### 3.1 Piloto

Para el operador que quiere ver su propio proyecto funcionando antes de comprometer nada.

| Incluye | Base real |
|---|---|
| Alta de un tenant con su marca | `projects` + `tenantRuntimeConfig.brandConfig` (`docs/TENANT-ONBOARDING.md` §1) |
| Captura de correo con consentimiento | `/c/<slug>` + `POST /api/v1/public/email-consent` |
| Una secuencia de correo (guion escrito) | motor de `packages/shared/src/email-engine` + `email_sends` con idempotencia (`sequence-runner.ts`) |
| Bandeja de prospectos, sólo lectura | `/portal/<slug>/prospects` |
| Un canal de comunidad | Discord con invitaciones atribuidas (WhatsApp sólo cuando el conector deje de ser stub, ver §3.2) |
| Acompañamiento de arranque | `SUPUESTO`: dos sesiones de trabajo en dos semanas |

Condición económica: `{{precio}}` · Duración: `{{duración}}` · Qué no incluye: campañas,
contenido, ni administración de redes.

### 3.2 Operación

Para quien ya tiene un proyecto vendiendo y gente en el equipo.

| Incluye | Base real |
|---|---|
| Todo lo del piloto | — |
| Roles y permisos por persona | `owner / admin / operator / viewer` en `/portal/<slug>/colaboradores` |
| Biblioteca de material aprobado | `/portal/<slug>/media` sobre `tenant_media_assets` |
| Publicación con aprobación previa | `apps/dashboard/src/app/admin/approvals` + `DirectChannelPublisher` (`docs/TENANT-ONBOARDING.md` §4 dice `/approvals`; la ruta real es `/admin/approvals`) |
| Atribución de origen por publicación | `/l/<code>` con cookie `nx_src` → `marketing_leads.source` |
| Pipeline y reportes | `/portal/<slug>/crm`, `/portal/<slug>/reportes` |
| Radar de prospectos con fuente | módulo `lib/prospecting` + `/api/cron/prospects` |
| Alta de segundo proyecto | misma maquinaria por tenant |

Condición económica: `{{precio}}` · Condición de uso: `{{límite de proyectos}}`.

**Dependencia declarada:** WhatsApp automatizado por tenant **no** está listo para
prometerlo. El conector `POST /api/v1/tenant/[id]/connectors/whatsapp` es un stub que
devuelve éxito y sólo registra en log (`docs/ESTADO-LEADS-Y-CANALES.md`, §2). Mientras
siga así, en la propuesta se escribe «WhatsApp del tenant, según disponibilidad de la API
de Meta», nunca «incluye WhatsApp».

### 3.3 Institucional

Para el fondo o el grupo con varios activos y comité.

| Incluye | Base real |
|---|---|
| Todo lo de operación, multi-activo | `projects` por tenant |
| Deal Room por operación | `provision-deal-pod.ts` → `nexus_deal_pods` + `/l/<code>` |
| Agente con conocimiento propio del tenant | `HermesSoulRegistry.registerTenantSoul()` (`docs/TENANT-ONBOARDING.md` §1) |
| Acceso por API y webhooks | `docs/dev_access_openapi.yaml` · **estado en producción: UNKNOWN** |
| Bitácora de cambios y evidencia | `updatedBy` por registro (`docs/PRODUCTION-VERIFICATION-2026-12.md`, línea 190) |
| Acompañamiento y revisión de seguridad | `SUPUESTO`: sesión trimestral |

Condición económica: `{{precio}}` · Condición de contrato: `{{plazo}}` · Nivel de
servicio: `{{sla}}`.

### 3.4 Add-ons y técnicas propietarias

Las técnicas propietarias (contenido dual verde/azul, landing interactiva de
descubrimiento, keyword → DM → WhatsApp/CRM, SEO + AEO/GEO, Journeys, Content
Studio y gobernanza de claims) se documentan como catálogo vendible en
`docs/PANDORAS-TECNICAS-PROPIETARIAS.md`.

- **Incluido en Operación/Growth:** contenido dual con dos plantillas/voces,
  calendario y aprobaciones, una landing interactiva base, medición 24/72/168 h.
- **Incluido en Institucional/Enterprise:** lo anterior multi-activo/multi-marca,
  Journeys (diseño + activación con gate) y API/webhooks cuando estén verificados.
- **Add-ons:** Content Studio Dual Pack (voces/plantillas/activos extra),
  Interactive Landing Lab, AEO/GEO Sprint y Journey Design Pack. Precio como
  `{{precio}}`; alcance como `{{alcance}}`.
- **No vender como activo:** Journeys sin gate de runtime; Vigía 24/7 antes de
  implementar; WhatsApp de tenant mientras el conector sea stub.

### 3.5 Lo que ningún paquete incluye

- Colocación de capital, estructuración legal o acompañamiento fiscal.
- Administración de redes sociales como servicio operativo (el sistema de
  contenido se incluye como método/tecnología; la operación de cuentas va aparte).
- Campañas de medios pagados y gestión de pauta.
- Cualquier afirmación sobre el valor futuro de un activo.

Si el prospecto pide eso, no es cliente de la plataforma: es cliente de otro servicio, con
otro contrato.

---

## 4. El embudo

Seis estaciones. Cada una con la pieza que ya existe y su estado real, porque el embudo se
rompe exactamente donde se supone que algo funciona y no está cableado.

| # | Estación | Pieza | Estado |
|---|---|---|---|
| 1 | **Canal** | X (7 hilos + 21 fichas de la Tanda C), Discord con invitaciones atribuidas, WhatsApp del tenant, referidos | Contenido escrito: `docs/ESTRATEGIA-CONTENIDO-PROBLEMA.md` §8. Discord: cableado. WhatsApp: **discrepancia en el repo** — `docs/SNARAI-MAQUINA-DE-LEADS.md` lo da por cableado, `docs/ESTADO-LEADS-Y-CANALES.md` §2 documenta el conector del portal como stub. Vale el más restrictivo |
| 2 | **Contenido** | Casos de operación: «así se ve un proyecto que sí deja rastro» | Escrito; falta adaptarlo a la plataforma, no al inmueble |
| 3 | **CTA** | «Te mando el expediente de cómo opera un tenant» | No existe la página que lo sostenga (§5.1) |
| 4 | **Captura** | `/c/<slug>` → `POST /api/v1/public/email-consent` → `email_consents` | Ruta existe, **copy fijo de S'Narai** (§5.1) |
| 5 | **Secuencia** | `runEmailSequence` con `SECUENCIA_BASE` (**4 pasos activos, días 0, 3, 7 y 14**; 8 pendientes de recursos) | Motor listo y programado; **programa es de S'Narai**, tag `narai_base` fijo (§5.2) |
| 6 | **Handoff** | Correo → respuesta humana aprobada → llamada; aviso a Discord | Bandeja de prospectos y `/admin/approvals` existen; el criterio de quién responde no está definido |

Fuente vigente del programa de correo: `docs/EMAIL-PROGRAMA-NARAI.md`.

```text
hilo de X ─┐
carrusel ──┼→ /c/<slug> ─→ consentimiento ─→ secuencia ─→ respuesta humana ─→ llamada
Discord ───┤        (atribución por slug)         │
WhatsApp ──┘                                       └→ si pide dossier: Deal Room
```

### 4.1 La atribución, que es lo único que no se puede improvisar

Hoy la cadena funciona así: la publicación lleva a `/l/<code>`, la cookie `nx_src`
identifica la fuente, y el alta escribe `marketing_leads.source`
(`docs/TENANT-ONBOARDING.md` §3). Para la plataforma se necesita **lo mismo con otro
prefijo**: un `code` por hilo y por ficha, no un `code` por campaña. Si todos los hilos
comparten código, el reporte de la semana 4 no dice nada.

`SUPUESTO`: los códigos se generan a mano desde el Deal Pod; no hay generador por lote.

### 4.2 Sobre la Tanda C

`docs/ESTRATEGIA-CONTENIDO-PROBLEMA.md` §8 define **Tanda C = 7 hilos de X + 21 fichas**.
`docs/SNARAI-NEXT-BATCHES.md` §«Siguiente» define **Tanda C = posts 08, 10, 11 +
historias 13–19**. Son dos definiciones distintas en el mismo repo, y no existe una
«C2» en ningún documento.

Antes de producir nada hay que cerrar la nomenclatura. Propuesta: `C1` = los 7 hilos,
`C2` = las 21 fichas, y renombrar la tanda de `SNARAI-NEXT-BATCHES` a `E`. Es un cambio de
dos líneas en dos documentos, pero sin él se producen piezas duplicadas.

---

## 5. Qué falta para venderlo

Tres piezas. Las tres son de cableado, no de arquitectura.

### 5.1 Copy propio en la captura (3–4 h)

`apps/dashboard/src/app/c/[slug]/page.tsx` tiene el texto **fijo** de S'Narai: «te llega
el expediente completo: contrato tipo, calendario y operación del inmueble». Para el
embudo de la plataforma eso no aplica.

Además, la ruta resuelve el tenant con `projects.slug = <slug>` y hace `notFound()` si no
existe. **`UNKNOWN`**: si existe una fila `projects.slug = 'pandoras'` en producción y en
qué estado está. Sin esa fila, `/c/pandoras` devuelve 404 y el embudo termina en la
primera estación.

Cambio mínimo: copy por audiencia en `projects.tenantRuntimeConfig` (misma fuente de
verdad que el brand kit), con el texto actual como respaldo. No se toca el endpoint ni el
consentimiento.

### 5.2 Programa de correo de la plataforma (1 día)

El runner es genérico en todo menos en dos lugares:
`apps/dashboard/src/lib/email/sequence-runner.ts` importa `SECUENCIA_BASE` de
`templates/narai/program.ts` (4 pasos activos, días 0, 3, 7 y 14, y 8 pendientes de
recursos; escritos para un inmueble) y firma con el tag
`narai_base`. Un comprador de plataforma no puede recibir «el documento del inmueble».

Cambio mínimo: resolver el programa por tenant desde `projects.tenantRuntimeConfig` — la
misma fuente canónica del brand kit — en lugar del `import` fijo, y escribir un programa
`pandoras_saas` de 5–6 correos. La columna `sequence` en `email_sends` y el índice
`unique (consent_id, sequence, step)` ya soportan varios programas sin migración.

### 5.3 Página de oferta y bandeja a la vista (4–6 h)

No hay una página que presente los tres paquetes. Lo que existe en `/pitch/pandoras`
(`apps/dashboard/src/app/pitch/pandoras/page.tsx`) es **otra cosa**: la landing de la
ronda de capital, con `robots: noindex` y CTA a `/deal/PDR-PANDORAS-CAPITAL`. Sirve para
un fondo, no para un operador que quiere digitalizar su proyecto; reutilizarla sería
mezclar dos conversaciones con reglas distintas.

Y la bandeja de prospectos existe, pero en dos lugares que no se hablan: el panel de
Nexus (`components/nexus/ProspectingPanel.tsx`, con las acciones) y
`/portal/<slug>/prospects` (sólo lectura, para el cliente). El `layout.tsx` del portal no
enlaza la segunda: la carpeta está y nadie la menciona. Un operador que no encuentra la
bandeja en su propio portal concluye que no existe.

Cambio mínimo: una página nueva en `apps/dashboard/src/app/pitch/plataforma/page.tsx`
(ruta `/pitch/plataforma`) con los tres paquetes y `{{precio}}` como marcador visible en
borrador (nunca en producción), más un enlace a `prospects` en el `layout.tsx` del portal.

### Orden sugerido

```text
1.  5.1 copy + verificar proyecto 'pandoras'   ← sin esto no hay captura
2.  5.3 enlace de bandeja + página de oferta   ← sin esto no hay conversación
3.  5.2 programa de correo                     ← sin esto el interesado se enfría
4.  atribución por hilo (4.1)                  ← sin esto no se aprende nada
```

---

## 6. Lo que este embudo no promete

- No promete que el activo valga más, ni un plazo, ni una salida.
- No promete liquidez, ni protección del capital, ni un comprador al final.
- No promete automatizar WhatsApp mientras el conector sea un stub.
- No vende «la plataforma» en abstracto: vende **una operación con rastro**, verificable
  en el portal del propio cliente.

Regla de cierre: si una frase del material necesita un asterisco, se reescribe o se
elimina. El comprador de esta plataforma es un operador que ya se quemó con un proveedor
que prometió demasiado.
