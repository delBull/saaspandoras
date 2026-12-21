# app.pandoras.finance, login, “pre” y TMA — estado y playbook de activación

Fecha: 2026-12-21 (actualizado). **INTERNO.** Documento de análisis, decisión y preparación. **No se activó `app.pandoras.finance`, no se tocó DNS, Railway ni Vercel settings.** Los residuales de `app.pandoras.finance` / app nativa quedan **pendientes por instrucción de Marco** hasta después del contenido.

## 1. `/login` — qué era y qué hace ahora

- **`pandoras.finance/login`** era un residual del starter NextAuth en `apps/nextjs` (`middleware.ts` con `withAuth` y `pages.signIn = "/login"`). **No existía página de login** en `apps/nextjs`: `/login` redirigía al locale (`/es/login`) y devolvía 404. Además, las landings nuevas (`/es/redes`) caían en ese login porque el middleware viejo las trataba como ruta protegida.
- **Corregido:** se retiró NextAuth/`withAuth` del middleware de marketing; `/login` y `/{es,en,zh,ko,ja}/login` ahora responden **308 → `https://dash.pandoras.finance/portal/login`**. El sitio de marketing no tiene login ni sesión propia.
- **Login real de plataforma (dashboard):**
  - `https://dash.pandoras.finance/portal/login` → **200**; login del portal (magic link por correo/token; si el correo no está provisionado ofrece la puerta de wallet). Es el acceso de tenants/operadores.
  - `https://dash.pandoras.finance/auth` → **200**; flujo de autenticación con wallet (thirdweb) para proyectos/usuarios.
  - `https://dash.pandoras.finance/login` caía en el dynamic `[slug]` de shortlinks y devolvía una pantalla “Enlace no encontrado” con HTTP 200. **Corregido:** el middleware del dashboard ahora redirige `/login` → `/portal/login`.

## 2. Estado real de `app.pandoras.finance` y las apps móviles

| Pieza | Evidencia (21 dic) | Estado real |
|---|---|---|
| `app.pandoras.finance` | `curl -I` → 200, `server: railway-hikari`, título `Pandora's \| The Premier Work-to-Earn Ecosystem` | Landing vieja servida por Railway (servicio “App B2C”, `apps/dashboard`). No es el marketplace ni la app de inversión. **Residual pendiente por instrucción de Marco.** |
| `dash.pandoras.finance` (Vercel `pandoras-dashboard`) | 200; `/portal/login` 200 | Dashboard/plataforma operativa (tenants, CRM, Hermes, Nexus, Deal Rooms). Login y backoffice real. |
| `pandoras.finance` (Vercel `saaspandoras`, `apps/nextjs`) | 307 → `/v3`; `/es/redes*` 200 | Sitio público, verticales y landings de captación. |
| `pandoras-miniapp` (Vercel) → `tma.pandoras.finance` | 200; título `pandoras-telegram-app` | **TMA de Telegram real** (repo aparte `delBull/pandoras_miniapp`, carpeta local `/Users/Marco/Documents/Company/Crypto/Pandoras/dApps/pandoras_tgApp`: `pandoras-telegram-app` + `pandoras-edge-api` + `pandoras-telegram-bot`). No está dentro de este monorepo `saaspandoras`. |
| `nexus-tma` (Vercel) → `team.pandoras.finance` | 200; título `Nexus Command Center · Pandoras OS` | TMA de equipo/operación en `apps/nexus-tma`. |
| `apps/hermes-tma` | Existe en `apps/` del repo (Vite + Telegram WebApp) | TMA de Hermes para tenants; no aparece en la lista de proyectos Vercel `deltoros-projects` (revisar despliegue si se va a usar). |

## 3. “Pre” implementado (listo para deploy)

**Ruta:** `https://pandoras.finance/es/pre` y `https://pandoras.finance/en/pre` (`apps/nextjs/src/app/[lang]/pre/page.tsx` + `apps/nextjs/src/components/marketing/pre/PreAccessLanding.tsx`).

