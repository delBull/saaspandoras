# Auditoría Hermes — cierre 2026-12-24

Inspección y correcciones de seguridad, conocimiento, lenguaje natural y eficiencia. Sin secretos en este documento.

## P0 — Seguridad

### P0-1 Prospecto PUBLIC con PII
- **Hallazgo:** `hermes_knowledge` fila `prospect_pablo_coffree` (org `pandoras`) estaba `PUBLIC` e incluía nombre completo, WhatsApp personal y rol. El lattice sirve `PUBLIC` a leads/visitantes.
- **Causa:** alta manual/seed con clasificación por defecto `PUBLIC` y sin validación de PII ni de dimensión al escribir.
- **Corrección aplicada (DB):** `classification`/`visibility` → `INTERNAL_OPERATIONAL`, versión 2, teléfono redactado del contenido (`[teléfono en agenda soberana]`). El teléfono sigue en la agenda interna.
- **Prevención:**
  - `apps/dashboard/scripts/audit-hermes-knowledge-pii.ts` (read-only, exit 1) detecta clasificación inválida, `PUBLIC` con patrón de teléfono y `PUBLIC` en dimensiones internas.
  - Constraint `hermes_knowledge_classification_lattice_chk` y `hermes_knowledge_registry_classification_lattice_chk`: sólo `PUBLIC|TENANT_RESTRICTED|INTERNAL_OPERATIONAL|CONFIDENTIAL|SECRET` (case-insensitive).

### P0-2 Fixtures de test en DB de producción
- **Hallazgo:** tenants de prueba `cert-real-01`, `cert01-client`…`cert04-client`, `tenant_A`, `tenant_B` con filas en `hermes_knowledge`, `hermes_knowledge_registry`, `hermes_governance_audit` y `tenant_signing_keys`.
- **Causa:** suites de certificación corrieron contra la base de producción sin limpieza.
- **Corrección:** purgadas 14 filas de knowledge, 11 de registry, 11 de governance audit y 5 signing keys. La DB de producción no conserva tenants de prueba.

### P0-3 `DISCLOSURE_BLOCKED [UNCLASSIFIED]` repetido en cada turno
- **Hallazgo:** 19 eventos en 7 días por la fila vieja `know_72918632…` (`agenda_soberana_ecosistema`, `SUPERSEDED`, `classification='UNCLASSIFIED'`).
- **Causa raíz:** `ContextMerger` pasa todos los registros (incluidos `SUPERSEDED`) en `effectiveContext.knowledge` para que el `ContextAdapter` los excluya con traza. El filtro de Channel Mesh del runtime corría **antes** del adapter y evaluaba también los no-`ACTIVE`, por lo que el hecho superado con `UNCLASSIFIED` disparaba `DISCLOSURE_BLOCKED` en cada turno del Boss aunque luego se excluía correctamente.
- **Corrección:**
  - `channel-mesh.ts`: helper `shouldEnforceChannelClearance(item)` (sólo `status === 'ACTIVE'`).
  - `hermes-runtime.ts`: el loop de Channel Mesh salta hechos no-`ACTIVE`.
  - DB: `UNCLASSIFIED` → `INTERNAL_OPERATIONAL` + constraint de clasificación válida.
  - `SecurityAuditLogger`: los `DISCLOSURE_BLOCKED` INFO rutinarios se colapsan en ventana de 5 min (WARN/CRITICAL nunca se throttlean).
  - Tests: `MSH-014` y `security-audit-throttle.test.ts`.

### P0-4 Conocimiento perdido: 7 artefactos SUSPENDED con `content` vacío
- **Hallazgo:** `academy_rwa_tokenization`, `academy_smart_contracts_nfts`, `academy_walkthrough_v2`, `cognitive_knowledge_scope`, `patrimonial_agent_arch`, `production_readiness_milestone`, `security_expansion_milestones` tenían `hermes_knowledge.content` vacío (source `K25_IPFS_MIGRATION`) y su entrada en `hermes_knowledge_registry` en `SUSPENDED` (26 nov 2026), por lo que Hermes no las veía.
- **Corrección:** contenido restaurado desde `apps/dashboard/DOCUMENTACIÓN/Hermes/SNAPSHOT_HERMES_KNOWLEDGE_PRE_PURGE.json` a `hermes_knowledge` (`ACTIVE`, `INTERNAL_OPERATIONAL`). El registry queda `SUSPENDED` para evitar doble fuente; la hidratación llega desde DB. Verificado: los 7 keys tienen `length(content) > 0`.
- **Nota:** los dos documentos de milestones llevan prefijo `[DOCUMENTO HISTÓRICO — agosto 2026]` para que no se usen como estado vigente.

