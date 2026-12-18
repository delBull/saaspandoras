# Qué comunicar en público y qué reservar en interno

Fecha: 2026-12-18. Regla madre: **hacia afuera se dice QUÉ hacemos y qué recibe el cliente; nunca el CÓMO se construye ni la “salsa” interna.**

## 1. Sí va en landings públicas (público-seguro)
- **Problema que resuelve** cada vertical (dolor de negocio, lenguaje del cliente).
- **Qué hace** el producto y **qué recibe** el cliente: atención, captura con origen, CRM/pipeline, calendario, correo con consentimiento, aprobaciones humanas, Deal Room, expediente, firma electrónica, registro, portal de titulares, pagos/tesorería (según plan).
- **Garantías verificables en lenguaje de resultado:**
  - “Cada acción sensible requiere autorización explícita y queda registrada.”
  - “Los permisos y el acceso se evalúan en servidor por rol y organización.”
  - “Solo el conocimiento aprobado alimenta al agente; lo que falta se escala.”
  - “Cada contacto tiene consentimiento registrado, fuente y baja funcional.”
  - “Los reintentos no duplican correos ni registros.”
  - “Cada reporte declara su fuente, periodo y límites.”
- **Planes y precios vigentes** (Hermes + Growth unificados: $299 / $699 / Enterprise a medida; RWA: $999 / $2,499 / Enterprise a medida).
- **Límites y avisos legales:** no garantizamos ventas/prospectos/visitas/rendimientos/liquidez; no sustituye asesoría legal/fiscal/financiera; estructura sujeta a revisión legal.
- **Prueba de 72 h:** sin tarjeta; aprobación humana; preservación de datos al terminar.
- **Canales de contacto:** formulario, correo `soporte@pandoras.finance`, WhatsApp con horario/atención real (sin prometer 24/7).
- **Contenido educativo AEO** (aprendizaje) y casos **solo** con permiso y cifras verificadas con fecha.

## 2. NO va en landings (se queda en docs/interno o requiere gate)
- Arquitectura y modelo de autoridad interno (p. ej. “Identity → Context → Capability → Policy → Resource Scope → Execution”), nombres de tablas, esquemas, colas, locks, hashes, firmas internas, HMAC, IPFS/Pinata/Kubo, EIP-712/EVM, proveedores, modelo de prompts, scoring, reglas de calificación, umbrales y configuración.
- Detalles de “cómo” se protege/implementa: vault por niveles, hidratación, webhooks firmados, despliegue determinista, base de datos concreta, topología de servicios.
- Precios internos de costo, márgenes, comisiones de partners, presupuestos de pauta de clientes, CLABEs/cuentas bancarias reales, tokens/llaves, URLs internas de admin, datos de otros tenants.
- Cifras o casos de clientes sin autorización escrita (por eso hoy las landings muestran un bloque “Fase fundadora” genérico en vez del caso S'Narai).
- Métricas privadas de rendimiento, promesas de resultados, tasas de conversión estimadas, rendimientos o “condiciones que no volverán”.
- Procesos internos de operación/cierre (flujo de aprobaciones, QA, playbooks, persuasión, criterios de scoring).

## 3. Dónde vive cada capa
| Capa | Ubicación | Acceso |
|---|---|---|
| Landings públicas (Hermes, Growth, RWA) | `apps/nextjs/src/lib/verticals/content.ts` + `VerticalLanding.tsx` | Público |
| AEO / aprendizaje | `apps/nextjs/src/lib/content/aeo-articles.ts` | Público |
| Landing de acceso `/v3` | `apps/nextjs/src/app/v3` (sanitizada, `noindex`, fuera de sitemap) | Público no indexado |
| Docs para desarrolladores / API | `/developers/docs`, `/docs` (o repo privado) | Público controlado |
| Estrategia, persuasión, playbooks, packs de cliente | `docs/INTERNAL-*`, `docs/CELESTE-*`, `packages/hermes-core/src/packs/*` | Interno |
| Operación de cierre/onboarding/pagos | `docs/INTERNAL-OPERACION-CIERRE-CLIENTES-2026-12.md` | Interno |

## 4. Regla de revisión antes de publicar una pieza o cambio de landing
1. ¿Dice **qué** logra el cliente sin explicar **cómo** se implementa?
2. ¿Cada afirmación es verdadera y defendible con evidencia o documento?
3. ¿Evita precios/rendimientos/promesas no verificadas?
4. ¿Evita nombres de clientes, cifras o capturas sin permiso?
5. ¿El CTA y el siguiente paso son reales (sin SLA inventado)?
6. ¿El copy está en el idioma correcto y suave para ambos idiomas (ES/EN)?

## 5. Cambios aplicados en esta ronda (2026-12-18)
- Landings reescritas con bloques “Confianza que se puede verificar” en lugar de secciones CTO con arquitectura interna.
- RWA sin EIP-712/EVM/IPFS/deploy determinista en público; se comunica “firma electrónica con evidencia verificable”, “expediente”, “registro”, “portal”.
- Hermes/Growth sin Identity→Policy, HMAC, vault, Drizzle/Neon, idempotencia técnica detallada.
- Caso S'Narai retirado de las landings (reemplazado por bloque “Fase fundadora”).
- `/v3` sin actividad simulada de wallets; claims de urgencia/retorno neutralizados; `noindex` y fuera de sitemap.
