# Auditoría de copy · Ruta Santa Claus (Tanda 5) vs sistema real

**Fecha:** 30 dic 2026. **Alcance:** reels SC01–SC08, historias S37–S42, carrusel “Guion de storytelling en 7 pasos”, posts X-SC01–X-SC08, LinkedIn P19–P22 / F07–F10, HN `docs/HN-CONTENT-CONTRACT.md`, entregable `HISTORIA` y promesas de keywords previas (`GROWTH`, `RWA`, `SISTEMA`, `FILTRO`).

**Método:** cada afirmación se contrastó con código/tabla/ruta verificable. Sellos: `VERIFIED` (existe y está cableado), `PARTIAL` (existe en algunos flujos, no cubre todo lo que dice el copy), `GAP` (no existe todavía), `UNKNOWN` (no se pudo verificar).

## 1. Matriz de afirmaciones

| # | Afirmación en el copy | Evidencia en el sistema | Estado | Qué falta para cumplirla de forma autónoma (intervención humana mínima) |
|---|---|---|---|---|
| 1 | “Un agente gobernado propone y prepara; responder, resumir y sugerir no es decidir” (SC03, SC08, X-SC03/08, F08, P22) | `packages/hermes-core/src/runtime/prompt-builder.ts` inyecta `HUMAN_GATE`; `a2a-message-handler.ts` devuelve `PENDING_APPROVAL`; `nexusApprovals` + `/api/nexus/approvals` con PATCH humano | `PARTIAL` | La compuerta existe en A2A/aprobaciones y como instrucción de prompt; falta un **policy engine de herramientas** que rechace en servidor cualquier tool call sensible sin approval token, aunque el LLM “decida” hacerlo. |
| 2 | “Lo sensible pide autorización humana: pagos, contratos, envíos masivos, cambios de estado” (SC03, SC08, X-SC03/08, F08) | Pagos x402: `HermesX402Client` exige confirmación humana > 0.10 USDC y límite diario; publicaciones IG/X/FB requieren `approved=true`; campañas/propuestas community pasan por `nexusApprovals`; firma de contratos tiene flujo propio (`lib/deal-signing`) | `PARTIAL` | Pagos y publicación están gateados; **no hay una compuerta transversal** para “envío masivo” (email/WhatsApp) ni para todo “cambio de estado” iniciado por Hermes. Falta matriz de capacidades sensibles + token de aprobación verificado en servidor y prueba adversarial por ruta. |
| 3 | “Las reglas viven en servidor, no en el prompt” (SC03, SC08, R13) | `approved`/`status` en DB filtran al publicador (`authorized`), `getNexusAuthContext` ignora headers de wallet fuera de dev, `SessionTokenService` fail-closed | `PARTIAL` | El gate de prompt (`HUMAN_GATE`) sigue siendo instrucción textual para compromisos/citas. Mover la restricción a validación de salida/acción en servidor (p. ej. prohibir `SEND_MESSAGE` con compromisos sin aprobación registrada). |
| 4 | “Queda registro de qué se propuso, quién autorizó y qué pasó” (SC03, SC08, X-SC03/08, SISTEMA) | `nexus_approvals` guarda `proposer_name`, `what`, `why`, `status`, `resolved_by`, `resolved_at`, `next_action`; `nexus_audit_events` registra cambios de autonomía; `platform_audit_ledger`; `hermes_events`; `marketing_lead_events` | `PARTIAL` | Hay registro por flujo, no un **audit trail unificado** de toda acción agente→autorización→resultado. Falta `action_id` común, cobertura de todas las acciones sensibles y consulta “quién autorizó X”. |
| 5 | “Growth mantiene origen, historial, consentimiento, pipeline y seguimiento con reglas en servidor” (SC01, SC06, X-SC01/06, P19, F07) | `marketing_leads` (source, metadata, consent, crm_stage, next_step, next_step_due_at, owner_collaborator_id), `marketing_lead_events`, `attribution-service`, `/api/cron/growth-followups` (recordatorio de próximo paso con dedupe), `/api/v1/growth/pipeline`, `/api/v1/tma/nexus/pipeline` | `PARTIAL` | Origen/consent/pipeline/seguimiento existen; “historial completo de la conversación” no está garantizado como una sola vista unificada por lead (conversaciones viven por canal). “Consentimiento por canal y fecha” está en flags/eventos, no siempre granular por canal en todos los formularios. |
| 6 | “Un filtro lee intención, pide contexto, asigna siguiente paso; descartar con motivo y fecha” (SC04, X-SC04) | `hermes_lead_qualifications`, flujo WhatsApp `lead-qualification`, `registerVerticalLead`, campos de pipeline; entregable `FILTRO` | `PARTIAL` | La calificación automática depende de canal/flujo configurado; no hay filtro universal para todo mensaje entrante (IG DM, WhatsApp, portal) ni descarte con motivo/fecha persistido como estado estándar. |
| 7 | “RWA ordena expediente, derechos, reglas y evidencia bajo due diligence” (SC02, SC07, X-SC02/07, P20, F10) | Landing `/es/rwa/aplicar` + intake; Deal Rooms / Deal signing (`deal-signing`: envelope, hasher, evidence-packager, verifier); entregable `RWA` | `PARTIAL` | El flujo de aplicación y firma/evidencia existe; el **expediente estructurado** (documentos, titular, derechos, reglas, salida, faltantes) no es un objeto con estados y checklist automatizado; hoy es intake + revisión humana. |
| 8 | “Cada keyword entrega un regalo real” (`GROWTH/RWA/SISTEMA/FILTRO/HISTORIA`) | `projects.extra_config.community` (`keywords`, `deliverables`, `dmTemplatesByKeyword`); `instagram.ts`/`facebook.ts` (`matchCommunityKeyword`, `SKIPPED_NO_DELIVERABLE`); landings `/r/pandoras/<kw>` y PDFs verificados HTTP 200 (30 dic 2026) | `VERIFIED` | Falta prueba E2E real de comentario→DM en IG/FB tras el último deploy y un chequeo programado de PDF/landing (preflight) antes de aprobar cada pieza. |
| 9 | “El gancho promete el regalo al final y se cumple” (Ruta Santa) | CTA del pack → keyword → DM con `{{deliverableUrl}}`; `HISTORIA` configurada y landing 200; historias con landing directa | `VERIFIED` (config) / `PARTIAL` (E2E) | Medir entrega 2xx en `social_dm_log` y reintentar automáticamente los fallos; validar que cada pieza nueva referencie una keyword existente. |
| 10 | “Nadie compra una herramienta: compra la escena de sentirse en control” / storytelling en 7 pasos (SC05, P21, F09, carrusel) | Metodología editorial; entregable `HISTORIA` (`content/keywords/historia-guion-storytelling.md`, PDF en Blob, config DM + landing) | `VERIFIED` | Nada técnico pendiente; es posicionamiento/metodología. |
| 11 | “Contrato verificable: si falta entregable se marca `SKIPPED_NO_DELIVERABLE` y no se promete en roto” (HN) | `apps/dashboard/src/lib/social/instagram.ts` y `facebook.ts`; `publisher.ts` (`for update skip locked`); `announce.ts` | `VERIFIED` por código | Falta prueba E2E y alerta cuando ocurra `SKIPPED_NO_DELIVERABLE` (hoy queda en log del evento; conviene aviso a Discord/Telegram). |
| 12 | “El canal no es autoridad” (SC08, P22, F08) | `/api/auth/session` solo acepta JWT verificado en producción; `getNexusAuthContext` resuelve sesión por cookie/JWT; webhooks validan firma/secreto | `VERIFIED` | Mantener pruebas adversariales; revisar cualquier endpoint nuevo que acepte `x-wallet-address`. |

