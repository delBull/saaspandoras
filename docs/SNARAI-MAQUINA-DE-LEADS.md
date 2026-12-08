# S'Narai: qué tenemos para conseguir clientes y qué falta

Revisión del 8 dic 2026 cruzando el código con la base de producción. Sin deploy.
Sustituye en la parte de prospección al documento
`HERMES-SCRAPING-FEASIBILITY.md` (22 nov), que describía como "por construir" algo
que ya existe.

---

## 1. Inventario, con evidencia

| Pieza | Estado | Evidencia |
|---|---|---|
| Módulo de prospección (4 fuentes, dedupe, extracción con evidencia literal) | **IMPLEMENTADO** · 1,566 LOC | `lib/prospecting/{runner,extract,http,repo,spec,text-to-spec}.ts` + `sources/{corporate,sec,press,search}.ts` |
| Bandeja de aprobación (API) | **IMPLEMENTADO** | `POST /api/nexus/prospects/[id]/approve` y `/reject` |
| Worker de recolección | **IMPLEMENTADO — NO PROGRAMADO** | `/api/cron/prospects` existe; **no está en `vercel.json`** |
| Bandeja de aprobación (pantalla) | **FALTA** | no hay `page.tsx` bajo `nexus/prospects` |
| Fuente `search` (Brave) | **DESACTIVADA** | `BRAVE_SEARCH_API_KEY` no está en Vercel producción |
| Programa de email de S'Narai (12 correos, 4 meses) | **IMPLEMENTADO — NO CABLEADO** | `packages/shared/src/email-engine/templates/narai/program.ts` |
| Runner de secuencias (`triggerDay`) | **FALTA** | `LEAD_SEQUENCE` no lo importa nadie |
| Consentimiento y envíos | **TABLAS VACÍAS** | `email_consents` 0 · `email_sends` 0 |
| Envío real de correo | **LISTO** | `RESEND_API_KEY` y `RESEND_FROM_EMAIL` en producción |
| Captura de correo (landing) | **IMPLEMENTADO** | `/api/newsletter-subscribe` escribe `newsletter_subscribers` y avisa a Discord |
| Suscriptores capturados | **0** | `newsletter_subscribers` vacía: nunca se ha usado de verdad |
| IG → DM → WhatsApp | **CABLEADO Y USADO** | `projects.extra_config.community` con plantillas y `+18336529213` |
| WhatsApp de tenant | **CABLEADO** | ver `WHATSAPP-SNARAI-APROVISIONAMIENTO.md` |
| Discord con invitaciones atribuidas | **CABLEADO** | 13 canales, invitaciones por fuente |
| Credencial de visitante off-chain | **CABLEADO** | `/api/v1/discord/link` |

Datos reales hoy:

```text
marketing_leads        76   (37 sin origen · 16 meta_ads · 15 hermes_whatsapp · 6 referral · 2 organic)
nexus_prospects         4   (sec ×3, press ×1 · todos NEW · confianza 46–76 · 0 con correo)
hermes_conversations  567   (organization_id = snarai)
```

## 2. La conclusión incómoda

**No falta un scraper. Falta un embudo.** La recolección ya existe y hasta corrió
una vez; lo que no existe es lo que pasa después: nadie revisa los prospectos, no
hay pantalla, no hay correo que salga y 37 de 76 leads no dicen de dónde
vinieron.

Construir más recolección empeoraría el problema: más materia prima sin proceso.

## 3. El embudo que sí se puede cerrar con lo que hay

```text
                    ┌─ family offices ─────────────────────────────┐
                    │ recolección (ya existe) → nexus_prospects    │
                    │ → bandeja → aprobación humana → envío manual │
                    └──────────────────────────────────────────────┘

                    ┌─ comunidad ──────────────────────────────────┐
reel "comenta SNARAI" → DM (ya existe) → correo (consentimiento)     │
   → programa de 12 correos (escrito) → WhatsApp (ya existe)         │
                    └──────────────────────────────────────────────┘
```

Los dos caminos comparten tres piezas que ya están: `marketing_leads` como libro
de contactos, Discord para avisar, y WhatsApp como cierre.

### 3.1 Family offices: lo que hay que corregir antes de escalar

Los 4 prospectos que salieron son malos por diseño, no por el código:

```text
DiamondRock Hospitality · ASSOCIATED BANC-CORP · Comstock Holding
```

Son REITs y bancos cotizados, no family offices. La causa: el job se creó con
`query: "hotel acquisition Mexico family office"` y sin `requireEmail`, así que
SEC y prensa devolvieron lo que tenían a mano.

Correcciones concretas:

| Ajuste | Por qué |
|---|---|
| `BRAVE_SEARCH_API_KEY` | la fuente `search` es la única que encuentra "family office" en la web abierta; hoy está apagada |
| `rules.requireEmail: true` | sin correo, un prospecto no sirve para acercarse |
| `excludeDomains` + exclusión de cotizadas (SEC) para la puerta `MX_FAMILY` | una family office no cotiza |
| `doors: ["MX_FAMILY","PATIENT_CAPITAL"]` y keywords en español | el mercado objetivo es México y LATAM |
| colección nueva: agendas de conferencias (IHIF, ALIS, Meet the Money) | es donde están los nombres con cargo; hoy **no existe** como fuente |

## 4. Orden de trabajo propuesto

| # | Pieza | Impacto | Esfuerzo | Depende de |
|---|---|---|---|---|
| 1 | Runner de email: consentimiento + baja + idempotencia | **alto** | 1 día | nada |
| 2 | `BRAVE_SEARCH_API_KEY` + spec de family offices | alto | 2 h | tu llave de Brave |
| 3 | Pantalla de bandeja de prospectos | medio | 4 h | nada |
| 4 | Cron de prospección 1×/día | medio | 15 min | 2 y 3 |
| 5 | Aviso "lead sin respuesta en 60 min" a Telegram | **alto** | 3 h | nada |
| 6 | Captura de correo en el cierre de los reels | medio | 2 h | 1 |
| 7 | Atribución obligatoria al crear lead | medio | 1 h | nada |

Los puntos 1 y 5 son los que mueven la aguja. El 2 y el 4 son casi gratis una vez
que exista la llave.

## 5. Reglas que no se rompen

- **Correo a family offices: siempre aprobado por una persona.** El programa de
  12 correos es para quien dio su correo; un prospecto institucional no lo dio.
  Automatizar ese envío convertiría el dominio en spam.
- Sin `source_url` no hay prospecto. Ya está implementado en el runner.
- Sin consentimiento registrado no hay secuencia. Es la tabla que está vacía.
- La baja en un clic va en todos los correos: hoy el pie no la tiene.

## 6. Decisiones que necesito

1. **Llave de Brave Search** (`BRAVE_SEARCH_API_KEY`). Sin ella, la prospección
   se queda en SEC y prensa, que es donde salieron los REITs.
2. **Dominio de envío**: hoy todo sale de `noreply@pandoras.finance`. ¿Se usa un
   subdominio de S'Narai (`correo@snarai...`) o se queda en Pandora's?
3. **Quién aprueba** los prospectos y los envíos institucionales: ¿tú, o el
   agente de S'Narai con tu visto bueno por Telegram?

Con esas tres respuestas, los puntos 1 y 2 del orden de trabajo se pueden cerrar
esta semana.
