# Pandora's · Content Workspace

Estructura para producir y publicar contenido **después** de cerrar código y deploy.
Toda pieza debe respetar los guardrails de `docs/PANDORAS-ESTRATEGIA-CONTENIDO-MULTICANAL-2026-12.md`:
qué hacemos sí, cómo interno no; sin promesas de rendimiento/ventas; sin cifras o casos sin permiso.

## Carpetas
- `linkedin/pandoras-page/` — página de empresa (umbrella, B2B/RWA).
- `linkedin/marco-founder/` — perfil personal de Marco (fundador / S'Narai); no se mezcla con la página.
- `x/pandoras-umbrella/` — cuenta X de Pandora's (hilos/posts umbrella + tenant spotlight etiquetado).
- `x/tenants/<tenant>/` — piezas de cada tenant (su marca y su proyecto; por ahora `snarai/`).
- `instagram-facebook/pandoras/` — macros, micros y carruseles; `seasons/` agrupa temporadas (T1 dueño del activo, T2 casos/operación, T3 comprador informado).
- `youtube/pandoras/` — demos y entrevistas; cortes verticales se reutilizan.
- `whatsapp-newsletter/hermes/` — edición semanal y flujos de conversación con consentimiento.
- `aeo/aprendizaje/` — artículos ES/EN (siguiente tanda pendiente de redacción).
- `calendar/` — planificación de temporadas y estado (fuente editable local: Content Studio).
- `_templates/` — plantillas de guion/copy por formato.

## Convención de archivo
`YYYY-MM-DD_<plataforma>_<lane>_<slug>.md` con frontmatter mínimo:
```yaml
status: idea | draft | approved | scheduled | published | skipped
platform: linkedin | x | instagram | facebook | youtube | whatsapp | newsletter | aeo
lane: umbrella | tenant | founder
account: "Pandora's (página)" | "S'Narai" | "Marco · founder"
season: "T1 · Dueño del activo"
pillar: "Atribución y CRM"
scheduled_at: "2027-01-05T09:00:00-06:00"
utm_campaign: "pandoras-li-t1-..."
```
Los borradores pueden vivir en Markdown; el calendario/estatus operativo se centraliza en
**Content Studio local** (`docs/PANDORAS-CONTENT-STUDIO-LOCAL-2026-12.md`), que se auto-refresca.

## Reglas rápidas
- **Lane claro:** umbrella ≠ tenant ≠ founder. Si se amplifica un tenant, etiquetar "Tenant spotlight".
- **UTM:** `utm_source=<platform>&utm_medium=organic&utm_campaign=<lane>-<season>-<slug>`.
- **No publicar** sin aprobación humana; LinkedIn es manual.
- **No promesas:** sin rendimientos, liquidez, ventas garantizadas, cupos ficticios ni urgencia falsa.
- **Privacidad:** no mostrar pantallas reales, datos de clientes, prompts, scoring, arquitectura ni secretos.
- **Medición:** cada pieza con enlace/UTM; reportar fuente y fecha; `N/D` si no hay dato.