## 2. Veredicto por pieza

| Pieza | Riesgo de promesa | Acción recomendada |
|---|---|---|
| SC01 / SC06 / P19 / F07 (Growth) | Bajo: origen, consentimiento, pipeline y seguimiento existen; “historial completo” es lo más fuerte | Mantener copy; si no se unifica historial por lead antes del 7 abr, cambiar “historial completo de la conversación” por “registro de conversaciones y seguimiento”. |
| SC02 / SC07 / P20 / F10 (RWA) | Medio: “expediente/derechos/reglas/evidencia” suena a producto estructurado y hoy es intake + firma/evidencia | Mantener como metodología (“ordenamos…”); no prometer automatización total. Antes de vender RWA automatizado, construir el expediente estructurado (abajo). |
| SC03 / SC08 / P22 / F08 (Sistema) | Medio: “lo sensible pide aprobación humana”, “reglas en servidor”, “todo queda registrado” son parciales | Implementar policy engine + auditoría unificada antes de mayo; mientras, el copy del reel es defendible porque describe el diseño, pero conviene evitar “todo” absoluto. |
| SC04 (Filtro) | Bajo-medio: el filtro existe por flujo, no universal | Mantener; aclarar en seguimiento que aplica a los canales conectados. |
| SC05 (Historia) / carrusel / HN | Sin riesgo de producto | Listo. |
| X / LinkedIn / HN extraídos | Reutilizan los mismos claims de arriba | Revisar antes de publicar si se implementan los gaps o se ajusta el texto. |

