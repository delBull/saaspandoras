# Brand source — Agora 2027

Kit oficial de identidad visual de Agora (copiado desde `ReelsStudio/assets/agora`).

## Archivos fuente
- `agora-app-icon.svg` — icono de app (squircle oscuro, mint→azul). **Es el que va en el build** como `assets/icon.png`.
- `agora-symbol.svg` — símbolo para splash (`assets/logo-mark.png`) y favicon.
- `agora-mascot.svg` — mascota complementaria (`assets/mascot.png`).
- `agora-master-light.svg` / `agora-master-dark.svg` — lockup horizontal para BrandHeader (`assets/brand/agora-master-*.png`).
- `agora-stacked-dark.svg`, `agora-brand-lockup-tagline.svg`, `agora-wordmark.svg`, `agora-social-avatar.svg`, `agora-monochrome-*.svg`.
- `brand-tokens.json`, `USAGE.md` — paleta (`#20F2D5` mint, `#107CF4` azul, `#090B10`/`#0B0E14` tinta) y reglas de uso.

## Regenerar
```bash
cd apps/agora-mobile
node scripts/prepare-brand-assets.mjs
```
Para web/favicon/PWA desde la raíz:
```bash
node scripts/refresh-agora-brand-assets.mjs
```
