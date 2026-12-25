# Agent testers · plantilla para proyectos Pandora's

Plantilla reutilizable para revisar cualquier proyecto o tenant de Pandora's con la técnica
**Explore-Compile-Replay** de `web-agent-testers` (y opcionalmente `mobile-agent-testers` en
modo web). Diseñada para correr **gratis** y **solo contra staging/local**, nunca producción.

Herramientas base (MIT):
- https://github.com/pierridotite/web-agent-testers — principal, web desktop + phone + Playwright.
- https://github.com/pierridotite/mobile-agent-testers — opcional, modo `web_personas` en GitHub Actions.

## Reglas duras

1. **Nunca** apuntar testers a `https://dash.pandoras.finance` ni a bases de datos de producción.
2. Usar solo un tenant temporal de staging/local, con datos sintéticos y limpieza posterior.
3. No usar correos reales, pagos, wallet real, mainnet, contratos, API keys productivas ni envíos reales.
4. `accounts.json` solo contiene **nombres de variables de entorno**, nunca valores.
5. `web-agent-testers/signin/` son credenciales: no commitear; borrar al terminar.
6. Los testers exploran; no son deterministas ni reemplazan E2E. Los hallazgos se revisan a mano y los tests Playwright verificados pasan a replay.

## Estructura

```
docs/agent-testers-template/
├── README.md
├── accounts.example.json
├── project.config.example.json
├── briefs/
│   ├── portal-hermes.md
│   ├── portal-growth.md
│   ├── portal-rwa.md
│   ├── developer-hub.md
│   └── generic-project.md
├── staging/
│   ├── local-staging.md
│   ├── railway-staging-checklist.md
│   └── free-mobile-matrix.md
└── workflows/
    └── replay-web-agent-testers.yml
```

## Uso rápido (cuando el staging esté aprobado)

1. Copiar `accounts.example.json` a `web-agent-testers/accounts.json` y exportar las variables
   de prueba (no valores en el archivo).
2. Elegir un brief de `briefs/` y reemplazar `{{BASE_URL}}`, `{{TENANT_SLUG}}`, `{{PROJECT_NAME}}`.
3. Con `web-agent-testers` instalado (`wat setup`):
   - `wat personas`
   - `wat setup --check`
   - `wat start {{BASE_URL}} --as nadia --goal "..."`
   - ejecutar el brief con las herramientas `wat` (el agente coordina; cada persona en su carpeta).
4. Revisar `web-agent-testers/REPORT.md`, `report/index.html`, `runs/`, `traces/` y `tests/`.
5. Replay sin modelo: `BASE_URL={{BASE_URL}} npx playwright test web-agent-testers/tests`.
6. Limpiar sign-ins, cluster local/temporal y tenant de prueba.

## Reutilizar en otro proyecto

Copiar esta carpeta a `docs/agent-testers-template/` del nuevo repo o crear un proyecto derivado
y ajustar:
- `project.config.example.json`: nombre, URL local, slug, rutas de portales, personas, bloqueos.
- `briefs/*.md`: rutas y flujos reales del proyecto.
- `accounts.example.json`: nombres de variables del tenant de prueba.
- Opcional: `mobile-agent-testers` en repo público para matriz de teléfonos con `web_url`.
