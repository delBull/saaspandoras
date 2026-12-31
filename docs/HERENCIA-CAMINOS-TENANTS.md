# Herencia a tenants · caminos de contenido, tareas, seguimiento y alertas

**Fecha:** 30 dic 2026. **Estado:** implementado lo marcado `[WIRED]`; lo demás es `SPEC` para el siguiente ciclo.
**Regla madre:** el tenant hereda **motores, flujos, plantillas y crons**; nunca credenciales, cuentas, audiencia, leads, entregables ni claims de otro tenant. Todo filtra por `canonical_org_id` / `organization_id`; el servidor resuelve la organización desde la sesión, nunca desde el body.

## 1. Qué es un “camino” (path) heredable

Un camino es un paquete de contenido con la misma anatomía que la Ruta Santa Claus de Pandora's:

```text
camino
├─ objetivo y vertical (Growth / RWA / Sistema / Filtro / Historia…)
├─ entregable de valor (PDF/plantilla) + keyword + landing /r/<org>/<kw>
├─ tanda de piezas (reels/stories/carrusel) con fechas y horas
├─ derivados por canal (X queue, Facebook queue, LinkedIn manual, HN/launch event)
├─ seguimiento (DM 2xx, landing 200, captura, CRM, próximo paso)
├─ alertas (runway + recommendations, Discord/Telegram)
└─ métricas (hook, retención, saves, comentarios keyword, DMs, capturas, sesiones)
```

Pandora's ya opera así (`content_publications`, `facebook_posts`, `x_posts`, `content_calendar_items`, `launch_events`, `blog_posts`, `projects.extra_config.community`). Un tenant usa **las mismas tablas y crons** con su propio `canonical_org_id` y su propia config.

## 2. Qué queda heredado y qué no

| Elemento | Se hereda | Dónde vive | Notas |
|---|---|---|---|
| Cola IG/stories/carrusel | Sí | `content_publications` | Gate `approved = true`; cron `publish-content`; aviso Discord al publicar |
| Cola Facebook | Sí | `facebook_posts` | Formatos post/photo/reel; cron `publish-facebook`; aviso Discord |
| Cola X | Sí | `x_posts` | OAuth y credenciales **por organización** (`integration_credentials`) |
| Blog | Sí | `blog_posts` + `blog-publish` | Auto-publica borradores con `scheduled_for` vencido y envía newsletter si hay audiencia/proveedor |
| Manuales LinkedIn/HN | Sí | `launch_events` + calendario | Avisos T-24 h/T-1 h por Discord/Telegram (cron `launches`) |
| Runway y alertas | Sí | `lib/content/runway.ts` + cron `content-runway` | Pandora's avisa al equipo; cada tenant recibe su aviso por `notifyTenant` **`[WIRED]`** |
| Recomendaciones de seguimiento y camino nuevo | Sí | `OrgRunway.recommendations` | Se muestran en alertas y en `ContentRunwayPanel` (portal y admin) **`[WIRED]`** |
| Keywords/entregables/DM | Sí, con config propia | `projects.extra_config.community` | Sin `keywords`/`deliverables` no se manda DM; no hereda PDFs de Pandora's |
| SEO/GEO/AEO | Motores y cron | `seo_visibility_snapshots`, `seo-visibility` | Cada tenant con su política conservadora (`docs/SEO-GEO-AEO-NUEVAS-RUTAS.md`) |
| Tareas/hermes follow-up | Parcial | `nexus_tasks`, `nexus_approvals`, `hermes_lead_qualifications` | `[SPEC]` crear tarea automática desde alerta de runway |
| Cuentas, tokens, audiencia, leads | **No** | — | Nunca se comparten |

## 3. Lo que se implementó en este turno (`[WIRED]`)

1. **Radar con recomendaciones**: `evaluateOrgRunway` calcula `recommendations` cuando hay canal en ámbar/rojo:
   - seguimiento: leads con `next_step_due_at` vencido y leads con contacto sin primer seguimiento (consulta agregada por org);
   - camino nuevo sugerido según canal (storytelling con regalo al final, cortar reel en post X, programar blog, newsletter, aprobar lote);
   - “aplicar por adelantado”: siguiente tanda antes de bajar de 7 días.
