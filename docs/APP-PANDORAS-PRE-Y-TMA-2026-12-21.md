# app.pandoras.finance, login y TMA — estado verificado y estrategia (borrador)

Fecha: 2026-12-21. **INTERNO.** Documento de análisis y decisión propuesta; **no se activó app.pandoras.finance, no se tocó DNS, Railway ni Vercel** en esta sesión.

## 1. Qué es `/login` y a dónde lleva (verificado)

- **`pandoras.finance/login`** era un residual del starter de NextAuth en `apps/nextjs` (`middleware.ts` con `withAuth` y `pages.signIn = "/login"`). **No existía página de login** en `apps/nextjs`: `/login` redirigía al locale (`/es/login`) y devolvía 404. Además, las landings nuevas (`/es/redes`) caían en ese login porque el middleware viejo las trataba como ruta protegida.
- **Corregido en este turno:** se retiró NextAuth/`withAuth` del middleware de marketing; `/login` y `/{es,en,zh,ko,ja}/login` ahora responden **308 → `https://dash.pandoras.finance/portal/login`**. El sitio de marketing ya no tiene login ni sesión propia.
- **Login real de plataforma (dashboard):**
  - `https://dash.pandoras.finance/portal/login` → **200**; login del portal (magic link por correo/ token; si el correo no está provisionado ofrece la puerta de wallet). Es el acceso de tenants/operadores.
  - `https://dash.pandoras.finance/auth` → **200**; flujo de autenticación con wallet (thirdweb) para proyectos/usuarios.
  - `https://dash.pandoras.finance/login` cayía en el dynamic `[slug]` de shortlinks y devolvía una pantalla “Enlace no encontrado” con HTTP 200. **Corregido:** el middleware del dashboard ahora redirige `/login` → `/portal/login`.
- **Conclusión:** `/login` no era territorio de un login de plataforma funcional en `pandoras.finance`; era deuda del starter. El login de plataforma vive en `dash.pandoras.finance` (`/portal/login` y `/auth`).

## 2. Estado real de `app.pandoras.finance` y las apps móviles

| Pieza | Evidencia (21 dic) | Estado real |
|---|---|---|
| `app.pandoras.finance` | `curl -I` → 200, `server: railway-hikari`, título `Pandora's \| The Premier Work-to-Earn Ecosystem` | Landing vieja servida por Railway (servicio “App B2C”, `apps/dashboard`). No es el marketplace nuevo ni la app de inversión. Sigue mostrando copy viejo (“Work-to-Earn”). |
| `dash.pandoras.finance` (Vercel `pandoras-dashboard`) | 200; `/portal/login` 200 | Dashboard/plataforma operativa (tenants, CRM, Hermes, Nexus, Deal Rooms). Es el login y backoffice real. |
| `pandoras.finance` (Vercel `saaspandoras`, `apps/nextjs`) | 307 → `/v3`; `/v3` 200; `/es/redes*` 200 | Sitio público y landings de captación. |
| `pandoras-miniapp` (Vercel) → `tma.pandoras.finance` | 200; título `pandoras-telegram-app` | **TMA de Telegram real** (repo aparte `delBull/pandoras_miniapp`, carpeta local `/Users/Marco/Documents/Company/Crypto/Pandoras/dApps/pandoras_tgApp`: `pandoras-telegram-app` + `pandoras-edge-api` + `pandoras-telegram-bot`). No está dentro de este monorepo `saaspandoras`; sí es parte del ecosistema. |
| `nexus-tma` (Vercel) → `team.pandoras.finance` | 200; título `Nexus Command Center · Pandoras OS` | TMA de equipo/operación en `apps/nexus-tma` (Telegram). |
| `apps/hermes-tma` | Existe en `apps/` del repo (Vite + Telegram WebApp) | TMA de Hermes para tenants; no aparece en la lista de proyectos Vercel de `deltoros-projects` (revisar despliegue si se va a usar). |

Nota: `app.pandoras.finance` y `dash.pandoras.finance` corren el mismo `apps/dashboard` en dos infraestructuras (Railway y Vercel). Railway sigue gastando en “App B2C” con un landing viejo; es candidato claro a pausar/retirar cuando se decida el “pre”.

## 3. Recomendación: no activar `app.pandoras.finance` todavía; usar un “pre”

**Decisión propuesta:** no abrir el marketplace en `app.pandoras.finance` aún. Usar un **pre** (captación segmentada + lista de acceso) en el dominio principal y dejar el marketplace para cuando existan proyectos/tenants verificados y el motor de contenido esté operando.

### Por qué no abrir todavía

