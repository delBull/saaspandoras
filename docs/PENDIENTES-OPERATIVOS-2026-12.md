# Pendientes operativos — 2026-12-18

Tres tareas abiertas que no deben olvidarse. También visibles en **Content Studio local → pestaña Pendientes** (`data/pending.json`).

---

## 1. Meta Pixel + Conversions API (Pandora's)
**Estado:** bloqueado por credenciales/decisión.

**Qué necesito de ti:**
1. Entra a **Meta Events Manager → Data Sources**.
2. Selecciona/crea el **Dataset/Pixel de Pandora's**.
3. Copia:
   - `META_PIXEL_ID` (Settings, 15–16 dígitos)
   - `META_CAPI_ACCESS_TOKEN` (Conversions API → Generate access token)
   - `META_TEST_EVENT_CODE` (Test Events)
4. Decide:
   - **Pandora's:** conectar la página de Facebook existente a un Business portfolio + Dataset.
   - **S'Narai:** ¿abrimos Facebook Page + Business portfolio o seguimos sólo orgánico IG? (Pixel no es urgente si no hay pauta).

**Qué haré al recibirlos (sin exponer secretos en repo):**
- Pixel base en el sitio + `fbq`/eventos con consentimiento.
- CAPI server-side con deduplicación por `event_id`.
- Prueba en Test Events (navegador + servidor).
- Variables en entorno seguro (Vercel), no en git.

**Decisión de negocio:** sin Business Asset no se puede crear Pixel; no está deprecado. Para B2B/RWA el uso principal será retargeting/medición cuando haya pauta.

---

## 2. Google Search Console — OAuth e indexación
**Estado:** JSON OAuth Desktop client descargado; falta autorización en navegador y validación.

**Archivo del cliente (no compartir):**
`/Users/Marco/Downloads/client_secret_994932815633-5ueggpl7l6rh5rphblr1plg1durh0pul.apps.googleusercontent.com.json`

**Cómo se corre:**
```bash
cd /Users/Marco/Documents/Company/Crypto/Pandoras/DApps/saaspandoras/saaspandoras
bun scripts/local/gsc-oauth.mjs --client /Users/Marco/Downloads/client_secret_994932815633-5ueggpl7l6rh5rphblr1plg1durh0pul.apps.googleusercontent.com.json
```
- El script abre la URL de autorización en el navegador; hay que autorizar con la **cuenta dueña de las propiedades verificadas**.
- Guarda el token en `~/Library/Application Support/PandoraGSC/token.json` (permisos 600).

**Después:**
```bash
bun scripts/local/gsc-oauth.mjs --sites
bun scripts/local/gsc-oauth.mjs --sitemaps https://pandoras.finance/
```
**Bloqueo actual (2026-12-18):** al autorizar, Google devolvió **`Error 403: access_denied` — “la app se está probando y solo los verificadores aprobados por los desarrolladores pueden acceder”**. Causa: la pantalla OAuth está en **Testing** y la cuenta no está en **Test users**. Solución: Google Cloud Console → APIs & Services → OAuth consent screen → **Audience / Test users → + Add users** → agregar la cuenta de Google que se usa para autorizar (la dueña de las propiedades verificadas) → Save; esperar ~1–2 min y volver a correr el script. Alternativa: publicar la app (Publishing status → In production) y aceptar el aviso de app no verificada; no es necesario para uso propio si la cuenta está como Test user.

**Estado 2026-12-18 (token OK):** OAuth completado; `sites` muestra `siteOwner` en `sc-domain:pandoras.finance`, `sc-domain:snarai.aztecaz.xyz` y `sc-domain:pandoras.foundation`. Sitemap registrado hoy en la propiedad de Pandora's: sólo `https://dash.pandoras.finance/sitemap.xml` (0 errores, 30 warnings, 0 indexadas). **Falta registrar `https://pandoras.finance/sitemap.xml`** (el sitemap público responde 200; el token readonly no permite `PUT` por API → hacerlo en Search Console → Sitemaps después del deploy, o reautorizar con scope `webmasters`). URL Inspection de las 4 URLs AEO y `/es|en/hermes` devuelve “URL is unknown to Google” (aún no rastreadas). Detalle en `docs/GSC-VALIDACION-2026-12-18.md`.

**Antecedente:** la service account `pandoras@bold-streamer-442721-d3.iam.gserviceaccount.com` generaba token (200) pero `sites` vacío y `sitemaps` 403; Google devolvía “correo no encontrado” al agregarla (bug conocido con service accounts nuevas).

---

## 3. Watchlist de 12 cuentas — captura manual
**Estado:** bloqueado por permisos de Meta (`business_discovery` no disponible con el token actual de S'Narai). Métricas vacías a propósito, sin inventar.

**Qué te toca hacer (5–10 min por cuenta, una sola fecha para todas):**
1. Abrir cada perfil en la **app** de Instagram (no web móvil).
2. Anotar:
   - `seguidores_verificar`: seguidores que muestra el perfil hoy.
   - `vistas_promedio_verificar`: promedio de vistas de las **últimas 5 piezas** (o pásame las 5 cifras y yo promedio).
   - `formato_principal`: `reel`, `carrusel`, `foto`, `video_largo` o `texto`.
   - `hook_observado`: primeras **5–8 palabras literales** del video/texto (o describe el primer segundo).
   - `cta_observado`: `DM`, `link en bio`, `comenta`, `guarda`, `sígueme` o `ninguno`.
   - `fuente_verificacion`: `captura app YYYY-MM-DD` o `export <herramienta> YYYY-MM-DD`.
3. Si una cuenta es privada o no muestra métricas: `N/D` (no estimar).

**Cómo pasármelo:** editar `docs/smav-360/cuentas-watchlist.csv` en la Mac, pegar una tabla/CSV en el chat, o pasar export de herramienta con fecha.

**Formato mínimo para pegar en chat:**
```
cuenta | seguidores | vistas_promedio_ultimas_5 | formato_principal | hook_observado | cta_observado | fecha
@grantcardone | 128400 | 4500 | reel | "Nadie te dice esto antes de..." | DM | 2026-12-20
```

**Después:** lleno el CSV con fuente/fecha y cruzo formatos/hooks/CTAs contra piezas propias para la siguiente temporada. Instrucciones locales: `docs/smav-360/WATCHLIST-INSTRUCCIONES.md` (carpeta ignorada de `dulse`).
