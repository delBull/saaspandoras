# Railway staging · checklist y bloqueo actual

## Estado verificado (2026-12-24, sólo lectura)

- `railway` CLI 5.90.8, sesión `donaldmatute8@gmail.com`.
- `railway list` no muestra `pandoras-production` ni `pandoras-staging`.
- No hay proyecto vinculado en este repo.
- `docs/RAILWAY-SERVICIOS.md` documenta un `pandoras-staging` histórico con `saaspandoras`,
  `deployer`, `bullslab-webhooks`, Postgres/Redis y servicios fallidos; no accesible desde esta sesión.
- Railway cobra uso; **no asumir gratis**. No levantar ni modificar servicios sin aprobación.

## Bloqueos para usar Railway staging

1. Iniciar sesión en la cuenta/team dueña del proyecto `pandoras-staging` (o dar `RAILWAY_TOKEN`/acceso).
2. Confirmar que se acepta el costo de uso de los servicios encendidos.
3. Verificar variables staging sin copiar secretos de producción.
4. Revisar si la base de staging (Neon `ep-red-mud-amivnhxo…`) o Postgres de Railway tiene esquema actualizado;
   hoy el Neon staging está desactualizado (27 migraciones, faltan tablas de portal/contenido).
5. Si se migra staging: correr migraciones **solo contra staging**, verificando host antes de aplicar,
   y limpiar tenant temporal al finalizar.

Mientras eso no esté resuelto, la ruta gratuita es `staging/local-staging.md`.
