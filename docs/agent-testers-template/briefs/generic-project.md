# Brief genérico · proyecto Pandora's

Sitio: `{{BASE_URL}}` (proyecto `{{PROJECT_NAME}}`, tenant `{{TENANT_SLUG}}`)
Cuenta de prueba: `pandoras_owner` / `pandoras_viewer`.

## Objetivo

Explorar el proyecto como nuevo usuario y como operador, con datos sintéticos, sin salir de
staging/local y sin efectos externos.

## Checklist

1. Flujo principal de entrada y onboarding/estado vacío.
2. Navegación principal y subrutas definidas en `project.config.example.json`.
3. Formularios: validación, errores, estados de carga, éxito.
4. Permisos por rol: owner vs viewer.
5. Accesibilidad medida y teclado; móvil y desktop; dark mode/reduced motion si aplica.
6. Errores de consola y requests fallidos no bloqueados.

## Reglas

- No producción, no pagos, no correos reales, no mainnet, no wallet real, no borrar datos base.
- Solo tenant temporal; limpieza al terminar.
