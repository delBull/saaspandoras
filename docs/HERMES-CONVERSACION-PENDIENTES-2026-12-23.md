# Hermes · revisión de conversación, notas de voz, límites y pendientes (2026-12-23)

Fuente revisada: `hermes_conversation_messages` y `whatsapp_messages` de la conversación `conv_wa_pandoras_5213222741987_hermes` del 22 dic 2026, ~20:31–20:39 CDMX. **No se ejecutó nada sobre Sofía ni su contrato.**

## 1. Qué sí quedó registrado

Mensajes/pedidos identificados en la conversación:

1. **Forge (tenant externo) — Concept2:** anotar para mañana la tarea de implementar la función para conectar la remadora Concept2 de CrossFit en la aplicación de Forge.
2. **Prueba de notificaciones:** probar 3 canales/formatos (push directo WhatsApp, briefing, alerta programada) y una cuarta validación para Nexus Telegram App.
3. **Programación de avisos:** dejar programado el aviso de Forge y revisar notificaciones para Nexus Telegram App y flujos sistemáticos.
4. **Fallback:** si falla WhatsApp/Nexus, disparar por webhook de Discord (canal de alertas Pandora y/o canal del equipo según corresponda).
5. **Nota de voz sobre una “necesidad específica”:** el texto posterior pide revisarla para una tarea de mañana, aclarando que **no se toque Sofía ni su contrato** hasta entonces.

## 2. Límites reales encontrados (lo que Hermes dijo vs. lo que hay)

| Punto | Lo que dijo Hermes | Estado real verificado |
|---|---|---|
| “Registré la directiva / nota de seguimiento” | Dijo que la registró | No hay fila en `hermes_canonical_memory` (0) ni en `hermes_briefings` (0). `hermes_jobs` sólo tiene 26 registros históricos de pruebas de Telegram, no un job nuevo de Forge. La “nota” vive sólo en la conversación. |
| “Puedo disparar push vía API de WhatsApp” | Lo marcó 🟢 capaz | El dispatcher puede responder dentro de la conversación; **no** hay envío proactivo programado a una hora desde WhatsApp. Un push fuera de la ventana de 24 h requiere plantilla aprobada y flujo de envío explícito. |
| “Alerta específica programada” | La marcó 🟡 parcial | No existe un scheduler de mensajes de Hermes por WhatsApp; los avisos reales que existen son crons (`/api/cron/launches`, `service-health`, `lead-sla`, `growth-followups`, `weekly-digest`) y `hermes_jobs` no mostró un job nuevo. |
| “Validación Nexus Telegram App” | Dijo que podía inyectar tareas | TMA usa `TELEGRAM_TEAM_BOT_TOKEN` para autenticar; no hay una herramienta de conversación WhatsApp que cree tareas/eventos en Nexus TMA. |
| Fallback Discord | Dijo haberlo integrado al plan | El código **sí** tiene fallback: `notifyTeamTelegram` cae a `DISCORD_WEBHOOK_PANDORAS_ALERTS` / `DISCORD_WEBHOOK_URL` si Telegram entrega 0; `launches.ts` prefiere Discord. El token nuevo de Telegram ya está en Vercel pero **falta deploy**; el webhook Discord está cifrado en Vercel y no se puede leer/verificar desde local. |
| Briefing / directorio de pods | Lo mostró como “listo” | El directorio se inyecta como contexto en cada turno, pero **no** es una tarea persistente ni un briefing programado. |

Conclusión: Hermes respondió como **memoria/borrador en la conversación**, pero las “4 pruebas” fueron en gran parte simulación textual; lo único operativo hoy es el canal de conversación WhatsApp y los crons/notificaciones existentes.

## 3. Notas de voz

- `whatsapp_messages` registró **7 mensajes `audio`** en esa conversación (22 dic, 20:31–20:39 CDMX), con `body` vacío y sin media ID guardado.
- `hermes_conversation_messages` tiene **6 turnos USER**; faltaba la transcripción de uno de los audios.
- **Audio local recuperado y transcrito** (`/Users/Marco/Downloads/WhatsApp Ptt 2026-12-22 at 8.37.51 PM.ogg`, con Gemini `gemini-3.5-transcribe`): la tarea faltante era terminar la programación de los **agentes locales en la Mac Mini con Sofía** para monitorear seguridad, eficiencia, decadencias, fallos (incluido WhatsApp), estrés tests y monitoreos diarios, de forma local para no gastar, y detectar errores/fallas/brechas antes de que cualquier usuario las note. No era tocar Sofía ni su contrato.
- Transcripción registrada como tarea en `hermes_personal_reminders`.

## 3.b Recordatorios personales implementados (2026-12-23)

Se agregó capacidad real para que el Jefe registre recordatorios personales desde WhatsApp:

