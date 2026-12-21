# S'Narai · auditoría y fixes de Hermes (21 dic 2026)

## 1. Qué pasó en el hilo de WhatsApp

- El número `PhoneID 1188518374355552` enruta a `TENANT COGNITIVE ENGINE: S'Narai (snarai)`; no al Hermes maestro de Pandora's.
- El interlocutor se resolvió como `Marco (OWNER) | Boss: true`; por eso el agente lo saludó como Jefe y usó la directiva ejecutiva global.
- `"como va lA venta?"` no coincidía con el clasificador determinista de briefing y cayó al LLM.
- El prompt ejecutivo ordenaba “sintetizar de inmediato el pulso de negocio” aunque no hubiera datos vivos; el runtime no orquestaba tools (`crm_query_pipeline` / `executive_get_briefing` solo estaban registrados). El LLM inventó el “Pulso de Ventas & Tracción”.
- Con `"si extraelos"` la salida incluyó afirmaciones materiales no respaldadas (`Múltiples Títulos (Sindicación familiar)`, `Empujarlo al checkout...`). El `PolicyValidator` bloqueó con `UNSUPPORTED_CLAIM_COMPOSITION`.
- El fallback de bloqueo era el texto genérico “Como inteligencia oficial del proyecto…”, y el evento de auditoría se registraba como `DISCLOSURE_BLOCKED` aunque el motivo fuera cobertura de claims.

## 2. Fixes implementados

| Área | Cambio | Archivos |
|---|---|---|
| Consulta determinista de ventas/pipeline | Handler OWNER 0 tokens que lee `marketing_leads` del tenant (scope por proyecto), devuelve totales, nuevos 24h/7d, etapas y top 5 con contacto/score | `packages/hermes-core/src/executive/tenant-pipeline-briefing.ts`, `hermes-runtime.ts`, `intent-classifier.ts` |
| Follow-up contextual | `"si hazlo"` / `"si extraelos"` tras un briefing de pipeline vuelve a resolver el briefing sin LLM | `hermes-runtime.ts`, `intent-classifier.ts` |
| Prompt | Prohíbe inventar métricas/acciones; aclara ámbito del tenant; elimina la orden de “sintetizar pulso” sin datos; corrige la postura INVESTOR (sin rendimientos/precios/promesas) | `prompt-builder.ts` |
| Bloqueo de policy | Fallback honesto según tipo de violación; nuevo evento `CLAIM_COVERAGE_BLOCKED` separado de `DISCLOSURE_BLOCKED` | `hermes-runtime.ts`, `policy-validator.ts`, `security-audit-logger.ts` |
| Claim Contract S'Narai | Versión 5 ACTIVE, 7 claims públicos alineados (sin $50, fraccionada, plusvalía 12–15%, rentas pro-rata; sí niveles oficiales, estado de obra, no precios públicos, Título de Propiedad, fases/riesgos). v4 queda `SUPERSEDED`. | `claim-contract-engine.ts`, tabla `hermes_claim_contracts` |
| Contexto de lead en WhatsApp tenant | `LeadContextResolver` acepta `projectSlug`; el path tenant inyecta el bloque de CRM del lead antes del mensaje | `apps/dashboard/src/lib/whatsapp/lead-context.ts`, `dispatcher.ts` |
| Lead de inversionista | `/api/access-requests` ahora persiste `name` y `phoneNumber` desde metadata/body para que el lead sea reconocible en WhatsApp | `apps/dashboard/src/app/api/access-requests/route.ts` |

## 3. Evidencia ejecutada

- `bunx vitest run src/lib/whatsapp/__tests__/lead-context.test.ts src/lib/whatsapp/__tests__/conversational-4-paths.test.ts src/app/api/access-requests/__tests__/route.test.ts` → **3 files, 11 passed**.
- `bunx vitest run src/executive/__tests__/tenant-pipeline.test.ts` → **3 passed** (clasificador + contrato v5 sin claims legacy).
- Prueba local de `HermesRuntime.respond` con `MockReasoningProvider` y mensaje `"como va lA venta?"` → `provider: deterministic-tenant-crm`, contenido real del CRM: 34 leads, 33 LEAD / 1 CLOSED_WON, top 5.
- `SELECT version, governance_status ... FROM hermes_claim_contracts WHERE tenant_id='snarai'` → `5 | ACTIVE | 7 claims`; `4 | SUPERSEDED`.

## 4. Hallazgos de auditoría y pendientes

- **Aprovisionamiento de usuarios**: un contacto nuevo que escribe por WhatsApp se auto-registra como lead en el CRM del tenant (`InterlocutorResolver` Step 5) y notifica al equipo. Un lead que viene de landing ya existe en `marketing_leads`; ahora el path tenant carga su contexto en el siguiente mensaje. **No** se crea un tenant Hermes completo por cada lead: eso solo ocurre en `/hermes/experience` (prueba 72 h) mediante `HermesExperienceProvisionerService`, por diseño/costo/anti-abuso. Si se quiere auto-trial desde redes, es una decisión de producto aparte.
- **Outbound proactivo**: Hermes puede responder y dar seguimiento cuando el usuario escribe o cuando el flujo de Growth dispara email; no hay envío automático proactivo de WhatsApp fuera de la ventana de 24 h sin plantillas/opt-in.
- **IPFS local**: el anclaje del contrato v5 se generó con `MockIpfsProvider` local (CID canónico `bafkreigtvbsc...`); en producción conviene re-anclar con Kubo/Pinata reales cuando esté disponible. No había fallos IPFS de `snarai` en `hermes_security_events` desde 26 nov.
- **Redis**: el warning `REDIS_URL not configured` mantiene rate limiting en memoria por instancia; no afecta la respuesta del agente, pero conviene configurarlo para límites distribuidos.
- **Claim Contract**: el contrato v5 elimina los claims legacy; cualquier respuesta que intente prometer precio, rendimiento o plusvalía será bloqueada por cobertura. La prueba local de runtime con `NODE_ENV=test` mostró errores de KEK local al hidratar IPFS; no son producción.
