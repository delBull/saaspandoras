# Celeste × Hermes — aprovisionamiento, FAQs, cierre y persuasión ética

Fecha: 2026-12-18. **INTERNO — NO COMPARTIR CON CELESTE NI CON PROSPECTOS.**
Fuente de verdad: Deal Room `PDR-63C2E9` (estado `DRAFT`), propuesta v3.0 (diciembre 2026), notas internas de presentación y pack `packages/hermes-core/src/packs/celeste/`.

## 1. Qué se aprovisionó (hecho)
| Pieza | Evidencia | Estado |
|---|---|---|
| Pack de conocimiento Celeste | `dulse/packages/hermes-core/src/packs/celeste/`: `deal-brief.md`, `faq.md`, `closing-playbook.md`, `persuasion-and-guardrails.md`, `contact-context.json` | `IMPLEMENTED` (archivos fuente) |
| Deal Pod `celeste` | DB `nexus_deal_pods` code=`celeste`, id `90c1fa7e-e112-49e1-be24-6ba896ff05f9`, org `pandoras`; Deal Room `PDR-63C2E9` enlazado (`pod_id`) sin tocar su estado `DRAFT` | `IMPLEMENTED + WIRED` |
| Ficha de Annie | DB `nexus_pod_contacts`: phone `525529093538`, name `Annie`, role `ENCARGADA`, `context` con welcome, 12 FAQs, 5 objeciones, talking points, doNotSay, escalation; `welcome_enabled=false` | `IMPLEMENTED + WIRED` (bienvenida apagada) |
| `customWelcome` + contexto enriquecido en el dispatcher | `apps/dashboard/src/lib/whatsapp/contact-welcome.ts` + 4 tests (`contact-welcome.test.ts`) | `IMPLEMENTED — NOT WIRED` en producción (requiere deploy) |
| Activación de bienvenida | `update nexus_pod_contacts set welcome_enabled=true where phone='525529093538'` **después** del deploy | `DEPENDENT` de deploy autorizado |
| Add-on "Deal Champion Enablement" | §6 de este documento | `SPECIFICATION ONLY` |

> No se envió ningún mensaje a Annie ni a Eduardo. No se cambió el estado del PDR (sigue `DRAFT`, sin aceptación ni pago). El número de Annie se normalizó a `525529093538` (se pliega `+52 1 …` a `+52 …` con `canonicalPhone`).

## 2. Cómo funciona cuando Annie escriba
1. Annie escribe al WhatsApp maestro de Pandora's (`+52 1 322 137 4392`).
2. `WhatsAppDispatcher` resuelve el número maestro → `organizationId='pandoras'` y busca la ficha de Deal Pod por teléfono (`findPodContactByPhone`).
3. Si `welcome_enabled=true` y pasó el cooldown (168 h), envía **bienvenida determinista** (`customWelcome`), sin pasar por el LLM: cálida, la llama por su nombre, resume el contexto del deal y le pregunta por dónde quiere empezar.
4. En mensajes siguientes inyecta `buildContactContextBlock` con la ficha completa (brief, FAQs, objeciones, talking points, prohibiciones, siguiente paso, escalamiento) y responde Hermes con ese contexto.
5. Decisiones de precio/contrato/descuentos/alcance → **escalar a Marco**; Hermes no concede nada.
6. Cooldown: no repite bienvenida; si se quiere permitir nueva bienvenida, actualizar `last_welcomed_at = null`.

## 3. Datos del deal que Hermes debe usar (resumen)
- 104 fracciones disponibles (50% restante); 2 recámaras ≈ USD 138,000; 3 recámaras ≈ USD 181,000; ticket promedio USD 155,000; inventario nominal ~USD 16.12M (no es venta ni ingreso).
- Mercados: CDMX, Oaxaca, compradores extranjeros y visitantes de Huatulco. Motivación: uso vacacional, estancias anuales, derecho de uso con reglas escritas, experiencia Discovery.
- Estancia Discovery: USD 250/noche, descontable del anticipo (condiciones a confirmar).
- Equipo Celeste: 1 asesora en Huatulco + 2 vendedores en CDMX. Posadas/Curamoria (8%, a confirmar base) comercializa invento no vendido.
- Propuesta: configuración inicial USD 2,500 + operación USD 1,800/mes × 3 = **USD 7,900** por 90 días. Pauta aparte USD 1,500–3,000/mes pagada por Celeste. 4 piezas/mes incluidas; 8 con ampliación cotizada. Incentivo por ventas opcional, % abierto.
- Plan: semana 1 diagnóstico; semanas 2–3 implementación; semana 4 lanzamiento (sujeto a accesos/aprobaciones); semanas 5–11 operación; semana 12 reporte final/activos/decisión.
- Límites: no garantiza ventas/prospectos/visitas; WhatsApp automatizado sujeto a gate Meta (al inicio humano asistido); no operación hotelera ni estructura legal/tokenización; no migración de sistemas de Celeste; sin penalización por no renovar; activos digitales bajo control de Celeste; Pandora's conserva metodología/herramientas/PI.

## 4. Preguntas y dudas que Hermes puede resolver
Ver tabla completa en `packages/hermes-core/src/packs/celeste/faq.md` (15 preguntas en el brief + 12 en la ficha de Annie). Cubre: qué hace cada parte, precio e inclusiones, garantías/no garantías, tiempos de arranque, qué se necesita de Celeste, atención WhatsApp, qué pasa si no funciona, reemplazo de equipo, propiedad de activos, disponibilidad de fracciones (104; validar unidad con Celeste), pago por resultado, Posadas/Curamoria, medición, operación hotelera/tokenización y quién decide cambios.

