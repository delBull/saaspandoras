# Pandora's · Lista maestra de producción pendiente (2026-12-22)

Todo lo nuevo que falta producir o cerrar, con copy/ruta y estado. Sin inventar piezas ya hechas.

## 1. Instagram · 30 historias

- **Copy + storytelling + voz:** `content/instagram-facebook/pandoras/stories-2026-12/pack-borrador.md` (30 historias, 3 beats, CTA y landing por vertical).
- **Voz:** `Orus` para `hermes`; `Aoede` para `growth` y `rwa`.
- **Producción ReelsStudio (23 dic):** template `PandoraStoryOS.tsx` registrado; 30 presets/guiones validados; **21/30 audios + MP4 listos** en `out/pandoras/stories/` (`s01.mp4`–`s21.mp4`). **S22–S30 pendientes por cuota diaria TTS**; al restablecer: `bun run scripts/generate-pandoras-stories.ts --audio && ... --render`.
- **DB (actualizado 23 dic):** S01–S21 subidas a Blob y encoladas en `content_publications` (12:00 CDMX diario, 23 dic–12 ene); calendario S01–S30 recorrido +2 días (23 dic–21 ene); S22–S30 siguen DRAFT hasta tener audio/render.

## 2. Facebook · Reels

- **Reels listos:** 24 MP4 en `ReelsStudio/out/pandoras/` con voces Orus/Aoede y presets alineados.
- **Captions FB (4 caminos base):** `content/instagram-facebook/pandoras/reels-fb-captions-borrador.md`.
- **Publicación:** manual desde la página Pandora's; no hay cola `facebook_posts` ni publicador de video/reels.
- **Falta:** decidir si se publican los 4 base + variantes (manual) y, si se quiere automatizar, implementar `facebook_posts` + publicador de video/reels + métricas.

## 3. Keywords · entregables de valor

Borradores listos en `content/keywords/`:
- `sistema-autorizacion-humana.md`
- `filtro-calificacion-leads.md`
- `growth-atribucion-consentimiento.md`
- `rwa-due-diligence.md`

**Falta:** aprobar copy, diseñar PDF/landing de cada uno, publicar URL y sustituir el link de landing en `deliverables`/DM por el entregable + CTA.

## 4. Blog

- **Existentes:** 3 posts EN publicados (`79-cpu-hours`, `we-do-not-automate-linkedin`, `25-databases-one-setting`).
- **Falta:** deploy de `apps/blog` (hoy `/en/` y `/es/` dan 404), traducciones ES, sitemap/robots, y los 6 posts del plan `docs/PANDORAS-BLOG-TRIANGULACION-2026-12-22.md` con sus derivados sociales.

## 5. LinkedIn + HN (manual)

- Copys/media listos en `launch_events`; media de 25 eventos ya subida a Blob con URL pública.
- **Reagendados los 5 vencidos:** HN 23 dic 07:00; post 01 EN 23 dic 09:30; P02 23 dic 09:00; P01 24 dic 09:00; invitación 01 24 dic 10:00; comentario 01 28 dic 09:30 (CDMX).
- **Avisos Discord:** `launches.ts` ahora manda aviso completo a Discord (chunks) y resumen a Telegram; requiere deploy para producción.
- **Falta:** publicar manualmente llegada la fecha y marcarlos `published`/`skipped`.

## 6. Telegram

- Token del Nexus Team Bot (`pandorasNexus_bot`) actualizado en Vercel producción.
- **Falta:** deploy para activarlo; webhook del bot vacío (no necesario para `sendMessage`, sí para `/start`/TMA).

## 7. Otros pendientes

- Deploy de cambios SEO/copy/diseño/Content Studio/launches.ts (sin autorización aún).
- 5 pendientes operativos del Content Studio: `meta-pixel-capi`, `watchlist-captura`, `trial-reel-pilot`, `gsc-oauth` (S'Narai).
- Piloto Trial Reel manual documentado.
