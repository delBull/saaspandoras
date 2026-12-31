# Brand source — Agora

Coloca aquí el logo final (lo está creando Marco). Formatos aceptados por `scripts/prepare-brand-assets.mjs`:

- `agora-logo.svg` (recomendado, vectorial, transparente)
- `agora-logo.png` (transparente, >= 1024 px)

Con el archivo aquí:

```bash
cd apps/agora-mobile
node scripts/prepare-brand-assets.mjs
```

El SVG puede referenciar recursos hermanos (por ejemplo `logo-1.png`); mantenlos en `assets/brand/`. Genera `assets/icon.png` (1024×1024 opaco con fondo `#53e567`) y `assets/logo-mark.png` (transparente, para splash y marca).
