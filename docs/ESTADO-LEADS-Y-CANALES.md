# Qué tenemos y qué falta: alertas, WhatsApp, scraping y el Mac Mini

Revisión del 8 dic 2026, cruzando el código con la documentación ya validada del
repo (`HERMES-WHATSAPP-PRE-EXECUTION-ANALYSIS`, `HERMES-SCRAPING-FEASIBILITY`,
`COMMUNITY-PLAYBOOK`). **Sin deploy.**

---

## 1. El resumen de los lunes: a quién le llega

Hoy `notifyTeamTelegram` manda a los colaboradores **ACTIVE con Telegram vinculado
y rol de administración**. La base dice:

| Colaborador | Rol | Telegram |
|---|---|---|
| Marco Muñoz (#140) | SUPER_ADMIN | **vinculado** |
| Sofia (Executive AI) | ADMIN | sin vincular |
| Pablo Sepúlveda | ADMIN_OPERATIONS | sin vincular |
| valeria@pandoras.finance | ADMIN_OPERATIONS | sin vincular |
| Oscar Trueba | MARKETING | sin vincular |

**Conclusión: hoy le llega sólo a ti.** No a Hermes, porque Hermes no es un
colaborador con `telegramUserId`: es un bot.

### Lo que recomiendo

Un **grupo de Telegram** llamado `S'Narai · Ops` con:

```
tú + el bot de Hermes del tenant
```

y una variable `TELEGRAM_OPS_CHAT_ID` con el id del grupo. Ventajas:

- el resumen queda donde está la operación, no en tu chat personal;
- Hermes lo ve y puede responder o actuar sobre él;
- cuando entre otra persona al equipo, se une al grupo y ya recibe todo.

Cambio de código: mínimo, un `chatId` de grupo en lugar de iterar colaboradores.

## 2. WhatsApp con Hermes: está casi, falta aprovisionar

El dispatcher **ya está validado** (documentado el 23 nov, con evidencia):

```
webhook fail-closed        401 sin firma, 200 en verificación
ruta de producción         /api/whatsapp/simple   (Baileys deprecado)
aislamiento por tenant     runtime.respond({ organizationId })
token de salida por tenant sendReply con tenant.secrets
identidad                  jefe → colaborador → identidad canónica
```

### Lo que falta para S'Narai (comprobado hoy)

| Falta | Evidencia |
|---|---|
| **Credenciales de WhatsApp** | el `.env` de Pandora's **no tiene** `WHATSAPP_ACCESS_TOKEN`, `PHONE_NUMBER_ID` ni `VERIFY_TOKEN`; sólo Meta IG |
| **Conector por tenant** | `POST /api/v1/tenant/[id]/connectors/whatsapp` es un **stub**: devuelve éxito y sólo hace `console.log`, con un `TODO` |
| **Caso especial S'Narai en el provider** | `organizationName.includes('snarai')` para elegir modelo: con un tercer tenant hay que tocar código |
| **Ruido de alertas** | `DISCLOSURE_BLOCKED` emite CRITICAL por cada artefacto descartado |

### Decisiones que necesito

1. **¿El número 322 137 4392 se migra a WhatsApp Cloud API** (oficial, con
   plantillas y ventana de 24 h) o se queda como número personal? El oficial es
   el único que permite automatizar en serio; el personal (Baileys) viola los
   términos de WhatsApp y ya está marcado como deprecado en el código.
2. **¿Quién firma el mensaje?** Hermes con nombre del equipo, o "el equipo de
   S'Narai". Afecta las plantillas.

## 3. Scraping de family offices: ya hay plan, falta ejecutarlo

`HERMES-SCRAPING-FEASIBILITY.md` (22 nov) define todo:

```
fuentes    sitios corporativos · SEC/EDGAR · prensa de deals · agendas de conferencias
flujo      cron → fetch → extracción LLM → validación → nexus_prospects → aprobación humana
regla      sin fuente y fecha, el prospecto no entra
envío      humano, nunca automático
MVP        3 fuentes en 3–5 días
```

**Lo que falta construir**: tabla `nexus_prospects`, worker de recolección con
rate limit y `robots.txt`, deduplicación, y la bandeja de aprobación.

Encaja con lo que pediste: family offices con **cifras y paquetes concretos**, no
una lista genérica. El primer entregable honesto: 50 family offices con fuente,
cargo de corporate development y una pieza de posicionamiento por paquete.

## 4. Mac Mini: viable, pero no para lo urgente

Estado real: **apagado 8 días**, sin respuesta a Tailscale ni SSH.

### Para qué sí

```
renders de video (pesado en CPU)
scraping por lotes (muchas peticiones, poco urgentes)
lotes de LLM locales
```

### Para qué no

```
publicar a una hora exacta   → Vercel cron
recibir webhooks             → Railway
cosas que deben estar vivas  → Railway
```

### Si lo enciendes, mínimos para que sirva

1. Tailscale al arrancar y sin suspensión de disco.
2. Un cron propio que avise a Telegram si el equipo lleva 10 minutos caído.
3. Los trabajos en cola idempotentes: si se apaga a media tarea, se reintenta.

Sin el punto 2 no sabes que está caído, y eso ya pasó: ocho días sin uso y nadie
lo notó.

## 5. Orden que propongo

```
1. grupo de Telegram con Hermes + TELEGRAM_OPS_CHAT_ID      (1 h)
2. credenciales de WhatsApp del tenant + conector real      (medio día)
3. fase 0 y 3 del documento de WhatsApp (provider y ruido)  (2 h)
4. MVP de scraping: 3 fuentes + nexus_prospects             (3–5 días)
5. Mac Mini: encenderlo y darle renders y scraping          (cuando digas)
```

## 6. Lo que no se toca

Kernel, identidad canónica, modelo de tenants, contratos de pago, flujos legacy
de WhatsApp y la ruta de bridge del webhook. Todo eso está validado y no hace
falta para lo de arriba.