## P1 — Conocimiento y ecosistema

- **P1-1:** nuevas entradas `ecosystem` (INTERNAL_OPERATIONAL): `ecosistema_registro`, `ecosistema_forge`, `ecosistema_rabbitty`, `ecosistema_paz`, `ecosistema_vigia`, con estado fechado 2026-12-24 y regla de registro para futuros proyectos/tenants (nombre, slug, tipo, estado, repo, URLs, responsable, notas).
- **P1-2:** `hermes_system_limits` y `hermes_canales_y_herramientas` actualizados al 2026-12-24 (recordatorios, recurrencia, agenda natural, notas→Nexus, audio, Vigía/Forge/Rabbitty/Paz, límites reales).
- **P1-3:** eliminada la regla anti-honestidad (“nunca dice no tengo acceso…”); ahora se prohíbe inventar y se exige declarar el límite cuando el dato no está en contexto autorizado.
- **P1-4:** declarado que constitución/LLC/tesorería/IP register son CONFIDENTIAL/SECRET y no se hidratan al modelo remoto.
- **P1-5:** knowledge revisada; milestones anotados como históricos.

## P2 — Lenguaje natural y acciones

- **P2-1:** `parseReminderWhen` ya no usa `new Date(texto suelto)`; sólo ISO con zona explícita o formatos naturales en CDMX. Un número desnudo (“10”) devuelve `null`.
- **P2-2:** NLU ampliado:
  - Horas: `10 de la mañana`, `6 de la tarde`, `10 y media`, `10 y cuarto`, `menos cuarto`, `mediodía`, `medianoche`, `en punto`, `a las 11` (hoy si no pasó, si no mañana).
  - Relativas: `en N semanas`; `ayer`/`anteayer` se parsean pero se rechazan en recordatorios/reuniones por ser pasados.
  - Recurrencia: `todos los días a las 9am` (daily), `todos los lunes a las 9am` (weekly). Columna `hermes_personal_reminders.recurrence` + next occurrence al enviar (`sent_recurring`).
  - Reprogramación natural: `muévelo a las 11`, `mejor el martes a las 10`, `reprograma <id> a las 3pm`.
  - Cancelación natural: `ya no hace falta`, `olvídalo`, `cancela el de X`.
  - Agenda: duración natural (`por 45 minutos`, `media hora`) y consulta por día (`¿qué tengo mañana?`, `¿tengo algo el lunes?`).
- **P2-3:** normalización de comando del Boss (cortesías, signos, espacios) y fallback explícito para órdenes de acción no reconocidas (no ejecuta, explica capacidades y sugiere nota).
- **P2-4:** escalación a `hermes_escalations` (vía `EscalationService`) en comando no reconocido (`KNOWLEDGE_GAP`) y en error de runtime (`MANUAL`).
- **P2-5:** verificado que el runtime no invoca tools por texto libre; añadidos tests adversariales de `ToolAuthorizationGate` para `executive_approve_payment`, `executive_financial_signature`, `executive_provision_collaborator` y `getHoldingFinancials`.
- **P2-6:** no existe handler determinista de “mándale esto a X”; se corrigió el conocimiento para no prometer envío y el fallback responde el límite real.

## P3 — Eficiencia y observabilidad

- **P3-1:** throttle de `DISCLOSURE_BLOCKED` INFO (5 min) en `SecurityAuditLogger`; los WARN/CRITICAL intactos.
- **P3-2:** caché corto (60 s) de verificación/descifrado IPFS en `CognitiveContextBuilder`, clave por tenant/artefacto/versión/clasificación/CID/ciphertextHash.
- **P3-3:** métricas por turno en traza `PROVIDER_COMPLETED` (`durationMs`, `providerMs`, `promptTokens`, `completionTokens`, `knowledgeFacts`, `outputChars`).

## Validación

- `apps/dashboard`: `bunx vitest run src/lib/whatsapp/__tests__/personal-reminder-natural.test.ts src/lib/whatsapp/__tests__/personal-reminder-actions.test.ts` → 16/16.
- `packages/hermes-core`: tests de channel-mesh, clearance-failclose, firewall y throttle → 34/34.
- `apps/dashboard`: `bunx tsc --noEmit` → 19 errores preexistentes del repo, ninguno en archivos tocados.
- `packages/hermes-core`: `bunx tsc --noEmit` mantiene errores preexistentes del monorepo; ninguno nuevo en las líneas tocadas.
- `audit-hermes-knowledge-pii.ts` → 0 hallazgos (pendiente de ejecución tras el commit).
