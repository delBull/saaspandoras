# Staging local gratuito (sin producción)

Objetivo: levantar un entorno aislado en el Mac, sin Railway, sin Vercel y sin tocar Neon de
producción. **No ejecutado aún**; pasos para cuando se apruebe.

## Requisitos ya verificados

- Postgres local: `/opt/homebrew/bin/initdb`, `postgres`, `pg_ctl`, `psql`.
- Node `v24.3.0`.
- `apps/dashboard/drizzle.config.ts` usa `packages/db-core/src/schema.ts`.

## Pasos propuestos

```bash
# 1. Cluster temporal (puerto propio, fuera de 5432)
PG_DIR=/tmp/pandoras-agent-pg
initdb -D "$PG_DIR" --auth=trust
pg_ctl -D "$PG_DIR" -o "-p 55432" -l "$PG_DIR/postgres.log" start
createdb -h 127.0.0.1 -p 55432 pandoras_agent
DATABASE_URL="postgresql://127.0.0.1:55432/pandoras_agent"

# 2. Esquema completo desde Drizzle
cd apps/dashboard
DATABASE_URL="$DATABASE_URL" bunx drizzle-kit push

# 3. Sembrar tenant temporal (script de seed propio, no reutilizar datos productivos)
#    HERMES + GROWTH_OS + TOKENIZATION/DEV_ACCESS, roles owner/admin/viewer, datos sintéticos.

# 4. Variables locales (NO copiar secretos de producción)
#    DATABASE_URL=postgresql://127.0.0.1:55432/pandoras_agent
#    PORTAL_JWT_SECRET / NEXTAUTH_SECRET / PORTAL_SESSION_SECRET = secretos locales de prueba
#    NEXT_PUBLIC_APP_URL=http://localhost:3100
#    (sin RESEND_API_KEY; en desarrollo magic-link devuelve magicLink en el JSON)

# 5. App local
cd apps/dashboard && PORT=3100 bun run dev
# o build local + start

# 6. Testers (cuando se instale web-agent-testers)
#    wat start http://localhost:3100 --as nadia --goal "..."
#    block_hosts: app.posthog.com graph.facebook.com api.resend.com api.telegram.org wa.me
```

## Login de prueba sin correo

En `next dev`, `POST /api/v1/portal/magic-link` devuelve `magicLink` (y el login lo muestra)
cuando `NODE_ENV=development`, por lo que no se requiere Resend ni buzón real. Alternativa:
sembrar un token de portal de prueba firmado con el secreto local y abrir
`/portal/login?token=...&return=/portal/{{TENANT_SLUG}}/overview`.

## Limpieza

- Detener Next y `pg_ctl stop`; borrar `$PG_DIR` y archivos temporales.
- Borrar `web-agent-testers/signin/` y cualquier tenant/API key de prueba.
- Nunca apuntar `DATABASE_URL` a Neon producción durante este flujo.


## Notas reales de la primera ejecución local (2026-12-24)

- `drizzle-kit push` puede fallar por índices únicos duplicados (`nexus_collaborators_email_unique`, `nexus_collaborators_token_unique`): usar copia temporal del schema o aplicar migraciones SQL equivalentes.
- Aplicar tablas SQL-only que no están en Drizzle (p. ej. `0132_magic_link_limit.sql` → `portal_magic_link_limits`).
- `next dev` puede fallar por rutas dinámicas conflictivas (`api/v1/tenant/[tenantId]` vs `[tenantSlug]`); no está resuelto en código. Para un piloto se puede mover temporalmente una ruta y restaurar, o usar build/start.
- Elegir puerto libre (3100 puede estar ocupado).
- WebKit/iPhone no carga `http://localhost` si la app manda CSP `upgrade-insecure-requests`: usar Chromium para el piloto local o montar HTTPS local con certificado confiable.
- El dev server puede tardar 10–100 s en la primera compilación de cada página y consumir ~4 GB; para testers conviene un build/start o paciencia en `wat goto`.