1. El marketplace necesita oferta vendible y verificada (proyectos RWA y tenants de Hermes/Growth con mandato y documentación). Sin oferta suficiente, una app abierta se percibe vacía y quema la primera impresión.
2. El activo actual en `app.pandoras.finance` es un landing viejo con copy Work-to-Earn, fuera de la identidad actual; exponerlo compite con `/v3` y `/es/redes`.
3. El orden acordado con Marco es: **primero redes + estrategia + contenido producido/calendario**, después marketplace (que ya está casi hecho, pero requiere cablear, optimizar y revisar auth/roles).
4. La TMA de Telegram y una app nativa futura comparten el mismo dominio de consumo; abrir el marketplace antes de estabilizar la oferta duplicaría el frente.

### “Pre” propuesto (sin activar marketplace)

- Mantener `pandoras.finance/v3` y `/es/redes*` como destino de campañas.
- Añadir una **lista de acceso segmentada** (inversores/participantes, dueños de proyectos/activos, empresas para Hermes/Growth) con consentimiento de correo; el CRM ya distingue `invest` y `project` y las secuencias `pandoras_invest`, `pandoras_rwa`, `pandoras_saas` ya existen. No prometer fecha de lanzamiento ni funcionalidades no disponibles.
- Cuando se decida: retirar el landing viejo de `app.pandoras.finance` y apuntar el subdominio a un **pre** (una sola página con captura segmentada + “acceso por invitación”) o redirigir temporalmente a `/v3`; pausar el servicio Railway “App B2C” para eliminar el gasto duplicado.
- El “pre” no debe pedir wallet ni contraseña; la autenticación real sigue siendo `dash.pandoras.finance/portal/login` o `/auth` cuando la persona ya es aprobada.

### Cuándo activar `app.pandoras.finance` (criterios propuestos, no fechas inventadas)

Revisión go/no-go cuando se cumplan, como mínimo, condiciones verificables (los números son umbrales propuestos por definir con Marco, no hechos):

1. **Contenido y redes:** al menos un ciclo de 4 semanas publicado con calendario, piezas producidas y medición básica, sin depender de improvisación.
2. **Oferta:** proyectos/activos RWA y tenants de Hermes/Growth suficientes para que el marketplace no se vea vacío (mínimo propuesto: 3–5 activos/tenants verificados con documentación y responsable), con permisos y datos revisados.
3. **Demanda captada:** lista segmentada con consentimiento (inversionistas, proyectos, empresas) y fuentes UTM registradas; no hace falta un número mágico, sí saber que cada canal está produciendo leads con origen.
4. **Plataforma:** auth y roles revisados (`/portal/login`, `/auth`), marketplace/optimizaciones cableadas y monitoreadas; sin `projectId: 1` ni flujos viejos.
5. **Operación:** proceso de aprobación/onboarding de tenants y de revisión de proyectos documentado; nadie promete rendimientos ni ventas.

### Estrategia móvil (Telegram nativo + iOS/Android en paralelo)

- **Telegram-first se conserva:** `pandoras-miniapp` (`tma.pandoras.finance`) sigue siendo la app nativa de Telegram, con su edge API y bot. No se reescribe para convertirlo en otra cosa.
- **iOS/Android como espejo, no fork:** la app nativa debe consumir el **mismo dominio de consumo/API** que el marketplace y la TMA; una sola lógica de negocio, un solo auth, dos envoltorios de distribución (Telegram y App Store/Play). Se puede empezar por una capa web/PWA empaquetada o Capacitor/Expo si el equipo quiere validar rápido, sin duplicar pantallas.
- **Mercados distintos:** Telegram capta y convierte dentro de Telegram; iOS/Android capta al público que no vive en Telegram y sirve como vitrina/app de acceso. El mismo `user_id`/identidad canónica debe funcionar en ambos.
- **Cuándo:** después del “pre” y de estabilizar el marketplace en web; primero se valida demanda y operación, luego se invierte en binarios nativos y publicación en tiendas (requiere cuentas, revisión y política de privacidad).

## 4. Secuencia recomendada (resumen)

1. **Ahora:** landings `/es/redes*` + redes + contenido calendario/producción + captación segmentada con consentimiento + secuencias de email ya cableadas.
2. **Siguiente:** “pre” de acceso (en dominio principal y, si se aprueba, en `app.pandoras.finance` con el landing viejo retirado; pausar Railway App B2C).
3. **Después:** activar marketplace en `app.pandoras.finance` cuando pasen los criterios de la sección 3; optimizar/cablear lo que falte.
4. **Al final:** app nativa iOS/Android espejo de la TMA, reutilizando API/identidad.