2. **Alertas a tenants**: cron `content-runway` usa `notifyTeamTelegram` para Pandora's y `notifyTenant(org, text)` para los demás tenants (canal propio; si no hay canal configurado devuelve `TENANT_CHANNEL_NOT_DELIVERED` y no marca la alerta, para reintentar).
3. **Panel en el calendario del portal**: `ContentRunwayPanel` ahora también se monta en `/portal/<slug>/calendar` y muestra las recomendaciones con enlace al calendario.
4. **Blog automático**: cron `blog-publish` (cada hora, `15 * * * *` en `apps/dashboard/vercel.json`) publica borradores con fecha programada vencida y llama a `sendBlogPostAsNewsletter` (idempotente por post/idioma). Si no hay audiencia o proveedor, el post queda publicado y el envío se reporta, no se inventa.

## 4. Flujo heredable para crear un camino nuevo (tenant)

1. **Elegir vertical y entregable**: el tenant define keyword propia, PDF/plantilla en su Blob y landing `/r/<org>/<keyword>`; se valida 200/200.
2. **Configurar DM**: `projects.extra_config.community` del tenant (`keywords`, `deliverables`, `dmTemplatesByKeyword` con `{{deliverableUrl}}`). Sin config, no hay DM.
3. **Armar la tanda**: 8 piezas madre (reels) + historias + carrusel, con fechas únicas por canal; derivados a X/Facebook/LinkedIn/HN.
4. **Aprobar**: cada pieza entra `approved = true` con actor humano; nada se publica sin ese gate.
5. **Programar en paralelo**: IG 19:00, FB día siguiente 12:00, X 09:00, LinkedIn manual y HN en `launch_events` (avisos T-24/T-1).
6. **Preflight**: PDF/landing 200, keyword configurada, UTM correcto, sin claims prohibidos, SEO/GEO/AEO revisado.
7. **Publicar**: crons `publish-content`, `publish-facebook`, `publish-x`, `blog-publish`; cada publicación avisa en Discord; fallos avisan por Telegram/canal del tenant.
8. **Seguimiento**: revisar DM 2xx (`social_dm_log`), leads con siguiente paso (`growth-followups`), capturas (`/c/<org>`), newsletter (`newsletter_campaigns`).
9. **Radar**: cuando el runway entra en ámbar/rojo, el cron avisa con recomendaciones de seguimiento y camino nuevo; el equipo/tenant aprueba la siguiente tanda.

### Preguntas que Hermes debe hacer antes de cerrar un camino
- ¿Todos los leads que comentaron la keyword tienen siguiente paso, dueño y fecha (`marketing_leads.next_step*`)?
- ¿Hubo DMs fallidos o `SKIPPED_NO_DELIVERABLE` en la tanda?
- ¿La landing y el PDF siguen respondiendo 200?
- ¿El blog/newsletter de la tanda ya salió o quedó borrador?
- ¿Qué canal quedó en ámbar/rojo y qué camino nuevo se aplica por adelantado?

## 5. Pendiente (`[SPEC]`, siguiente ciclo)

1. **Resolver de metodología por tenant** (`projects.tenant_runtime_config.content.methodology`, ya especificado en `docs/METODOLOGIA-CONTENIDO-HERMES.md`): todavía no existe endpoint/UI.
2. **Botón “Nuevo camino” en el portal**: wizard que cree borradores (reels/stories/carrusel + X + launch events) a partir de una plantilla, con `approved=false` hasta revisión humana.
3. **Tareas automáticas desde alerta**: crear `nexus_tasks` (o tarea de portal) cuando el radar marque ámbar/rojo, asignada al responsable del tenant, con enlace a calendario/pipeline; hoy la recomendación viaja en el aviso y en el panel, no como tarea persistida.
4. **Follow-up proactivo de Hermes**: cron que pregunte por el seguimiento de la última tanda (leads sin próximo paso, DMs fallidos) y lo registre como tarea.
5. **Blog/newsletter automáticos para tenants**: el cron ya es multi-org; falta que el portal permita programar fecha desde la UI del tenant y mostrar el resultado del envío.
