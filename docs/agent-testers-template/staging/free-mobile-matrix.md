# Matriz móvil gratuita (opcional) con mobile-agent-testers

Solo si se necesita matriz de teléfonos/idiomas/contraste en navegadores móviles.

## Condiciones para que sea gratis

- Repo template **público** en GitHub (Actions gratis para repos públicos).
- Correr solo modo web:
  - `web_personas=all` (o 2–4 personas)
  - `android_personas=none`
  - `ios_personas=none`
  - `web_url=<URL de staging públicamente alcanzable>`
  - `block_hosts=app.posthog.com graph.facebook.com api.resend.com api.telegram.org wa.me`
- URL de staging: no usar producción. Opciones:
  - Túnel temporal gratuito (`cloudflared tunnel --url http://localhost:3100`) mientras corre el staging local.
  - Un staging remoto aislado (p. ej. Vercel Preview con secretos separados) si se aprueba.
- No poner secretos reales en inputs ni logs públicos; usar solo tenant/datos sintéticos.

## Pasos

1. Crear repo público desde `pierridotite/mobile-agent-testers` (o fork template).
2. `./setup.sh` (llaves de cifrado + secretos de Actions + token de modelo).
3. `gh workflow run agent-testers.yml -f android_personas=none -f ios_personas=none -f web_personas=all -f web_url=<STAGING_URL>`.
4. `bash scripts/collect.sh <run id>` para descifrar reportes.
5. Limpiar repo/secretos si fue temporal; nunca usarlo contra producción.

## Cuándo no usarlo

- Si el repo template es privado (minutos macOS x10, puede costar).
- Si no hay URL de staging aislada alcanzable desde GitHub Actions.
- Para flujos con pagos/auth real/on-chain.
