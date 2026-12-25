# Brief · Hermes Portal (staging/local)

Sitio: `{{BASE_URL}}/portal/{{TENANT_SLUG}}`
Cuenta de prueba: `pandoras_owner` (ver `accounts.json`).
Objetivo: revisar el portal Hermes como owner real sin ejecutar acciones destructivas ni externas.

## Recorrido mínimo

1. Entrar por login local (magic-link mostrado en desarrollo o token de staging) y verificar redirección a `/overview`.
2. Navegar por: `overview`, `knowledge`, `policies`, `audience/journeys`, `audience/channels`, `audience/conversations`, `audience/identity`, `settings`, `settings/whitelabel`, `calendar`, `activity`, `addons`, `colaboradores`, `developers`, `crm`, `prospects`, `demand`, `engagement`, `media`, `messages`, `reportes`, `billing`.
3. Revisar estados vacíos, textos largos, filtros, modales y navegación en móvil y desktop.
4. En `knowledge`/`policies`/`journeys` probar solo lectura o creación de un dato sintético si el brief lo permite; nunca borrar datos existentes.
5. En `developers` revisar listado y documentación; **no crear ni revocar llaves productivas**; si se crea una llave de prueba, usar tenant temporal y limpiarla.
6. Con cuenta `pandoras_viewer`: verificar que no aparezcan acciones de escritura habilitadas o que el servidor las rechace.

## Checks medidos

- Accesibilidad: targets <24px, controles sin nombre, contraste, zoom 200 %, reduced motion, teclado.
- Errores de consola y requests fallidos (excepto bloqueados por `block_hosts`).
- Layout en iPhone SE/Android/desktop; scroll lateral; textos cortados.

## Prohibido

- Pagos, billing real, correos reales, canales con credenciales reales, borrar conocimiento/datos, revocar llaves existentes, tocar otro tenant.