## 3. Qué falta para cumplir las promesas de forma autónoma (mínima intervención humana)

### P0 — “Lo sensible no se ejecuta sin persona” verificable
1. **Policy engine de acciones** (`Identity → Context → Capability → Policy → Resource Scope → Execution`) para toda tool/acción de Hermes: clasificar `sensitive` (pagos, contratos, envíos masivos, cambios de estado, publicación externa) y exigir `approval_token` firmado por humano en la ejecución, no solo en el prompt.
2. **Auditoría unificada**: un `action_id` por propuesta con `proposed_by`, `capability`, `resource_scope`, `approved_by`, `executed_at`, `result`. Escribir en una sola tabla/ledger para consultar “qué propuso, quién autorizó y qué pasó”.
3. **Cobertura de envíos masivos**: cualquier envío > N destinatarios (email/WhatsApp/IG DM) debe pasar por aprobación o por política explícita aprobada; registrar lote y resultado 2xx.
4. **Pruebas adversariales** por ruta sensible: intento sin token, replay, tenant cruzado, capability insuficiente.

### P1 — Que Growth y RWA cumplan el copy al 100%
5. **Historial unificado por lead** (timeline de conversaciones por canal + eventos CRM) visible en pipeline/portal.
6. **Consentimiento granular por canal/fecha** con evidencia y bloqueo de envío si no existe consentimiento para ese canal.
7. **Filtro universal de entrada**: una capa de calificación para IG DM, WhatsApp, FB y portal con `next_step`, `owner`, motivo y fecha de descarte.
8. **Expediente RWA estructurado**: modelo de `expediente` con secciones (activo/titular, derechos, gobernanza, evidencia, salida, faltantes) + estados + checklist y vínculo a Deal Room/firma.
9. **Entrega verificada de keyword**: reintento automático si el DM falla y alerta Discord/Telegram si `SKIPPED_NO_DELIVERABLE` o PDF/landing ≠ 200; preflight antes de aprobar piezas.

### P2 — Escala y herencia
10. Métricas de redención por keyword (DM→landing→captura→sesión) en el panel de contenido.
11. Runway por tenant con creación automática de tareas (`nexus_tasks`) y alertas propias (ver `docs/HERENCIA-CAMINOS-TENANTS.md`).
12. SEO/GEO/AEO en creación de rutas (ver `docs/SEO-GEO-AEO-NUEVAS-RUTAS.md`).

## 4. Copy de respaldo (si algo no se implementa antes de publicar)
- “historial completo” → “registro de conversaciones y seguimiento”.
- “todo queda registrado” → “los flujos sensibles dejan registro de propuesta, autorización y resultado”.
- “lo sensible pide autorización humana” → “pagos, contratos y publicaciones sensibles pasan por autorización humana”.
- “las reglas viven en servidor” se mantiene solo si el gate deja de depender del prompt para acciones ejecutables.
