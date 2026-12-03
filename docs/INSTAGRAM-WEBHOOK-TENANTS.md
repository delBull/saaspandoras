# Instagram: comentario → DM, y cómo se hereda a tenants

Cómo queda montado el flujo que convierte un comentario en una conversación de
WhatsApp, y qué hay que hacer para que un tenant nuevo lo tenga.

---

## 1. Las tres piezas y dónde viven

| Pieza | Dónde | Quién la pone |
|---|---|---|
| **Cuenta de Instagram** | Meta (Business/Creator) | el tenant |
| **App de Meta** (webhook + permisos) | Meta for Developers | Pandora's (una sola app) |
| **Callback + verify token** | Panel de Meta | Pandora's, una vez |
| **Token de acceso IG** | Vercel (env) o bóveda del tenant | Pandora's / el tenant |
| **Registro del canal** | `tenant_social_integrations` | el portal (o el operador) |

El **verify token** ya está en Vercel como `INSTAGRAM_WEBHOOK_VERIFY_TOKEN`. No
hay que ponerlo en ningún otro lado: el panel de Meta debe tener **el mismo
valor** y el callback apuntando a:

```
https://dash.pandoras.finance/api/v1/external/instagram/webhook
```

Campos suscritos: `comments`, `messages`.

## 2. Cómo se resuelve el tenant

El webhook es **uno solo** para todos los tenants. No hay una URL por tenant.

```
Comentario en @cuenta_del_tenant
        ↓
Meta → POST /api/v1/external/instagram/webhook
        ↓
entry[0].id  =  id de la cuenta de Instagram
        ↓
tenant_social_integrations.metadata.igUserId  →  organización canónica
        ↓
keyword (extraConfig.community.keyword o SNARAI)
        ↓
DM con enlace wa.me del número del tenant
```

Por eso conectar una cuenta nueva **no requiere tocar código**: basta con que
exista su fila con `metadata.igUserId` y su número de WhatsApp.

## 3. Dos modelos de herencia

### A · App compartida (por defecto)

Una app de Pandora's, un verify token, todas las cuentas de los tenants.

- El tenant entrega su cuenta y su token (o autoriza el nuestro).
- Su fila se registra con `channel='instagram'`, `status='CONNECTED'`,
  `metadata.igUserId`.
- Secretos por tenant, si los tiene: `META_IG_ACCESS_TOKEN_<SLUG>` y
  `META_IG_APP_SECRET_<SLUG>` en Vercel.
- Ventaja: cero configuración de Meta por tenant.
- Límite: comparten app; un cambio de permisos afecta a todos.

### B · App propia del tenant (empresa)

Cada tenant registra su app y su webhook.

| Variable | Uso |
|---|---|
| `INSTAGRAM_WEBHOOK_VERIFY_TOKEN_<SLUG>` | su verify token |
| `META_IG_APP_SECRET_<SLUG>` | firma HMAC de sus eventos |
| `META_IG_ACCESS_TOKEN_<SLUG>` | envío de DMs |
| `META_IG_USER_ID_<SLUG>` | resolución si no hay fila en DB |

El código ya busca primero el secreto propio y sólo después el compartido: nunca
se acepta el secreto global como respaldo de un tenant con app propia.

## 4. Alta de un tenant nuevo (checklist)

1. **Cuenta**: el tenant convierte su IG a Business/Creator.
2. **Permisos**: se le pide `instagram_business_manage_messages` y
   `instagram_content_publish` en el token.
3. **Conexión**: se registra la fila del canal (portal o script) con
   `metadata.igUserId` = id de la cuenta.
4. **WhatsApp**: `community.whatsappNumber` en el proyecto del tenant (E.164).
5. **Palabra clave**: `community.keyword` (por defecto `SNARAI`).
6. **Suscripción**: `POST /{ig_user}/subscribed_apps?subscribed_fields=comments,messages`.
7. **Prueba**: comentar la palabra y verificar la fila en `social_dm_log`
   con `status='SENT'`.

## 5. Invariantes de seguridad

- La firma HMAC se valida con el app secret **del tenant dueño de la cuenta**;
  sin secreto → falla, no se acepta el global.
- Deduplicación por `external_id`: un reintento de Meta no manda dos DMs.
- Rate limit del webhook: 5,000/hora (un pico de comentarios no debe dar 429).
- Nunca se devuelven tokens, ciphertext ni secretos en la respuesta.
- Un tenant desconocido responde 200 sin procesar (para no arrastrar reintentos).

## 6. Diagnóstico rápido

| Síntoma | Causa | Dónde mirar |
|---|---|---|
| `403 Forbidden` en GET | verify token distinto | Meta vs `INSTAGRAM_WEBHOOK_VERIFY_TOKEN` |
| Sin eventos | app no suscrita a la cuenta | `GET /{ig_user}/subscribed_apps` |
| `FAILED` con “user cannot be found” | id de usuario inválido (prueba) | `social_dm_log.detail` |
| `SKIPPED_NO_KEYWORD` | el comentario no trae la palabra | `social_dm_log.detail` |
| `SKIPPED_NO_CREDENTIALS` | falta token o número de WhatsApp | env / `extraConfig.community` |
| `DUPLICATE` | Meta reintentó el mismo evento | normal |

## 7. Qué falta para que sea self-serve

1. Botón “Conectar Instagram” en el portal que haga el paso 3 y 6 por API.
2. Bóveda por tenant para el token (hoy se resuelve por entorno).
3. Verificación de `user_read`/permisos al conectar, no en el primer DM.
4. Panel de eventos: últimos 20 DMs con estado y motivo.