- Captura segmentada en una sola página:
  - **Invertir o participar** → `POST /api/redes/invertir` → `access-requests` + lead + consentimiento `landing_invest` → secuencia `pandoras_invest`.
  - **Proyecto o empresa** → `POST /api/verticals/lead` (vertical Growth o Hermes) → CRM + consentimiento `landing_growth` / `landing_hermes` → secuencia `pandoras_saas`.
- Reutiliza contratos existentes; **no crea tablas, APIs ni flujos paralelos**.
- Copy sin promesas de fecha, resultados ni rendimientos; apertura “por fases” y revisión de cada solicitud.
- `noindex, follow` y fuera del sitemap hasta la activación (evita competir con `/v3`).
- Enlace discreto desde `/es/redes` (“¿Buscas acceso anticipado a la app?”).
- Validación local: `/es/pre` 200, `/en/pre` 200, `/pre` → 307 `/es/pre`; pruebas de payload con honeypot devolvieron `{ok:true}` sin escribir leads.
- **Desplegado el 21 dic 2026** desde `main` (`saaspandoras` `dpl_GQZjYseemEVU63KX4y7YqHRZPigu`; dashboard final `dpl_EowzAA3hEBJLBjJkmoHNiiDA5skw`); producción verificada: `/es/pre` 200, `/en/pre` 200, `noindex, follow`, Hermes health 200.

## 4. Playbook de activación (cuando Marco lo autorice, después del contenido)

### 4.1 Activar `app.pandoras.finance` como “pre” o redirigir

1. **Decidir destino del subdominio** (una de dos):
   - Opción A (recomendada): apuntar `app.pandoras.finance` a un “pre” con la misma pieza de `/[lang]/pre` o redirigir temporalmente (308) a `https://pandoras.finance/es/pre`.
   - Opción B: mantener el subdominio para el marketplace cuando pase el go/no-go (sección 5).
2. **Retirar el landing viejo de Railway:** pausar/eliminar el servicio “App B2C” (Railway → `pandoras-production` → App B2C; hoy responde 200 con copy Work-to-Earn y consume 1 vCPU / 2 GB).
3. **DNS/Vercel:** mover el dominio `app.pandoras.finance` al proyecto correcto (Vercel `saaspandoras`/`pandoras-dashboard` o servicio dedicado) y verificar TLS, redirects y `noindex`.
4. **Medición:** añadir la ruta del “pre” al sitemap y quitar `noindex` sólo cuando se decida abrirla como landing pública; poner UTMs y `kw=PRE-APP` en campañas.
5. **Rollback:** restaurar el alias/DNS anterior o volver a apuntar a `pandoras.finance/v3`; el “pre” no tiene escrituras propias que revertir (los leads van a tablas existentes).

### 4.2 Activar marketplace real (después de contenido y oferta)

Ver `docs/MARKETPLACE-PANDORAS-2026-12-21.md`. Resumen: cerrar brechas de auth/routing del consumer home, salir del gate admin de `()/layout.tsx`, revisar catálogo/oferta, onboarding de tenants y monitoreo; sólo entonces mover `app.pandoras.finance` al marketplace.

### 4.3 App nativa iOS/Android

- Mantener TMA de Telegram (`pandoras_miniapp` → `tma.pandoras.finance`) como app nativa de Telegram.
- Construir iOS/Android como **espejo** del mismo dominio de consumo/API (no fork), después de estabilizar marketplace web. Empezar por PWA/Capacitor o React Native/Expo reutilizando contratos; requiere cuentas de tiendas, política de privacidad y revisión.

## 5. Criterios go/no-go para activar `app.pandoras.finance` (propuestos, sin fechas inventadas)

1. **Contenido y redes:** un ciclo de 4 semanas publicado con calendario, piezas producidas y medición básica.
2. **Oferta:** 3–5 activos/tenants verificados con documentación y responsable (umbral propuesto por definir con Marco).
3. **Demanda captada:** lista segmentada con consentimiento y UTM; saber que cada canal produce leads con origen.
4. **Plataforma:** auth/roles revisados (`/portal/login`, `/auth`), marketplace cableado/optimizado, sin `projectId: 1` ni flujos viejos.
5. **Operación:** onboarding de tenants y revisión de proyectos documentados; sin promesas de rendimientos ni ventas.