- Tabla `hermes_personal_reminders` (independiente de `launch_events`, `nexus_tasks` y contenido de Pandora's).
- Comandos deterministas en el dispatcher de WhatsApp (sólo Boss):
  - `Hermes, recuérdame: <texto> | <fecha y hora> | <canales>`
  - `Hermes, mis recordatorios`
  - `Hermes, cancela recordatorio <id o texto>`
- Canales: `whatsapp`, `discord`, `email`, `nexus` (o `todos`). Default si no se especifica: `whatsapp`.
- Cron nuevo `/api/cron/hermes-reminders` (cada 5 min) despacha los vencidos y guarda `channel_results`, `sent_at`, `last_error`; `status` pasa a `sent`, `partial` o `failed`.
- Recordatorios iniciales creados para hoy 23 dic CDMX:
  1. Validar fallback de notificaciones (12:30)
  2. Forge · conectar remadora Concept2 de CrossFit (18:00)
  3. Mac Mini · agentes locales con Sofía (18:05)
- Requiere deploy para producción; el envío email usa `PERSONAL_REMINDER_EMAIL`/`ADMIN_EMAIL`/`NEXUS_ADMIN_EMAIL` y Resend; WhatsApp push fuera de ventana de 24 h puede requerir plantilla aprobada (se reporta `partial`/`failed`, no se finge entrega).

## 4. Pendientes derivados

| Tarea | Estado | Siguiente paso |
|---|---|---|
| **Forge · conexión Concept2 CrossFit** | `NOT STARTED` (tenant externo; no está en Hermes) | Revisar repo Forge y definir alcance: modelo de datos, API/PM5/Concept2 Logbook, pantalla y prueba. No hay implementación de `concept2`/`rower` encontrada en grep inicial de `forge-os`. |
| **Validación fallback notificaciones** | `PARTIAL` | Deploy para activar `TELEGRAM_TEAM_BOT_TOKEN` nuevo; probar envío real a Marco y fallback Discord; verificar `DISCORD_WEBHOOK_PANDORAS_ALERTS`. Hoy sólo Marco tiene `telegram_user_id` entre colaboradores activos de pandoras. |
| **Nota de voz “necesidad específica”** | `RECUPERADA` | Era la tarea de agentes locales en Mac Mini con Sofía; registrada en `hermes_personal_reminders` (18:05 CDMX). |
| **Pods: Celeste/Annie** | Pendiente de negocio | Confirmar fracciones, anticipos, activos de marca y gate WhatsApp (no ejecutado por Hermes). |
| **Keeper/Luis** | Pendiente de acceso | Faltan accesos VPS/BD. |
| **Kukaramakara/Edu** | Pendiente de Marco | Definir condiciones comerciales/beneficios; Hermes no puede concederlos. |
| **Norte Editorial/Susana** | Pendiente de acceso | Faltan accesos hosting/BD. |
| **Flujo leads/directivas** | Por revisar | Alinear atención y seguimiento a directivas actuales; no se ejecutó en esta revisión. |

## 4.b Bienvenida/calificación de leads (implementada 23 dic)

- Módulo nuevo `apps/dashboard/src/lib/whatsapp/lead-qualification.ts` + tabla `hermes_lead_qualifications`.
- Se activa solo para leads nuevos que escriben al número maestro (no Boss, no colaborador, no ficha de Deal Pod) y sin conversación previa con Hermes.
- Flujo determinista: bienvenida → `OPERACIÓN / ACTIVO / SOLO_INFO` → rol → necesidad/consentimiento → CTA a landing según vertical.
- Guarda perfil declarado (topic, role, need, email si lo da, source) con expiración 24 h; no concede permisos ni promete resultados.
- **Pendiente:** puentear el perfil a `marketing_leads`/email sequence y probar con número QA; requiere deploy.

## 4.c Vigía Mac Mini (F0+F1) — estado recibido

Vigía operativo en `127.0.0.1:8795` (`~/vigia/vigia.py`, SQLite, LaunchAgent `com.bullslab.vigia`), 21 checks (20 OK, 1 warn, 0 crit), incidentes, alertas Telegram con botones, L1 auto-remediación y comandos del deck (`/status`, `/incidents`, `/why`, `/heal`). Warn actual: `security_ports` con opencode en `*:4096` (se cierra al reiniciar).
Datos que faltan de Marco: `HEALTHCHECKS_PING_URL` y `PANDORAS_DATABASE_URL` en `~/.openclaw/.env.secrets`. Sin ellos el dead-man y la verificación Neon quedan sin configurar.

## 5. Qué se puede hacer ahora

- Documentar la tarea de Forge y abrir un plan de implementación (sin tocar código de Forge aún hasta confirmar alcance).
- Validar el fallback real tras deploy: Telegram team bot nuevo + Discord fallback.
- Pedir la nota de voz faltante o su resumen para convertirla en tarea concreta.
- No usar a Hermes como único registro persistente: las tareas operativas deben vivir en `launch_events`, `content_calendar_items`, pendientes de Content Studio o un documento/registro de tareas real.
