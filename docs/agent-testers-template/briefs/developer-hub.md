# Brief · Developer Hub (staging/local)

Sitios:
- `{{BASE_URL}}/portal/{{TENANT_SLUG}}/developers`
- `{{BASE_URL}}/ecosystem/{{TENANT_SLUG}}/developers`
- `{{BASE_URL}}/growth-os/organizations/{{TENANT_SLUG}}/developer`
- `{{BASE_URL}}/developers`
- `{{BASE_URL}}/developers/docs`

## Recorrido mínimo

1. Revisar documentación pública y enlaces a SDK/API.
2. En los hubs del tenant: listar llaves, abrir modal de creación, validar campos vacíos/errores.
3. Si se permite, crear una llave de prueba con nombre temporal y verificarla en listado; **no usar la llave contra servicios reales**; revocarla al final.
4. Revisar permisos con `pandoras_viewer` (no debe poder crear/revocar llaves).
5. Revisar accesibilidad, foco, móvil, copiado de ejemplos y mensajes de error.

## Prohibido

Usar llaves reales, llamar APIs de producción, crear llaves sin limpiar, exponer secretos en capturas/reportes.
