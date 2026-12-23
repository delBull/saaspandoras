# Pandora's · Perfil IG, links y bienvenida de Hermes por WhatsApp (2026-12-22)

**Estado:** propuesta (`SPECIFICATION ONLY`). No se modificó el perfil de Instagram ni el flujo de WhatsApp; el número maestro configurado es `5213221374392` (`NEXT_PUBLIC_WHATSAPP_BUSINESS_PHONE`).

## 1. Perfil de Instagram

**Nombre:** `Pandora's · Growth OS`

**Bio propuesta (126 caracteres):**

```text
Infraestructura para operar negocios y activos reales.
Hermes · Growth · RWA
Elige tu camino o escríbenos por WhatsApp.
```

**Link en bio (fase 1):**

```text
https://pandoras.finance/v3?utm_source=instagram&utm_medium=organic_social&utm_campaign=pandoras-umbrella-2026-12&utm_content=ig-bio&utm_term=umbrella
```

- `/v3` es la landing activa de campaña (200).
- En IG solo hay un link en bio: el segundo acceso (WhatsApp) se promueve con sticker de enlace en historias, destacado “WhatsApp” y CTA en reels.
- **Fase 2 recomendada:** hub `/links` o `/c/pandoras` con selector de camino (Hermes / Growth / RWA / WhatsApp) y un solo link en bio con UTM. Hoy `/c/pandoras` existe pero es captura de correo, no selector; no inventar que ya hace eso.

**WhatsApp directo (para historias/destacados/CTA):**

```text
https://wa.me/5213221374392?text=Hola%2C%20vengo%20de%20Instagram.%20Quiero%20saber%20c%C3%B3mo%20opera%20Pandora%27s.
```

Regla: no prometer respuesta automática si el flujo no está activo; primero aprovisionar a Hermes.

## 2. Hermes en WhatsApp para leads nuevos de IG y otras redes

### Lo que existe hoy

- El número maestro de Pandora's ya enruta al **Hermes Cognitive Runtime** (`apps/dashboard/src/lib/whatsapp/dispatcher.ts`).
- Existe bienvenida determinista **solo** para contactos de Deal Pod (`nexus_pod_contacts`, `contact-welcome.ts`). Un lead nuevo de IG que no es ficha de pod **no** tiene hoy una bienvenida garantizada: depende del runtime/LLM.
- Los leads de landing pueden enriquecerse con `LeadContextResolver` si ya existen; `source`/UTM en el primer mensaje no se garantiza.

### Flujo propuesto (aditivo, sin crear otro subsistema)

1. **Entrada reconocible:** link `wa.me` con prefijo `Hola, vengo de Instagram...` o captura del `utm_source`. Guardar en el lead: `source=instagram`, `utm_campaign`, `utm_content`, `keyword` si viene.
2. **Bienvenida determinista** (primera vez del número, con cooldown/idempotencia, igual que la bienvenida de pods):
   - “Hola, soy Hermes, de Pandora's. Gracias por escribir desde Instagram.”
   - “Para orientarte sin vueltas, ¿qué te trae hoy?” con 3 opciones:
     - `OPERACIÓN` — ordenar captación, CRM y seguimiento (Hermes / Growth)
     - `ACTIVO` — revisar un activo real y su due diligence (RWA)
     - `SOLO_INFO` — conocer cómo opera Pandora's
3. **Preguntas de perfil (máximo 3, conversacionales):**
   - ¿Cuál es tu rol? (dueño/operador, desarrollador, inversionista, equipo comercial, otro)
   - ¿Qué quieres resolver y en qué plazo? (texto libre; opcional etapa de empresa/proyecto)
   - ¿Quieres que te comparta el siguiente paso por aquí o prefieres correo? (consentimiento explícito para seguimiento)
4. **Clasificación y siguiente paso:**
   - `OPERACIÓN` → entregable de valor de `SISTEMA` o `GROWTH` + landing `/es/hermes` o `/es/growth`; si hay interés real, ofrecer prueba/diagnóstico.
   - `ACTIVO` → checklist RWA + `/es/rwa/aplicar`; no prometer liquidez ni rendimiento.
   - `SOLO_INFO` → enviar `/v3` y dejar puerta abierta; no insistir.
   - Si pide precio/condiciones de un caso concreto o hay señal de compra → **escalar a humano** y registrar.
5. **Registro y seguridad:** guardar ficha/etiquetas en CRM (`marketing_leads` o `nexus_pod_contacts` según corresponda), consentimiento separado de atribución, deduplicación por `messageId`, rate limit existente, sin mezclar tenants; no usar prompt/UI como autoridad.
6. **Mensajes aprobados:** usar `dmTemplatesByKeyword` de `projects.extra_config.community` como base y añadir plantillas de bienvenida/preguntas (`whatsappWelcome`/`whatsappQualification`) cuando se apruebe; no hardcodear claims en el LLM.

### Qué NO prometer

- No “te respondo 24/7 en segundos”, no precios, no rendimientos, no cierres automáticos, no “te agendo” sin autorización humana.
- No decir que el bot “es un asesor financiero”. Hermes orienta y prepara; la persona decide.

## 3. Orden recomendado para implementar

1. Aprobar bio y link de IG (manual en la app, Marco).
2. Aprobar copy de bienvenida y 3 preguntas (tabla anterior).
3. Implementar la bienvenida determinista y el registro de perfil como extensión de `dispatcher.ts` / `contact-welcome.ts` con tests; no crear flujo paralelo.
4. Cargar plantillas aprobadas en `projects.extra_config.community` y probar con un número QA antes de abrir tráfico desde IG.
5. Recién entonces usar `wa.me` en historias/destacados y CTA del perfil.
