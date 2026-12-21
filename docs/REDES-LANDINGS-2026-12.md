# Landings de captación para redes (`/redes`)

Rutas nuevas para publicaciones y mensajes con palabra clave. **No sustituyen** a
`/v3` ni a las landings de vertical; son embudos de captación social.

## Rutas

| Ruta | Motivo | Pipeline |
|---|---|---|
| `/es/redes` · `/en/redes` | Hub: elige proyecto/pyme o invertir | — |
| `/es/redes/proyectos` · `/en/redes/proyectos` | Pymes / proyectos / negocios | `POST /api/verticals/lead` → `/api/v1/marketing/leads/register` + email-consent |
| `/es/redes/invertir` · `/en/redes/invertir` | Personas que quieren invertir o participar | `POST /api/redes/invertir` → dashboard `/api/access-requests` (lead + `WAITLIST_JOIN`) |

Alias de ruta (mismo motivo, canonical al principal):

- `proyectos`: `pymes`, `negocios`, `empresas`
- `invertir`: `participar`, `inversion`, `inversores`

Ejemplos:

```text
https://pandoras.finance/es/redes/proyectos?utm_source=instagram&utm_medium=organic_social&utm_campaign=pandoras-growth-2027-02&utm_content=pandoras-ig-p15&kw=PROYECTOS
https://pandoras.finance/es/redes/invertir?utm_source=instagram&utm_medium=organic_social&utm_campaign=pandoras-rwa-2027-02&utm_content=pandoras-ig-p17&kw=INVERTIR
https://pandoras.finance/es/redes?utm_source=x&utm_medium=organic_social&utm_campaign=pandoras-umbrella-2026-12&utm_content=pandoras-x-p00&kw=UMBRELLA
```

## Atribución y palabra clave

- UTM (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`), `gclid` y `kw` / `keyword`.
- `kw` se guarda como `origen` en el lead de vertical o como `metadata.keyword` en la solicitud de acceso.
- First-touch en cookie `pandoras_ft` (30 días) más los parámetros de la URL actual.
- Honeypot `website_url`, consentimiento explícito y rate limit por IP en el intake de invertir.
- Fallo del dashboard en `/api/redes/invertir` devuelve `502` y la UI muestra error; nunca responde éxito falso.
- Botón flotante de **WhatsApp directo** (`wa.me/5213221374392`) con mensaje prellenado según motivo y `kw`/`utm_content`; es la vía de menor fricción frente a una burbuja de chat propia.
- Los enlaces de privacidad/términos abren en pestaña nueva para no perder el formulario; `/es/privacy` muestra el título correcto de Política de Privacidad.

## Landings legacy retiradas

En `pandoras.finance` (además de `dash.pandoras.finance`) se agregaron redirecciones 308 para enlaces viejos:

- `/start`, `/founders`, `/utility-protocol`, `/protocol`, `/protocol-story` → `/es/rwa` (o `/en/rwa` en inglés).
- `/protocol/apply`, `/apply`, `/apply/form`, `/apply/utility`, `/whitepaper/apply` → `/es/rwa/aplicar` (o `/en/rwa/apply`).
- Se conserva query string y se agrega `origen` si falta. Las páginas viejas no se reactivan: su copy y sus formularios (`projectId: 1`) están obsoletos.

## Contenido

- Sin cifras, rendimientos, precios ni promesas de resultado.
- Los textos de `invertir` reutilizan el lenguaje de `/v3`: curaduría, reglas publicadas, acceso por fases, riesgos.
- Los textos de `proyectos` enlazan a `/es/hermes` y `/es/growth` para «conoce más».
