# Brand source — Agora

Coloca aquí el logo final (lo está creando Marco). Formatos aceptados por `scripts/prepare-brand-assets.mjs`:

- `agora-logo.svg` (recomendado, vectorial, transparente)
- `agora-logo.png` (transparente, >= 1024 px)

Con el archivo aquí:

```bash
cd apps/agora-mobile
node scripts/prepare-brand-assets.mjs
```

Genera `assets/icon.png` (1024×1024 opaco, fondo `#09090B`) y `assets/logo-mark.png` (transparente, para splash). El wordmark/lockup se puede exportar aparte desde tu SVG fuente.
