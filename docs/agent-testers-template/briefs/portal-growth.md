# Brief · Growth OS Portal (staging/local)

Sitio: `{{BASE_URL}}/growth-os/organizations/{{TENANT_SLUG}}`
Cuenta de prueba: `pandoras_owner` / `pandoras_viewer`.

## Recorrido mínimo

1. Entrar y revisar `overview`, `pipeline`, `email`, `approvals`, `approvals/historial`, `calendar`, `developer`, `finance`, `finance/billing`, `governance`, `growth/content`, `growth/marketing`, `growth/market-attack`, `growth/strategy`, `missions`, `nft-lab`, `smav`, `activity`.
2. Pipeline: crear un lead sintético y moverlo de etapa si el staging lo permite; verificar estados vacíos, filtros y detalle. Usar solo el tenant temporal.
3. Email: revisar plantillas/campañas; **no enviar campañas ni aprobar envíos reales**.
4. Governance: revisar intents existentes; si se simula uno, no aprobar acciones con efecto externo.
5. Finance/NFT Lab/RWA: solo lectura y validación de formularios; no pagar, no firmar wallet, no desplegar contratos, no mintear.
6. Developer: revisar documentación y gestión de claves con claves de prueba; limpiar al final.
7. Con `pandoras_viewer`: confirmar que no se puede crear/editar/aprobar.

## Checks

- Accesibilidad medida (`wat expect/bug size|name|contrast|zoom|motion`), foco por teclado, consola/red.
- Responsive en móvil y desktop; dark mode.

## Prohibido

Envíos de correo reales, pagos, transacciones on-chain, aprobaciones irreversibles, borrar datos del tenant base.