## 5. Técnicas de persuasión ética para Annie y Celeste (heredables)
Detalle en `persuasion-and-guardrails.md`. Resumen operativo para Hermes:
1. **Descubrir antes de proponer** (SPIN): situación → problema → implicación → beneficio; no saltar al precio.
2. **Escucha activa/etiquetado (Voss)** y preguntas calibradas: “¿Qué tendría que pasar para que valga la pena arrancar?”
3. **Reciprocidad honesta:** entregar primero checklist/diagnóstico/resumen útil.
4. **Micro-compromisos:** confirmar inventario, compartir materiales, agendar 15 min; no pedir un “sí” grande de golpe.
5. **Autoridad por evidencia:** documento vigente, Deal Room, datos; nunca inventar客户/logos/resultados.
6. **Prueba social verificable:** sólo casos reales sostenibles (p. ej. S'Narai con evidencia); nada de testimonios inventados.
7. **Escasez real:** 104 fracciones y piloto de 90 días; nunca cupos/descuentos/fechas límite falsas.
8. **Simpatía y pertenencia:** nombre, rol nuevo de Annie, lenguaje de su equipo; “el mismo equipo comercial de Celeste”.
9. **Aversión a la pérdida veraz:** costo de seguir con demanda de terceros no propia/medible; sin miedo ni amenazas.
10. **Anclaje transparente:** decir total USD 7,900 primero y desglosar; pauta aparte siempre visible.
11. **Objeciones ARC:** Aceptar (“tiene sentido”) → Aclarar → Responder con evidencia → siguiente paso; sin discutir.
12. **Habilitar a la campeona (Annie):** talking points, FAQ, resumen de una página, mapa de actores (Eduardo dueño, socia Brasil, Annie encargada, equipo Huatulco/CDMX); ofrecer llamada de 15 min con Marco.
13. **Urgencia honesta:** proponer fechas reales de kickoff; sin presión artificial.
14. **Cierre por siguiente paso:** toda conversación termina con acción concreta y fecha o escalamiento.
- **Guardrails:** no afirmar deal firmado (DRAFT), no prometer ventas/prospectos/visitas/rendimientos, no dar cifra de incentivo, no decir 24/7 ni WhatsApp automatizado, no usar 1/8 o 1/16 ni USD 80k/metas, no confirmar unidad sin Celeste, no conceder descuentos/cambios (escalar a Marco), no usar 8% Curamoria como argumento de precio, no manipular con culpa/miedo/escasez falsa, no compartir datos de otros tenants.

## 6. Productización: add-on “Deal Champion Enablement” (spec)
**Idea:** empaquetar lo de Celeste como add-on reutilizable para tenants con equipo comercial o intermediarios: convierte a Hermes en copiloto de cierre de una persona designada (la “campeona” interna), con conocimiento del deal, FAQs, objeciones, guiones de bienvenida y guardrails, sin dar descuentos ni prometer resultados.

**Manifiesto propuesto** (seguir forma de `CANONICAL_ADDONS` en `packages/hermes-core/src/addons/catalog.ts`):
- `id`: `deal_champion_enablement`
- `type`: `COMPOSITE`
- `capabilities`: `deal_brief_recall` (SIGNAL), `champion_welcome` (JOURNEY), `objection_guidance` (UTILITY), `stakeholder_enablement` (JOURNEY)
- `knowledgeOverlays`: `deal-brief.md`, `faq.md`, `closing-playbook.md`, `persuasion-and-guardrails.md`
- `journeyDefinitions`: `welcome → discovery → objection → next-step → escalation`
- `styleOverlay`: `mode: consultative_champion`, `warmth: high`, `directness: high`, `pressure: low`, `evidence: high`, `personalization: high`
- `governanceRequirements`: `requiresHumanApproval: true` para precio, contrato, descuentos, cambios de alcance; `allowedChannels: whatsapp, web, telegram`
- **Config por tenant** (futuro `projects.tenantRuntimeConfig.dealChampion`): `{ enabled, contactPhones: [...], defaultDealId, addonVersion }`; ausencia = apagado.
- **Métricas del add-on:** tasa de siguiente paso, tiempo de primera respuesta, objeciones resueltas vs. escaladas, datos pendientes completados, 0 promesas fuera de guardrails (auditoría).
- **Prerrequisitos comerciales:** validar primero con Celeste/Annie (si funciona), luego empaquetar como add-on de pago o incluido en plan superior; no prometer resultados; incluir consentimiento y aviso de que Hermes no sustituye al asesor humano.

## 7. Pendientes y límites
- **Deploy pendiente (sin autorización en este turno):** para que `customWelcome` y el contexto enriquecido corran en producción y Hermes dé la bienvenida cálida a Annie. Mientras tanto `welcome_enabled=false` evita que producción use la bienvenida genérica “firma/Fase 0” (incorrecta para Annie).
- **Al autorizar deploy:** desplegar dashboard, verificar `/api/whatsapp/simple` sano y ejecutar `welcome_enabled=true`; probar con QA (no con el número real de Annie) usando payload firmado o entorno controlado.
- **No enviar mensajes reales** a Annie/Eduardo sin autorización explícita.
- **Conocimiento de tenant:** si Celeste acepta y se aprovisiona su tenant, sembrar el pack en su Knowledge Vault con gobernanza (no en `pandoras` público); hoy el contexto vive en la ficha del Deal Pod, no en knowledge global.
