# Retiro de duplicados — 2026-12-12

Aplicación del veredicto RETIRAR de `docs/AUDITORIA-CONTENIDO.md` sobre `content_publications` y `x_posts`.
Sin commit, sin push, sin deploy.

## 1. Criterio elegido

`status = 'skipped'` + `approved = false`.

Por qué:

- Ambos CHECK permiten `'skipped'`:
  - `content_publications_status_check`: `pending | publishing | published | failed | skipped`
  - `x_posts_status_check`: los mismos cinco valores
- Los dos publicadores exigen `status = 'pending' AND approved = true`:
  - `apps/dashboard/src/lib/content/publisher.ts` (cron de Vercel)
  - `apps/dashboard/src/lib/content/x-publisher.ts`
  Con una sola de las dos condiciones apagada, la pieza no sale. Se apagan las dos.
- `approve-batch` sólo actualiza filas `status = 'pending'`, así que una pieza retirada no se puede re-aprobar por accidente desde la UI.
- No se borra ninguna fila.
- No se muta el copy: `x_posts` no tiene `caption` sino `text`, y prefijar `[RETIRADA]` habría obligado a reescribir contenido para revertir. El estado es el registro canónico.
- No se tocan las `published`.

## 2. Alcance

86 veredictos RETIRAR. Sólo 75 se pueden aplicar a filas existentes:

| Grupo | Piezas | Acción |
|---|---|---|
| Filas `pending` en base | **75** | `status='skipped'`, `approved=false` |
| Posts X ya publicados (`X01`–`X09`) | 9 | intactos por la regla «no tocar publicadas» |
| Reels no cargados (`doc-02`, `doc-03`) | 2 | no existen en `content_publications`; nada que marcar |
| **Total** | **86** | |

Los 75: 34 de `content_publications` (13 reels, 2 carruseles, 19 historias) y 41 de `x_posts`.

Los 18 GUARDAR y las 64 PUBLICAR no se tocaron.

## 3. Conteos

| Tabla | Estado | Antes | Después |
|---|---|---:|---:|
| `content_publications` | `pending` | 65 | **31** |
| | `skipped` | 0 | **34** |
| | `published` | 8 | **8** |
| `x_posts` | `pending` | 69 | **28** |
| | `skipped` | 0 | **41** |
| | `published` | 9 | **9** |

Piezas activas (`status='pending' AND approved=true`), fechas en `America/Mexico_City`:

| Tabla | Activas | Primera | Última |
|---|---:|---|---|
| `content_publications` | 31 | 2026-12-13 | 2027-02-17 |
| `x_posts` | 28 | 2026-12-23 | 2027-01-22 |
| **Conjunto** | **59** | **2026-12-13** | **2027-02-17** |

## 4. Cómo se revierte

```bash
cd /Users/Marco/orca/workspaces/saaspandoras/dulse
set -a; source /Users/Marco/Documents/Company/Crypto/Pandoras/DApps/saaspandoras/saaspandoras/.env.local; set +a
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/content/revertir-duplicados-2026-12-12.sql
```

`revertir-duplicados-2026-12-12.sql` contiene los 75 `id` con sus valores originales de `status`, `approved`, `approved_by`, `approved_at` y `updated_at`. Sólo actúa donde hoy hay `status='skipped'`; si una fila cambió después, no la pisa.

Verificación de la reversión: ejecutada dentro de una transacción y deshecha con `ROLLBACK` (`UPDATE 34`, `UPDATE 41`); los conteos quedaron iguales. No se dejó el cambio aplicado.

Para re-aplicar: `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/content/retirar-duplicados-2026-12-12.sql` (idempotente: segunda corrida afecta 0 filas, las guardas de integridad siguen pasando).

## 5. Sobre el supuesto desfase de +1 día

No existe. Se midió contra `out/schedule.json` y la base:

- 51 de 51 filas del manifiesto presentes en base están a las **20:00 `America/Mexico_City`** del día del calendario.
- `2026-12-06T20:00:00-06:00` se guarda como `2026-12-07 02:00:00+00`: es el mismo instante, y en UTC cae al día siguiente.
- El «+1 día» venía de comparar `scheduled_at::date` (UTC) contra la fecha local del manifiesto.

Por eso **no se restó ningún día**. Hacerlo habría movido las 73 filas seis horas antes y publicado el día equivocado.

Endurecido para que no vuelva a confundirse:

- `snarai-studio/scripts/export_manifest.py`: el offset ya no está escrito a mano (`-06:00`); se deriva de `ZoneInfo("America/Mexico_City")` y se verifica con ida y vuelta. Si el día local no vuelve igual, falla.
- `apps/dashboard/src/app/api/v1/admin/content/seed/route.ts`: rechaza (422) cualquier `scheduledAt` sin offset explícito. Antes, un valor sin zona se habría interpretado con el `TimeZone` de la sesión (GMT) y se habría guardado seis horas tarde.

## 6. Observación no corregida

`SER-serie-c5-plano-05..08` (2027-01-07 a 01-10) están en `out/schedule.json` pero no tienen fila en `content_publications`. Es una ausencia, no un desfase. No se insertó nada: cargar contenido es una decisión aparte.
